import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudRain,
  RefreshCw,
  Wind,
  Droplets,
  ShieldAlert,
  ShieldCheck,
  MapPin,
  Navigation,
  Clock,
  AlertTriangle,
  Car,
  Plus,
  Check,
  Trash2,
  Thermometer,
  Mountain,
  Search,
  ChevronDown,
  ChevronUp,
  X,
  PhoneCall,
  LifeBuoy,
  Route,
  Gauge,
  WifiOff,
} from 'lucide-react';
import type { DayKey, Language, OmanRegionId, WeatherZone } from '../types';
import { TRAFFIC_ROUTES } from '../data/omanData';
import {
  OMAN_CITIES,
  OMAN_REGIONS,
  PACDA_EMERGENCY_BY_REGION,
  TRAFFIC_ORIGIN_HUBS,
} from '../data/omanLocations';
import { UI_COPY } from '../i18n/translations';
import {
  readCachedEtiquetteRules,
  readCachedWeather,
  saveWeatherCache,
} from '../utils/offlineStorage';

interface WadiRadarTabProps {
  lang: Language;
  isOffline: boolean;
}

const ALL_DAYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

const DESTINATION_COORDS: Record<string, { lat: number; lng: number }> = {
  'muscat-mabela-expressway': { lat: 23.6716, lng: 58.1336 },
  'muscat-jebel-akhdar': { lat: 23.0731, lng: 57.6694 },
  'muscat-wadi-shab': { lat: 22.8384, lng: 59.2454 },
  'muscat-nakhal-rustaq': { lat: 23.3944, lng: 57.8292 },
  'nizwa-hoota-shams': { lat: 23.1167, lng: 57.3167 },
  'bidiyah-wahiba-sands': { lat: 22.4489, lng: 58.8031 },
  'salalah-wadi-darbat': { lat: 17.1014, lng: 54.4533 },
  'batinah-sohar-highway': { lat: 23.5861, lng: 56.5442 },
};

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDurationMinutes(minutes: number, isAr: boolean): string {
  const rounded = Math.max(15, Math.round(minutes));
  if (rounded < 60) {
    return isAr ? `~${rounded} دقيقة` : `~${rounded} min`;
  }
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (isAr) {
    return mins > 0 ? `~${hrs} س ${mins} د` : `~${hrs} ساعة`;
  }
  return mins > 0 ? `~${hrs}h ${mins}m` : `~${hrs}h`;
}

export function WadiRadarTab({ lang, isOffline }: WadiRadarTabProps) {
  const t = UI_COPY[lang].radar;
  const isAr = lang === 'ar';

  const cachedGeofences = useMemo(() => readCachedEtiquetteRules(), []);

  // Region -> City Weather Selector & Searchable Dropdown State
  const [selectedRegionId, setSelectedRegionId] = useState<OmanRegionId>('muscat');
  const [selectedCityId, setSelectedCityId] = useState<string>('mabela');
  const [pinnedCityIds, setPinnedCityIds] = useState<string[]>([]);
  const [placeSearchQuery, setPlaceSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  const [weatherById, setWeatherById] = useState<Record<string, WeatherZone>>(() =>
    readCachedWeather()
  );
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  // Safety Support (PACDA / CDAA) Modal State
  const [safetyModalOpen, setSafetyModalOpen] = useState(false);
  const [safetyRegionId, setSafetyRegionId] = useState<OmanRegionId>('muscat');

  // Minimal 2-Option Traffic & Crowd Advisor State
  const [trafficMode, setTrafficMode] = useState<'route' | 'traffic'>('route');
  const [selectedDay, setSelectedDay] = useState<DayKey | null>(null);
  const [fromHubId, setFromHubId] = useState<string>('');
  const [toPlaceId, setToPlaceId] = useState<string>('');
  const [singlePlaceId, setSinglePlaceId] = useState<string>('');

  // Minimized GPS Cultural Etiquette Alerts State (auto-expands when offline for quick access)
  const [geofenceExpanded, setGeofenceExpanded] = useState(false);
  const [geofenceRegionFilter, setGeofenceRegionFilter] = useState<'all' | OmanRegionId>('all');
  const [selectedGeofenceId, setSelectedGeofenceId] = useState<string>(cachedGeofences[0].id);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'error'>('idle');
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    if (isOffline) {
      setGeofenceExpanded(true);
      setWeatherError(null);
      setWeatherLoading(false);
    }
  }, [isOffline]);

  const citiesInRegion = useMemo(
    () => OMAN_CITIES.filter((c) => c.regionId === selectedRegionId),
    [selectedRegionId]
  );

  const activeRegion = useMemo(
    () => OMAN_REGIONS.find((r) => r.id === selectedRegionId) ?? OMAN_REGIONS[0],
    [selectedRegionId]
  );

  const requestedCityIds = useMemo(
    () => Array.from(new Set([selectedCityId, ...pinnedCityIds])),
    [selectedCityId, pinnedCityIds]
  );

  const fetchWeatherForIds = useCallback(
    async (ids: string[], forceRefresh = false) => {
      if (ids.length === 0 || isOffline) return;
      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const qs = new URLSearchParams({ cityIds: ids.join(',') });
        if (forceRefresh) qs.set('refresh', '1');
        const resp = await fetch(`/api/weather?${qs.toString()}`);
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || 'Failed to fetch Open-Meteo weather.');
        }
        const fetched = (data.zones ?? []) as WeatherZone[];
        setWeatherById((prev) => {
          const next = { ...prev };
          fetched.forEach((z) => {
            next[z.id] = z;
          });
          saveWeatherCache(next);
          return next;
        });
      } catch (err) {
        setWeatherError(err instanceof Error ? err.message : 'Unable to reach Open-Meteo.');
      } finally {
        setWeatherLoading(false);
      }
    },
    [isOffline]
  );

  useEffect(() => {
    if (!isOffline) {
      fetchWeatherForIds(requestedCityIds, false);
    }
  }, [requestedCityIds, fetchWeatherForIds, isOffline]);

  const regionCountById = useMemo(() => {
    const map = new Map<OmanRegionId, number>();
    for (const city of OMAN_CITIES) {
      map.set(city.regionId, (map.get(city.regionId) ?? 0) + 1);
    }
    return map;
  }, []);

  const searchResults = useMemo(() => {
    const q = placeSearchQuery.trim().toLowerCase();
    const list = OMAN_CITIES.map((city) => {
      const region = OMAN_REGIONS.find((r) => r.id === city.regionId);
      return { city, region };
    });
    if (!q) return list;
    return list.filter(({ city, region }) => {
      const hay = [
        city.nameEn,
        city.nameAr,
        region?.nameEn ?? '',
        region?.nameAr ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [placeSearchQuery]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchDropdownOpen(false);
        setSafetyModalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSelectRegion = (regionId: OmanRegionId) => {
    setSelectedRegionId(regionId);
    setSafetyRegionId(regionId);
    const firstCity = OMAN_CITIES.find((c) => c.regionId === regionId);
    if (firstCity) {
      setSelectedCityId(firstCity.id);
    }
  };

  const handleSelectSearchCity = (regionId: OmanRegionId, cityId: string) => {
    setSelectedRegionId(regionId);
    setSafetyRegionId(regionId);
    setSelectedCityId(cityId);
    setSearchDropdownOpen(false);
    setPlaceSearchQuery('');
  };

  const handleOpenSafetySupport = () => {
    setSafetyRegionId(selectedRegionId);
    setSafetyModalOpen(true);
  };

  const handleTogglePinCity = (cityId: string) => {
    setPinnedCityIds((prev) =>
      prev.includes(cityId) ? prev.filter((id) => id !== cityId) : [...prev, cityId]
    );
  };

  const activeWeather = weatherById[selectedCityId];
  const isPinned = pinnedCityIds.includes(selectedCityId);
  const activeEmergency = PACDA_EMERGENCY_BY_REGION[safetyRegionId];
  const currentRegionEmergency = PACDA_EMERGENCY_BY_REGION[selectedRegionId];
  const safetyRegionObj =
    OMAN_REGIONS.find((r) => r.id === safetyRegionId) ?? OMAN_REGIONS[0];

  // Geofence filtering (from localStorage-cached cultural etiquette rules)
  const filteredGeofences = useMemo(
    () =>
      geofenceRegionFilter === 'all'
        ? cachedGeofences
        : cachedGeofences.filter((g) => g.regionId === geofenceRegionFilter),
    [geofenceRegionFilter, cachedGeofences]
  );

  useEffect(() => {
    if (!filteredGeofences.some((g) => g.id === selectedGeofenceId) && filteredGeofences[0]) {
      setSelectedGeofenceId(filteredGeofences[0].id);
    }
  }, [filteredGeofences, selectedGeofenceId]);

  const handleCheckGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('error');
      setGpsError(isAr ? 'متصفحك لا يدعم تحديد الموقع.' : 'Geolocation is not supported in this browser.');
      return;
    }
    setGpsStatus('locating');
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(coords);
        setGpsStatus('ready');
        let nearest = cachedGeofences[0];
        let minDist = Infinity;
        for (const site of cachedGeofences) {
          const d = haversineKm(coords.lat, coords.lng, site.lat, site.lng);
          if (d < minDist) {
            minDist = d;
            nearest = site;
          }
        }
        setGeofenceRegionFilter('all');
        setSelectedGeofenceId(nearest.id);
        setGeofenceExpanded(true);
      },
      () => {
        setGpsStatus('error');
        setGpsError(
          isAr
            ? 'تعذر الوصول للموقع. يمكنك اختيار أي موقع تراثي يدوياً.'
            : 'Location access denied. Select any heritage site manually.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const activeGeofence =
    filteredGeofences.find((g) => g.id === selectedGeofenceId) ??
    filteredGeofences[0] ??
    cachedGeofences[0];
  const distanceToSelected = userCoords
    ? haversineKm(userCoords.lat, userCoords.lng, activeGeofence.lat, activeGeofence.lng)
    : null;
  const isInsideSelected =
    distanceToSelected !== null && distanceToSelected <= activeGeofence.radiusKm;

  // Minimal Traffic & Crowd Advisor Result Computation
  const trafficResult = useMemo(() => {
    if (!selectedDay) return null;

    if (trafficMode === 'route') {
      if (!fromHubId || !toPlaceId) return null;
      const fromHub = TRAFFIC_ORIGIN_HUBS.find((h) => h.id === fromHubId);
      const toRoute = TRAFFIC_ROUTES.find((r) => r.id === toPlaceId);
      if (!fromHub || !toRoute) return null;

      const dayMetric =
        toRoute.congestionByDay.find((d) => d.dayKey === selectedDay) ??
        toRoute.congestionByDay[0];
      const destCoords = DESTINATION_COORDS[toRoute.id];

      let distanceKm = toRoute.distanceKm;
      let estMinutes = dayMetric.driveMinutes;

      if (destCoords) {
        const straightKm = haversineKm(fromHub.lat, fromHub.lng, destCoords.lat, destCoords.lng);
        const roadKm = Math.max(18, Math.round(straightKm * 1.28));
        distanceKm = roadKm;
        const baseDriveMin = Math.round((roadKm / 82) * 60 + (toRoute.fourByFourRequired ? 18 : 6));
        const congestionDelayMin = Math.round((dayMetric.score / 100) * (roadKm > 250 ? 45 : 35));
        estMinutes = baseDriveMin + congestionDelayMin;
      }

      return {
        routeLabelEn: `${fromHub.nameEn} → ${toRoute.placeNameEn}`,
        routeLabelAr: `${fromHub.nameAr} ← ${toRoute.placeNameAr}`,
        corridorNoteEn: toRoute.corridorEn,
        corridorNoteAr: toRoute.corridorAr,
        distanceKm,
        estMinutes,
        fourByFourRequired: toRoute.fourByFourRequired,
        metric: dayMetric,
        dayNoteEn: toRoute.dayNotesEn[selectedDay],
        dayNoteAr: toRoute.dayNotesAr[selectedDay],
        bestDepartureEn: toRoute.bestDepartureEn,
        bestDepartureAr: toRoute.bestDepartureAr,
      };
    }

    if (!singlePlaceId) return null;
    const targetRoute = TRAFFIC_ROUTES.find((r) => r.id === singlePlaceId);
    if (!targetRoute) return null;
    const dayMetric =
      targetRoute.congestionByDay.find((d) => d.dayKey === selectedDay) ??
      targetRoute.congestionByDay[0];

    return {
      routeLabelEn: targetRoute.placeNameEn,
      routeLabelAr: targetRoute.placeNameAr,
      corridorNoteEn: targetRoute.corridorEn,
      corridorNoteAr: targetRoute.corridorAr,
      distanceKm: targetRoute.distanceKm,
      estMinutes: dayMetric.driveMinutes,
      fourByFourRequired: targetRoute.fourByFourRequired,
      metric: dayMetric,
      dayNoteEn: targetRoute.dayNotesEn[selectedDay],
      dayNoteAr: targetRoute.dayNotesAr[selectedDay],
      bestDepartureEn: targetRoute.bestDepartureEn,
      bestDepartureAr: targetRoute.bestDepartureAr,
    };
  }, [selectedDay, trafficMode, fromHubId, toPlaceId, singlePlaceId]);

  return (
    <section aria-labelledby="radar-heading" className="space-y-5">
      {/* Header with Refresh + Safety Support Button */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-4">
        <div className="space-y-1 max-w-3xl">
          <h2
            id="radar-heading"
            className="font-display-serif text-2xl sm:text-3xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6] tracking-tight [text-wrap:balance]"
          >
            {t.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
            {t.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenSafetySupport}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-700/35 bg-red-50 hover:bg-red-100 text-red-800 dark:border-red-600/50 dark:bg-red-950/50 dark:hover:bg-red-950/80 dark:text-red-200 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LifeBuoy className="w-4 h-4" />
            <span>{t.safetySupportBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => fetchWeatherForIds(requestedCityIds, true)}
            disabled={weatherLoading || isOffline}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${weatherLoading ? 'animate-spin' : ''}`} />
            <span>{t.refreshWeather}</span>
          </button>
        </div>
      </div>

      {isOffline && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-amber-50 border border-amber-300 dark:bg-amber-950/50 dark:border-amber-700/50 text-xs sm:text-sm text-amber-950 dark:text-amber-100">
          <WifiOff className="w-4 h-4 shrink-0 text-amber-800 dark:text-amber-300" />
          <span>{t.offlineWeatherNotice}</span>
        </div>
      )}

      {/* Quick-Access Royal Oman Police (ROP) 9999 Offline Emergency Card */}
      <div
        role="region"
        aria-label={t.ropCardTitle}
        className="rounded-2xl bg-red-50/85 border border-red-300/80 dark:bg-red-950/40 dark:border-red-700/50 p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-red-800 dark:text-red-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{t.ropBadge}</span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? activeRegion.nameAr : activeRegion.nameEn}</span>
            </div>
            <h3 className="font-display-serif text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
              {t.ropCardTitle}
            </h3>
            <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed max-w-2xl">
              {t.ropSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="tel:9999"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <PhoneCall className="w-4 h-4" />
              <span className="font-mono tabular-nums">
                {t.tapToCall} 9999
              </span>
            </a>

            <a
              href={`tel:${currentRegionEmergency.regionalDispatch.replace(/\s+/g, '')}`}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-700/35 bg-white hover:bg-red-100/60 text-red-900 dark:border-red-600/50 dark:bg-[#1B2326] dark:hover:bg-[#222C30] dark:text-red-200 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <LifeBuoy className="w-4 h-4" />
              <span className="font-mono tabular-nums">
                PACDA: {currentRegionEmergency.regionalDispatch}
              </span>
            </a>

            <button
              type="button"
              onClick={handleOpenSafetySupport}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#1D1B18]/15 bg-white hover:bg-[#EFE9DF] text-[#1D1B18] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:hover:bg-[#222C30] dark:text-[#F4EFE6] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.ropDirectoryBtn}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-red-300/60 dark:border-red-700/40 text-xs text-[#1D1B18]/90 dark:text-[#F4EFE6]/90">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{t.ropSafetyRule1}</span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0E4D52] dark:text-[#5DC2C9] shrink-0 mt-0.5" />
            <span>{t.ropSafetyRule2}</span>
          </div>
        </div>
      </div>

      {/* Section 1: Searchable Dropdown + 7-Region & City Drill-Down Weather Explorer */}
      <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-4">
          <div className="space-y-1">
            <h3 className="font-display-serif text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
              {t.askPlaceTitle}
            </h3>
            <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6]">
              {isAr ? activeRegion.taglineAr : activeRegion.taglineEn}
            </p>
          </div>

          {/* Searchable Dropdown (Combobox) */}
          <div ref={searchContainerRef} className="relative w-full lg:w-96">
            <label
              htmlFor="radar-place-search"
              className="block text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9] mb-1.5"
            >
              {t.searchPlaceLabel}
            </label>
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#5C554C] dark:text-[#BDB4A6] absolute start-3.5 pointer-events-none" />
              <input
                id="radar-place-search"
                type="text"
                role="combobox"
                aria-expanded={searchDropdownOpen}
                aria-controls="radar-search-listbox"
                value={placeSearchQuery}
                onFocus={() => setSearchDropdownOpen(true)}
                onChange={(e) => {
                  setPlaceSearchQuery(e.target.value);
                  setSearchDropdownOpen(true);
                }}
                placeholder={t.searchPlaceholder}
                className="w-full min-h-[44px] ps-10 pe-16 py-2 rounded-xl border border-[#1D1B18]/18 bg-[#FBF9F5] text-sm text-[#1D1B18] placeholder:text-[#5C554C]/70 focus:outline-none focus:border-[#0E4D52] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6] dark:placeholder:text-[#BDB4A6]/60 dark:focus:border-[#5DC2C9]"
              />
              {placeSearchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setPlaceSearchQuery('');
                    setSearchDropdownOpen(true);
                  }}
                  aria-label={t.clearSearch}
                  className="absolute end-9 min-h-[32px] min-w-[32px] inline-flex items-center justify-center text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setSearchDropdownOpen((prev) => !prev)}
                aria-label={t.searchPlaceLabel}
                className="absolute end-2 min-h-[34px] min-w-[32px] inline-flex items-center justify-center text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6] cursor-pointer"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${searchDropdownOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            {searchDropdownOpen && (
              <div
                id="radar-search-listbox"
                role="listbox"
                className="absolute z-30 mt-1.5 w-full max-h-72 overflow-y-auto rounded-xl bg-white dark:bg-[#151C1E] border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 shadow-lg divide-y divide-[#1D1B18]/6 dark:divide-[#F4EFE6]/10"
              >
                {searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                    {t.noMatchingPlaces}
                  </div>
                ) : (
                  searchResults.map(({ city, region }) => {
                    const isSelected = city.id === selectedCityId;
                    return (
                      <button
                        key={city.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectSearchCity(city.regionId, city.id)}
                        className={`w-full min-h-[44px] px-4 py-2.5 text-start flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#0E4D52]/8 text-[#0E4D52] dark:bg-[#146B72]/25 dark:text-[#5DC2C9]'
                            : 'hover:bg-[#F6F2EA] text-[#1D1B18] dark:hover:bg-[#1B2326] dark:text-[#F4EFE6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">
                            {isAr ? city.nameAr : city.nameEn}
                          </div>
                          <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] truncate">
                            {isAr ? region?.nameAr : region?.nameEn}
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-[#5C554C] dark:text-[#BDB4A6] shrink-0">
                          {city.elevationM}m
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Two-Step Administrative Region -> City Drill-Down Menus */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
              {t.regionStepLabel}
            </span>
            <select
              value={selectedRegionId}
              onChange={(e) => handleSelectRegion(e.target.value as OmanRegionId)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#1D1B18]/18 bg-[#FBF9F5] text-sm font-medium text-[#1D1B18] focus:outline-none focus:border-[#0E4D52] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6] dark:focus:border-[#5DC2C9]"
            >
              {OMAN_REGIONS.map((region) => (
                <option key={region.id} value={region.id}>
                  {isAr ? region.nameAr : region.nameEn} ({regionCountById.get(region.id) ?? 0}{' '}
                  {t.areasCount})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
              {t.cityStepLabel}
            </span>
            <select
              value={selectedCityId}
              onChange={(e) => setSelectedCityId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#1D1B18]/18 bg-[#FBF9F5] text-sm font-medium text-[#1D1B18] focus:outline-none focus:border-[#0E4D52] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6] dark:focus:border-[#5DC2C9]"
            >
              {citiesInRegion.map((city) => (
                <option key={city.id} value={city.id}>
                  {isAr ? city.nameAr : city.nameEn}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Quick Drill-Down Buttons for Cities Within the Selected Region */}
        <div className="flex flex-wrap gap-2">
          {citiesInRegion.map((city) => {
            const active = city.id === selectedCityId;
            return (
              <button
                key={city.id}
                type="button"
                onClick={() => setSelectedCityId(city.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0E4D52] border-[#0E4D52] dark:bg-[#146B72] dark:border-[#146B72] text-white'
                    : 'bg-[#F6F2EA] border-transparent text-[#1D1B18] hover:bg-[#EBE3D5] dark:bg-[#1B2326] dark:text-[#F4EFE6] dark:hover:bg-[#222C30]'
                }`}
              >
                {isAr ? city.nameAr : city.nameEn}
              </button>
            );
          })}
        </div>

        {/* Focused Single-City Live Telemetry View */}
        {weatherError && !isOffline ? (
          <div className="rounded-xl border border-red-300 bg-red-50/60 dark:border-red-700/60 dark:bg-red-950/40 p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-red-700 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{weatherError}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchWeatherForIds(requestedCityIds, true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium cursor-pointer shrink-0"
            >
              {t.refreshWeather}
            </button>
          </div>
        ) : !activeWeather ? (
          <div className="min-h-[160px] p-6 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 flex items-center justify-center text-center text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6]">
            {isOffline ? t.cachedWeatherEmpty : t.syncing}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] flex flex-wrap items-center gap-2">
                  <span>{isAr ? activeWeather.regionAr : activeWeather.regionEn}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeWeather.latitude.toFixed(3)}, {activeWeather.longitude.toFixed(3)}
                  </span>
                  {isOffline && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-800 dark:text-amber-300 font-medium">
                        {t.cachedWeatherTag}
                      </span>
                    </>
                  )}
                </div>
                <h4 className="font-display-serif text-2xl sm:text-3xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                  {isAr ? activeWeather.nameAr : activeWeather.nameEn}
                </h4>
                <div className="text-sm text-[#5C554C] dark:text-[#BDB4A6]">
                  {isAr ? activeWeather.conditionAr : activeWeather.conditionEn}
                  <span aria-hidden="true"> · </span>
                  <span>
                    {t.feelsLike}{' '}
                    <span className="font-mono tabular-nums font-medium text-[#1D1B18] dark:text-[#F4EFE6]">
                      {activeWeather.apparentTemperatureC.toFixed(1)}°C
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="text-start md:text-end">
                  <div className="font-mono tabular-nums text-4xl sm:text-5xl font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    {activeWeather.temperatureC.toFixed(1)}°C
                  </div>
                  <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] mt-1">
                    {t.heatRiskLabels[activeWeather.heatRisk]}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleTogglePinCity(activeWeather.id)}
                  className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isPinned
                      ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white'
                      : 'bg-white border border-[#0E4D52] text-[#0E4D52] hover:bg-[#0E4D52]/8 dark:bg-[#151C1E] dark:border-[#5DC2C9] dark:text-[#5DC2C9] dark:hover:bg-[#5DC2C9]/10'
                  }`}
                >
                  {isPinned ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{isPinned ? t.inWatchlistBtn : t.addWatchlistBtn}</span>
                </button>
              </div>
            </div>

            {/* Clean 5-Metric Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 py-4 border-y border-[#1D1B18]/10 dark:border-[#F4EFE6]/12">
              <div>
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5 text-[#0E4D52] dark:text-[#5DC2C9]" />
                  <span>{t.windLabel}</span>
                </div>
                <div className="font-mono tabular-nums text-lg font-semibold text-[#1D1B18] dark:text-[#F4EFE6] mt-1">
                  {Math.round(activeWeather.windSpeedKmh)} km/h
                </div>
              </div>

              <div>
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] flex items-center gap-1.5">
                  <CloudRain className="w-3.5 h-3.5 text-[#0E4D52] dark:text-[#5DC2C9]" />
                  <span>{t.rainLabel}</span>
                </div>
                <div className="font-mono tabular-nums text-lg font-semibold text-[#1D1B18] dark:text-[#F4EFE6] mt-1">
                  {activeWeather.precipitationMm.toFixed(1)} mm
                </div>
              </div>

              <div>
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] flex items-center gap-1.5">
                  <Thermometer className="w-3.5 h-3.5 text-[#0E4D52] dark:text-[#5DC2C9]" />
                  <span>{t.rainChanceLabel}</span>
                </div>
                <div className="font-mono tabular-nums text-lg font-semibold text-[#1D1B18] dark:text-[#F4EFE6] mt-1">
                  {activeWeather.precipitationProbMax}%
                </div>
              </div>

              <div>
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] flex items-center gap-1.5">
                  <Droplets className="w-3.5 h-3.5 text-[#0E4D52] dark:text-[#5DC2C9]" />
                  <span>{t.humidityLabel}</span>
                </div>
                <div className="font-mono tabular-nums text-lg font-semibold text-[#1D1B18] dark:text-[#F4EFE6] mt-1">
                  {activeWeather.humidityPct}%
                </div>
              </div>

              <div>
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] flex items-center gap-1.5">
                  <Mountain className="w-3.5 h-3.5 text-[#0E4D52] dark:text-[#5DC2C9]" />
                  <span>{t.elevationLabel}</span>
                </div>
                <div className="font-mono tabular-nums text-lg font-semibold text-[#1D1B18] dark:text-[#F4EFE6] mt-1">
                  {activeWeather.elevationM} m
                </div>
              </div>
            </div>

            {/* Safety & Flood Status + Quick Regional Support Link */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium shrink-0 ${
                  activeWeather.floodRisk === 'high'
                    ? 'text-red-800 bg-red-50 border-red-200 dark:text-red-200 dark:bg-red-950/50 dark:border-red-700/60'
                    : activeWeather.floodRisk === 'moderate'
                      ? 'text-[#8B4E20] bg-[#B56E37]/10 border-[#B56E37]/30 dark:text-[#E4B887] dark:bg-[#B56E37]/20 dark:border-[#E4B887]/40'
                      : 'text-[#0E4D52] bg-[#0E4D52]/8 border-[#0E4D52]/20 dark:text-[#5DC2C9] dark:bg-[#146B72]/20 dark:border-[#5DC2C9]/30'
                }`}
              >
                {activeWeather.floodRisk === 'low' ? (
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                )}
                <span>{t.floodRiskLabels[activeWeather.floodRisk]}</span>
              </div>

              <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed flex-1">
                {isAr ? activeWeather.safetyAdviceAr : activeWeather.safetyAdviceEn}
              </p>

              <button
                type="button"
                onClick={handleOpenSafetySupport}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-700/30 text-red-800 hover:bg-red-50 dark:border-red-600/50 dark:text-red-200 dark:hover:bg-red-950/50 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>{t.safetySupportBtn}</span>
              </button>
            </div>
          </div>
        )}

        {/* Saved / Watchlist Comparison */}
        {pinnedCityIds.length > 0 ? (
          <div className="space-y-3 pt-2">
            <div className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
              {t.watchlistHeading}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {pinnedCityIds.map((id) => {
                const z = weatherById[id];
                const def = OMAN_CITIES.find((c) => c.id === id);
                if (!def) return null;
                return (
                  <div
                    key={id}
                    className={`p-4 rounded-xl border transition-colors flex items-center justify-between gap-3 ${
                      id === selectedCityId
                        ? 'bg-[#0E4D52]/6 border-[#0E4D52]/40 dark:bg-[#146B72]/20 dark:border-[#5DC2C9]/45'
                        : 'bg-[#FBF9F5] border-[#1D1B18]/10 dark:bg-[#1B2326] dark:border-[#F4EFE6]/12'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRegionId(def.regionId);
                        setSafetyRegionId(def.regionId);
                        setSelectedCityId(def.id);
                      }}
                      className="text-start flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6] truncate">
                        {isAr ? def.nameAr : def.nameEn}
                      </div>
                      {z ? (
                        <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] font-mono tabular-nums mt-0.5">
                          {z.temperatureC.toFixed(1)}°C · {Math.round(z.windSpeedKmh)} km/h ·{' '}
                          {z.precipitationMm.toFixed(1)} mm · {z.humidityPct}%
                        </div>
                      ) : (
                        <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] mt-0.5">
                          {t.syncing}
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTogglePinCity(id)}
                      aria-label={t.removePlaceBtn}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-[#5C554C] dark:text-[#BDB4A6] hover:text-red-700 hover:bg-red-50 dark:hover:text-red-300 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">{t.watchlistHint}</p>
        )}
      </div>

      {/* Section 2: Minimal Traffic & Crowd Advisor (2 Clear Options + On-Demand Single Day Result) */}
      <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-4">
          <div className="space-y-1">
            <h3 className="font-display-serif text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
              {t.trafficTitle}
            </h3>
            <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6]">
              {t.trafficSubtitle}
            </p>
          </div>

          {/* Two Clear User Option Modes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 rounded-xl bg-[#F6F2EA] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 shrink-0">
            <button
              type="button"
              onClick={() => setTrafficMode('route')}
              className={`min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                trafficMode === 'route'
                  ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white font-semibold'
                  : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Route className="w-3.5 h-3.5 shrink-0" />
              <span>{t.modeRouteBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setTrafficMode('traffic')}
              className={`min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                trafficMode === 'traffic'
                  ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white font-semibold'
                  : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
              }`}
            >
              <Gauge className="w-3.5 h-3.5 shrink-0" />
              <span>{t.modeTrafficBtn}</span>
            </button>
          </div>
        </div>

        {/* Step 1: Choose Day of the Week */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
            {t.dayStepLabel}
          </div>
          <div className="grid grid-cols-7 gap-1.5 p-1 rounded-xl bg-[#F6F2EA] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12">
            {ALL_DAYS.map((dayKey) => {
              const active = selectedDay === dayKey;
              return (
                <button
                  key={dayKey}
                  type="button"
                  onClick={() => setSelectedDay(dayKey)}
                  className={`min-h-[42px] px-2 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white font-semibold'
                      : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  {t.daysShort[dayKey]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Choose Origin -> Destination OR Single Place */}
        {trafficMode === 'route' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                {t.fromLabel}
              </span>
              <select
                value={fromHubId}
                onChange={(e) => setFromHubId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#1D1B18]/18 bg-[#FBF9F5] text-sm font-medium text-[#1D1B18] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6]"
              >
                <option value="">{t.selectFromPlaceholder}</option>
                {TRAFFIC_ORIGIN_HUBS.map((hub) => (
                  <option key={hub.id} value={hub.id}>
                    {isAr ? hub.nameAr : hub.nameEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                {t.toLabel}
              </span>
              <select
                value={toPlaceId}
                onChange={(e) => setToPlaceId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#1D1B18]/18 bg-[#FBF9F5] text-sm font-medium text-[#1D1B18] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6]"
              >
                <option value="">{t.selectToPlaceholder}</option>
                {TRAFFIC_ROUTES.map((route) => (
                  <option key={route.id} value={route.id}>
                    {isAr ? route.placeNameAr : route.placeNameEn}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
              {t.placeStepLabel}
            </span>
            <select
              value={singlePlaceId}
              onChange={(e) => setSinglePlaceId(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#1D1B18]/18 bg-[#FBF9F5] text-sm font-medium text-[#1D1B18] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6]"
            >
              <option value="">{t.selectPlacePlaceholder}</option>
              {TRAFFIC_ROUTES.map((route) => (
                <option key={route.id} value={route.id}>
                  {isAr ? route.placeNameAr : route.placeNameEn}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* Reveal ONLY when Day AND Place/Route are selected */}
        {!trafficResult || !selectedDay ? (
          <div className="p-5 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-dashed border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6]">
            {t.emptyTrafficPrompt}
          </div>
        ) : (
          <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-medium text-[#0E4D52] dark:text-[#5DC2C9]">
                  {t.daysFull[selectedDay]} · {t.routePathLabel}
                </div>
                <h4 className="font-display-serif text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                  {isAr ? trafficResult.routeLabelAr : trafficResult.routeLabelEn}
                </h4>
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] flex flex-wrap items-center gap-2">
                  <span>{isAr ? trafficResult.corridorNoteAr : trafficResult.corridorNoteEn}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{trafficResult.distanceKm} km</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Car className="w-3.5 h-3.5" />
                    <span>
                      {trafficResult.fourByFourRequired ? t.fourByFourBadge : t.sedanOkBadge}
                    </span>
                  </span>
                </div>
              </div>

              <div className="text-start sm:text-end shrink-0">
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                  {t.estTravelTimeLabel}
                </div>
                <div className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                  {formatDurationMinutes(trafficResult.estMinutes, isAr)}
                </div>
              </div>
            </div>

            {/* Single Traffic Bar for the Selected Day Only */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                  {t.trafficLevelLabel} ({t.daysFull[selectedDay]})
                </span>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    trafficResult.metric.level === 'quiet'
                      ? 'text-[#0E4D52] dark:text-[#5DC2C9]'
                      : trafficResult.metric.level === 'moderate'
                        ? 'text-[#8B4E20] dark:text-[#E4B887]'
                        : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {t.levels[trafficResult.metric.level]} · {trafficResult.metric.score}%
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-[#EBE3D5] dark:bg-[#0D1112] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    trafficResult.metric.level === 'quiet'
                      ? 'bg-[#0E4D52] dark:bg-[#5DC2C9]'
                      : trafficResult.metric.level === 'moderate'
                        ? 'bg-[#B56E37] dark:bg-[#E4B887]'
                        : 'bg-red-600 dark:bg-red-500'
                  }`}
                  style={{ width: `${trafficResult.metric.score}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#151C1E] border border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-1">
                <div className="font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                  {t.dayAdvisoryLabel}
                </div>
                <p className="text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-relaxed">
                  {isAr ? trafficResult.dayNoteAr : trafficResult.dayNoteEn}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#151C1E] border border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-1">
                <div className="font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                  {t.bestDeparture}
                </div>
                <p className="text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-relaxed">
                  {isAr ? trafficResult.bestDepartureAr : trafficResult.bestDepartureEn}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Section 3: Minimized GPS Cultural Etiquette Alerts Bar (Collapsible) */}
      <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <MapPin className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887] shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                {t.geofenceTitle}
              </div>
              <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                {isAr ? activeGeofence.nameAr : activeGeofence.nameEn}
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">
                  {distanceToSelected !== null
                    ? isInsideSelected
                      ? t.insideGeofence
                      : `${distanceToSelected.toFixed(1)} ${t.distanceAway}`
                    : isAr
                      ? activeGeofence.governorateAr
                      : activeGeofence.governorateEn}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t.selectSiteLabel}
              value={activeGeofence.id}
              onChange={(e) => {
                setSelectedGeofenceId(e.target.value);
                setGeofenceExpanded(true);
              }}
              className="min-h-[40px] max-w-[230px] px-3 py-1.5 rounded-xl border border-[#1D1B18]/15 bg-[#FBF9F5] text-xs font-medium text-[#1D1B18] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6]"
            >
              {filteredGeofences.map((site) => (
                <option key={site.id} value={site.id}>
                  {isAr ? site.nameAr : site.nameEn}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleCheckGps}
              disabled={gpsStatus === 'locating'}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#0E4D52] text-[#0E4D52] hover:bg-[#0E4D52]/8 dark:border-[#5DC2C9] dark:text-[#5DC2C9] dark:hover:bg-[#5DC2C9]/10 text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{gpsStatus === 'locating' ? t.checkingGps : t.checkGpsBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setGeofenceExpanded((prev) => !prev)}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F6F2EA] hover:bg-[#EBE3D5] text-[#1D1B18] dark:bg-[#1B2326] dark:hover:bg-[#222C30] dark:text-[#F4EFE6] text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <span>{geofenceExpanded ? t.hideEtiquetteBtn : t.showEtiquetteBtn}</span>
              {geofenceExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {gpsError && (
          <div className="text-xs text-[#8B4E20] dark:text-[#E4B887] bg-[#B56E37]/10 dark:bg-[#B56E37]/20 px-3 py-2 rounded-xl">
            {gpsError}
          </div>
        )}

        {geofenceExpanded && (
          <div className="pt-3 border-t border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">{t.geofenceSubtitle}</p>
              <select
                aria-label={t.regionStepLabel}
                value={geofenceRegionFilter}
                onChange={(e) => setGeofenceRegionFilter(e.target.value as 'all' | OmanRegionId)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#1D1B18]/15 bg-[#FBF9F5] text-xs font-medium text-[#1D1B18] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6]"
              >
                <option value="all">{t.allRegionsOption}</option>
                {OMAN_REGIONS.map((reg) => (
                  <option key={reg.id} value={reg.id}>
                    {isAr ? reg.nameAr : reg.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-1">
                <div className="font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                  {t.dressCodeLabel}
                </div>
                <p className="text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-relaxed">
                  {isAr ? activeGeofence.dressCodeAr : activeGeofence.dressCodeEn}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-1">
                <div className="font-semibold text-[#0E4D52] dark:text-[#5DC2C9] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t.hoursLabel}</span>
                </div>
                <p className="text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 font-mono tabular-nums">
                  {isAr ? activeGeofence.visitingHoursAr : activeGeofence.visitingHoursEn}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-1.5">
                <div className="font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                  {t.etiquetteLabel}
                </div>
                <ul className="space-y-1 text-[#1D1B18]/85 dark:text-[#F4EFE6]/85">
                  {(isAr ? activeGeofence.etiquetteRulesAr : activeGeofence.etiquetteRulesEn).map(
                    (rule, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-[#B56E37] dark:text-[#E4B887]">•</span>
                        <span>{rule}</span>
                      </li>
                    )
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Safety Support Modal (PACDA / CDAA Regional Emergency Contacts) */}
      {safetyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="safety-support-title"
          className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 max-w-lg w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-1.5">
                  <LifeBuoy className="w-4 h-4" />
                  <span>{isAr ? safetyRegionObj.nameAr : safetyRegionObj.nameEn}</span>
                </div>
                <h3
                  id="safety-support-title"
                  className="font-display-serif text-xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
                >
                  {t.safetySupportTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSafetyModalOpen(false)}
                aria-label={t.safetySupportClose}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-[#5C554C] dark:text-[#BDB4A6] hover:bg-[#F6F2EA] dark:hover:bg-[#1B2326] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Region Switcher inside Safety Support */}
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                {t.regionStepLabel}
              </span>
              <select
                value={safetyRegionId}
                onChange={(e) => setSafetyRegionId(e.target.value as OmanRegionId)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#1D1B18]/15 bg-[#FBF9F5] text-sm font-medium text-[#1D1B18] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6]"
              >
                {OMAN_REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isAr ? r.nameAr : r.nameEn}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-3">
              {/* Universal 9999 */}
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 dark:bg-red-950/50 dark:border-red-700/50 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-red-900 dark:text-red-200">
                    {t.universalEmergencyLabel}
                  </div>
                  <div className="font-mono tabular-nums text-2xl font-bold text-red-700 dark:text-red-300 mt-0.5">
                    {activeEmergency.universalEmergency}
                  </div>
                </div>
                <a
                  href={`tel:${activeEmergency.universalEmergency}`}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-semibold whitespace-nowrap"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>{t.tapToCall}</span>
                </a>
              </div>

              {/* PACDA Operations Center */}
              <div className="p-4 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    {t.cdaaHotlineLabel}
                  </div>
                  <div className="font-mono tabular-nums text-lg font-semibold text-[#1D1B18] dark:text-[#F4EFE6] mt-0.5">
                    {activeEmergency.cdaaHotline}
                  </div>
                </div>
                <a
                  href={`tel:${activeEmergency.cdaaHotline.replace(/\s+/g, '')}`}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#0E4D52] text-[#0E4D52] hover:bg-[#0E4D52]/8 dark:border-[#5DC2C9] dark:text-[#5DC2C9] dark:hover:bg-[#5DC2C9]/10 text-xs font-semibold whitespace-nowrap"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>{t.tapToCall}</span>
                </a>
              </div>

              {/* Regional Dispatch */}
              <div className="p-4 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    {t.regionalDispatchLabel}
                  </div>
                  <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] truncate mt-0.5">
                    {isAr ? activeEmergency.stationNameAr : activeEmergency.stationNameEn}
                  </div>
                  <div className="font-mono tabular-nums text-lg font-semibold text-[#1D1B18] dark:text-[#F4EFE6] mt-0.5">
                    {activeEmergency.regionalDispatch}
                  </div>
                </div>
                <a
                  href={`tel:${activeEmergency.regionalDispatch.replace(/\s+/g, '')}`}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#0E4D52] text-[#0E4D52] hover:bg-[#0E4D52]/8 dark:border-[#5DC2C9] dark:text-[#5DC2C9] dark:hover:bg-[#5DC2C9]/10 text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>{t.tapToCall}</span>
                </a>
              </div>

              <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed bg-[#F6F2EA] dark:bg-[#1B2326] p-3 rounded-xl">
                {isAr ? activeEmergency.guidanceAr : activeEmergency.guidanceEn}
              </p>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setSafetyModalOpen(false)}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium cursor-pointer"
              >
                {t.safetySupportClose}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
