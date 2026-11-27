import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  ShoppingBag,
  Wallet,
  ScanLine,
  Store,
  WifiOff,
  Download,
  MessageCircle,
  Compass,
  Star,
  MapPin,
  Send,
  Sparkles,
  MessageSquareHeart,
  Check,
} from 'lucide-react';
import type {
  AppFeedbackCategory,
  AppFeedbackEntry,
  Language,
  SpotReviewEntry,
  TabId,
  TripPlanItem,
  TripRating,
} from '../types';
import { OMAN_HIDDEN_GEMS } from '../data/omanData';
import { UI_COPY } from '../i18n/translations';
import {
  appendAppFeedback,
  appendSpotReview,
  readAppFeedback,
  readCachedSadeeqState,
  readDownloadedMapIds,
  readScanCount,
  readSpotReviews,
  readTripRatings,
  SAFAR_STATE_EVENT,
} from '../utils/offlineStorage';
import {
  downloadGpxSegment,
  OFFLINE_MAP_SEGMENTS,
  resolveOfflineSegmentForGem,
  type OfflineMapSegment,
} from '../utils/offlineMaps';
import { ImageWithFallback } from './ImageWithFallback';

export type DashboardSection = 'overview' | 'feedback';

interface MySafarDashboardModalProps {
  open: boolean;
  initialSection: DashboardSection;
  lang: Language;
  isOffline: boolean;
  items: TripPlanItem[];
  wishlistIds: string[];
  onClose: () => void;
  onNavigateTab: (tab: TabId) => void;
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
}

const FEEDBACK_CATEGORIES: AppFeedbackCategory[] = [
  'scanner',
  'planner',
  'radar',
  'marketplace',
  'performance',
  'suggestion',
];

function formatOmr(val: number): string {
  return val.toFixed(3);
}

function formatShortDate(iso: string, lang: Language): string {
  try {
    const date = new Date(iso);
    return date.toLocaleDateString(lang === 'ar' ? 'ar-OM' : 'en-GB', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function MySafarDashboardModal({
  open,
  initialSection,
  lang,
  isOffline,
  items,
  wishlistIds,
  onClose,
  onNavigateTab,
  onUpdateQty,
  onRemoveItem,
  onClearAll,
}: MySafarDashboardModalProps) {
  const t = UI_COPY[lang].dashboard;
  const drawerT = UI_COPY[lang].drawer;
  const appFbT = UI_COPY[lang].appFeedback;
  const currency = UI_COPY[lang].currency;
  const isAr = lang === 'ar';

  const [section, setSection] = useState<DashboardSection>(initialSection);
  const [feedbackTab, setFeedbackTab] = useState<'spot' | 'app'>('spot');
  const [logFilter, setLogFilter] = useState<'all' | 'spot' | 'app'>('all');
  const [confirmed, setConfirmed] = useState(false);
  const [offlineToast, setOfflineToast] = useState(false);

  // Synced dynamic localStorage snapshots
  const [sadeeqCache, setSadeeqCache] = useState(() => readCachedSadeeqState());
  const [scanCount, setScanCount] = useState(() => readScanCount());
  const [downloadedMaps, setDownloadedMaps] = useState(() => readDownloadedMapIds());
  const [spotReviews, setSpotReviews] = useState<SpotReviewEntry[]>(() => readSpotReviews());
  const [tripRatings, setTripRatings] = useState<TripRating[]>(() => readTripRatings());
  const [appFeedbackList, setAppFeedbackList] = useState<AppFeedbackEntry[]>(() => readAppFeedback());

  // Trip & Spot Review Form State
  const [selectedSpotId, setSelectedSpotId] = useState<string>(OMAN_HIDDEN_GEMS[0].id);
  const [spotRating, setSpotRating] = useState<number>(0);
  const [spotHover, setSpotHover] = useState<number>(0);
  const [spotSafetyTags, setSpotSafetyTags] = useState<string[]>([]);
  const [spotComment, setSpotComment] = useState('');
  const [spotError, setSpotError] = useState<string | null>(null);
  const [spotSavedFlash, setSpotSavedFlash] = useState(false);

  // General App Feedback Form State
  const [appRating, setAppRating] = useState<number>(0);
  const [appHover, setAppHover] = useState<number>(0);
  const [appCategory, setAppCategory] = useState<AppFeedbackCategory>('planner');
  const [appTags, setAppTags] = useState<string[]>([]);
  const [appComment, setAppComment] = useState('');
  const [appError, setAppError] = useState<string | null>(null);
  const [appSavedFlash, setAppSavedFlash] = useState(false);

  const syncAllSnapshots = () => {
    setSadeeqCache(readCachedSadeeqState());
    setScanCount(readScanCount());
    setDownloadedMaps(readDownloadedMapIds());
    setSpotReviews(readSpotReviews());
    setTripRatings(readTripRatings());
    setAppFeedbackList(readAppFeedback());
  };

  useEffect(() => {
    if (open) {
      setSection(initialSection);
      syncAllSnapshots();
    }
  }, [open, initialSection]);

  useEffect(() => {
    const handleSync = () => syncAllSnapshots();
    window.addEventListener(SAFAR_STATE_EVENT, handleSync);
    return () => window.removeEventListener(SAFAR_STATE_EVENT, handleSync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const activePlan = sadeeqCache?.plan ?? null;
  const plannedBudgetOmr = useMemo(() => {
    if (activePlan) {
      const a = activePlan.budgetAllocation;
      return (
        a.accommodationOmr +
        a.fourByFourOmr +
        a.campingGearOmr +
        a.tourGuideOmr +
        a.baqalaFoodOmr +
        a.activitiesAndEntryOmr
      );
    }
    const target = Number(sadeeqCache?.budgetInput ?? 0);
    return Number.isFinite(target) && target > 0 ? target : 0;
  }, [activePlan, sadeeqCache]);

  const activeDurationDays = useMemo(() => {
    const val = Math.max(1, Math.round(Number(sadeeqCache?.durationInput) || 4));
    return sadeeqCache?.durationUnit === 'months' ? val * 30 : val;
  }, [sadeeqCache]);

  const smeItems = items.filter((i) => i.type === 'sme');
  const bookingItems = items.filter((i) => i.type === 'booking');
  const smeReservedCount = smeItems.reduce((sum, i) => sum + i.quantity, 0);
  const totalCartOmr = items.reduce((sum, i) => sum + i.priceOmr * i.quantity, 0);

  // Offline packs ready = downloaded GPX routes + core auto-cached packs (Phrasebook, Etiquette, Saved Plan if any)
  const coreCachedPacks = 2 + (activePlan ? 1 : 0);
  const offlinePacksCount = downloadedMaps.length + coreCachedPacks;

  const spotChoices = useMemo(() => {
    const base = OMAN_HIDDEN_GEMS.map((gem) => ({
      id: gem.id,
      nameEn: gem.nameEn,
      nameAr: gem.nameAr,
    }));
    if (activePlan) {
      return [
        {
          id: 'active-sadeeq-trip',
          nameEn: `${t.spotReview.activeTripPrefix}: ${activePlan.titleEn}`,
          nameAr: `${t.spotReview.activeTripPrefix}: ${activePlan.titleAr}`,
        },
        ...base,
      ];
    }
    return base;
  }, [activePlan, t.spotReview.activeTripPrefix]);

  const whatsAppExportHref = useMemo(() => {
    if (!activePlan) return '#';
    const title = isAr ? activePlan.titleAr : activePlan.titleEn;
    const gemsList = activePlan.recommendedGems
      .slice(0, 4)
      .map((g) => `• ${isAr ? g.nameAr : g.nameEn}`)
      .join('\n');
    const text = isAr
      ? `ملخص لوحة سفري — سفر عُمان\n${title}\nالمدة: ${activeDurationDays} يوم | الميزانية: ${formatOmr(plannedBudgetOmr)} ${currency}\n\nالوجهات:\n${gemsList}`
      : `My Safar Oman Trip Summary\n${title}\nDuration: ${activeDurationDays} days | Planned Budget: ${formatOmr(plannedBudgetOmr)} ${currency}\n\nDestinations:\n${gemsList}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [activePlan, activeDurationDays, plannedBudgetOmr, currency, isAr]);

  const handleDownloadOfflinePack = () => {
    const segments: OfflineMapSegment[] = activePlan
      ? Array.from(
          new Map(
            activePlan.recommendedGems.map((gem) => {
              const seg = resolveOfflineSegmentForGem(gem);
              return [seg.id, seg] as const;
            })
          ).values()
        )
      : [OFFLINE_MAP_SEGMENTS[0]];

    const nextIds = new Set(downloadedMaps);
    segments.forEach((seg, idx) => {
      nextIds.add(seg.id);
      if (idx === 0) {
        downloadGpxSegment(seg, lang);
      } else {
        window.setTimeout(() => downloadGpxSegment(seg, lang), idx * 180);
      }
    });
    try {
      const arr = Array.from(nextIds);
      window.localStorage.setItem('safar-oman-offline-maps', JSON.stringify(arr));
      setDownloadedMaps(arr);
    } catch {
      // Ignore storage error
    }
    setOfflineToast(true);
    window.setTimeout(() => setOfflineToast(false), 2500);
  };

  const toggleSpotSafetyTag = (tag: string) => {
    setSpotSafetyTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const toggleAppTag = (tag: string) => {
    setAppTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleSubmitSpotReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (spotRating < 1) {
      setSpotError(t.spotReview.selectStarError);
      return;
    }
    setSpotError(null);
    const chosenSpot = spotChoices.find((s) => s.id === selectedSpotId) ?? spotChoices[0];
    const entry: SpotReviewEntry = {
      id: `spot-${Date.now()}`,
      spotId: chosenSpot.id,
      spotNameEn: chosenSpot.nameEn,
      spotNameAr: chosenSpot.nameAr,
      rating: spotRating,
      safetyCrowdTags: spotSafetyTags,
      comment: spotComment.trim(),
      authorName: isAr ? 'مسافر سفر عُمان' : 'Safar Traveler',
      isUserSubmitted: true,
      createdAt: new Date().toISOString(),
    };
    const next = appendSpotReview(entry);
    setSpotReviews(next);
    setSpotRating(0);
    setSpotHover(0);
    setSpotSafetyTags([]);
    setSpotComment('');
    setSpotSavedFlash(true);
    window.setTimeout(() => setSpotSavedFlash(false), 2600);

    if (!isOffline) {
      try {
        await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'spot_review',
            rating: entry.rating,
            category: 'spot',
            spotName: entry.spotNameEn,
            tags: entry.safetyCrowdTags,
            comment: entry.comment,
          }),
        });
      } catch {
        // Already saved in localStorage
      }
    }
  };

  const handleSubmitAppFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (appRating < 1) {
      setAppError(appFbT.selectRatingError);
      return;
    }
    setAppError(null);
    let synced = false;
    if (!isOffline) {
      try {
        const resp = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'app_feedback',
            rating: appRating,
            category: appCategory,
            tags: appTags,
            comment: appComment.trim(),
          }),
        });
        if (resp.ok) synced = true;
      } catch {
        synced = false;
      }
    }

    const entry: AppFeedbackEntry = {
      id: `appfb-${Date.now()}`,
      rating: appRating,
      category: appCategory,
      tags: appTags,
      comment: appComment.trim(),
      createdAt: new Date().toISOString(),
      synced,
    };
    const next = appendAppFeedback(entry);
    setAppFeedbackList(next);
    setAppRating(0);
    setAppHover(0);
    setAppTags([]);
    setAppComment('');
    setAppSavedFlash(true);
    window.setTimeout(() => setAppSavedFlash(false), 2600);
  };

  const unifiedCommunityLog = useMemo(() => {
    type LogEntry = {
      id: string;
      kind: 'spot' | 'trip' | 'app';
      title: string;
      rating: number;
      tags: string[];
      comment: string;
      author: string;
      isUser: boolean;
      createdAt: string;
    };

    const spots: LogEntry[] = spotReviews.map((s) => ({
      id: s.id,
      kind: 'spot',
      title: isAr ? s.spotNameAr : s.spotNameEn,
      rating: s.rating,
      tags: s.safetyCrowdTags,
      comment: s.comment,
      author: s.authorName,
      isUser: s.isUserSubmitted,
      createdAt: s.createdAt,
    }));

    const trips: LogEntry[] = tripRatings.map((tr, idx) => ({
      id: `tr-${idx}-${tr.submittedAt}`,
      kind: 'trip',
      title: tr.planTitle,
      rating: tr.rating,
      tags: [UI_COPY[lang].planner.roles[tr.travelerRole]],
      comment: tr.comment,
      author: t.communityLog.youBadge,
      isUser: true,
      createdAt: tr.submittedAt,
    }));

    const apps: LogEntry[] = appFeedbackList.map((af) => ({
      id: af.id,
      kind: 'app',
      title: appFbT.categories[af.category],
      rating: af.rating,
      tags: af.tags,
      comment: af.comment,
      author: t.communityLog.youBadge,
      isUser: true,
      createdAt: af.createdAt,
    }));

    const combined = [...spots, ...trips, ...apps].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (logFilter === 'spot') {
      return combined.filter((item) => item.kind === 'spot' || item.kind === 'trip');
    }
    if (logFilter === 'app') {
      return combined.filter((item) => item.kind === 'app');
    }
    return combined;
  }, [spotReviews, tripRatings, appFeedbackList, logFilter, isAr, lang, appFbT.categories, t.communityLog.youBadge]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="safar-dashboard-title"
      className="fixed inset-0 z-50 bg-black/50 dark:bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FBF9F5] dark:bg-[#13191B] rounded-t-3xl sm:rounded-2xl border border-[#1D1B18]/12 dark:border-[#F4EFE6]/15 max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-4 py-4 sm:px-6 bg-white dark:bg-[#151C1E] border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="safar-dashboard-title"
              className="font-display-serif text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
            >
              {t.title}
            </h2>
            <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] truncate sm:whitespace-normal">
              {t.subtitle}
            </p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFE9DF]/80 dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12">
              <button
                type="button"
                onClick={() => setSection('overview')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  section === 'overview'
                    ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white font-semibold'
                    : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                }`}
              >
                {t.sectionOverview}
              </button>
              <button
                type="button"
                onClick={() => setSection('feedback')}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  section === 'feedback'
                    ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white font-semibold'
                    : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                }`}
              >
                {t.sectionFeedback}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.closeBtn}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#1D1B18]/12 dark:border-[#F4EFE6]/15 text-[#1D1B18] dark:text-[#F4EFE6] hover:bg-[#F6F2EA] dark:hover:bg-[#1B2326] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Dashboard Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* 1. Traveler Stats Overview (4 Dynamic Metric Cards) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#151C1E] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-1">
              <div className="flex items-center justify-between text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                <span>{t.stats.budgetTitle}</span>
                <Wallet className="w-4 h-4 text-[#0E4D52] dark:text-[#5DC2C9]" />
              </div>
              <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                {formatOmr(plannedBudgetOmr)} <span className="text-xs font-medium">{currency}</span>
              </div>
              <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                {activePlan
                  ? `${t.stats.budgetPlanSub} · ${activeDurationDays} ${t.daysLabel}`
                  : t.stats.budgetTargetSub}
              </div>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#151C1E] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-1">
              <div className="flex items-center justify-between text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                <span>{t.stats.scansTitle}</span>
                <ScanLine className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
              </div>
              <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                {scanCount}
              </div>
              <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                {t.stats.scansSub}
              </div>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#151C1E] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-1">
              <div className="flex items-center justify-between text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                <span>{t.stats.craftsTitle}</span>
                <Store className="w-4 h-4 text-[#0E4D52] dark:text-[#5DC2C9]" />
              </div>
              <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                {smeReservedCount}{' '}
                <span className="text-xs font-normal text-[#5C554C] dark:text-[#BDB4A6]">
                  · {wishlistIds.length} ♥
                </span>
              </div>
              <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                {t.stats.craftsSub}
              </div>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#151C1E] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-1">
              <div className="flex items-center justify-between text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                <span>{t.stats.offlineTitle}</span>
                <WifiOff className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
              </div>
              <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                {offlinePacksCount}
              </div>
              <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                {t.stats.offlineSub}
              </div>
            </div>
          </div>

          {section === 'overview' ? (
            /* 2. Saved Trip Plan & SME Cart */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Active Sadeeq Itinerary */}
              <div className="lg:col-span-6 bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 pb-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    <Compass className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
                    <span>{t.savedPlanTitle}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTab('planner');
                      onClose();
                    }}
                    className="text-xs font-medium text-[#0E4D52] dark:text-[#5DC2C9] hover:underline cursor-pointer"
                  >
                    {t.openPlannerBtn}
                  </button>
                </div>

                {activePlan ? (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="text-xs font-mono tabular-nums text-[#8B4E20] dark:text-[#E4B887]">
                        {activeDurationDays} {t.daysLabel} · {formatOmr(plannedBudgetOmr)} {currency}
                      </div>
                      <h3 className="font-display-serif text-xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {isAr ? activePlan.titleAr : activePlan.titleEn}
                      </h3>
                      <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
                        {isAr ? activePlan.summaryAr : activePlan.summaryEn}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {t.selectedSpotsLabel}
                      </div>
                      <ul className="space-y-1.5 text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                        {activePlan.recommendedGems.map((gem) => (
                          <li key={gem.id} className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[#1D1B18] dark:text-[#F4EFE6]">
                              <MapPin className="w-3.5 h-3.5 text-[#0E4D52] dark:text-[#5DC2C9] shrink-0" />
                              <span>{isAr ? gem.nameAr : gem.nameEn}</span>
                            </span>
                            <span className="text-[11px] shrink-0">
                              {isAr ? gem.governorateAr : gem.governorateEn}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1D1B18]/8 dark:border-[#F4EFE6]/10">
                      <a
                        href={whatsAppExportHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-700/35 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 dark:border-emerald-600/45 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 dark:text-emerald-200 text-xs font-semibold whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                        <span>{t.exportWhatsappBtn}</span>
                      </a>

                      <button
                        type="button"
                        onClick={handleDownloadOfflinePack}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                      >
                        {offlineToast ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {offlineToast ? t.offlineSavedToast : t.downloadOfflineBtn}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="py-8 px-4 text-center space-y-3">
                    <Compass className="w-8 h-8 mx-auto text-[#0E4D52]/60 dark:text-[#5DC2C9]/60" />
                    <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                      {t.savedPlanEmptyTitle}
                    </div>
                    <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed max-w-sm mx-auto">
                      {t.savedPlanEmptyDesc}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateTab('planner');
                          onClose();
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium cursor-pointer"
                      >
                        {t.openPlannerBtn}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadOfflinePack}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 text-xs font-medium text-[#1D1B18] dark:text-[#F4EFE6] hover:bg-[#F6F2EA] dark:hover:bg-[#1B2326] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#B56E37] dark:text-[#E4B887]" />
                        <span>{t.downloadOfflineBtn}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Reserved Jebel SMEs & Bookings Cart */}
              <div className="lg:col-span-6 bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 pb-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    <ShoppingBag className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
                    <span>{t.smeCartTitle}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTab('marketplace');
                      onClose();
                    }}
                    className="text-xs font-medium text-[#0E4D52] dark:text-[#5DC2C9] hover:underline cursor-pointer"
                  >
                    {t.exploreSmeBtn}
                  </button>
                </div>

                {confirmed ? (
                  <div className="p-5 rounded-xl bg-[#0E4D52]/6 dark:bg-[#146B72]/20 border border-[#0E4D52]/25 dark:border-[#5DC2C9]/30 text-center space-y-2.5">
                    <CheckCircle2 className="w-9 h-9 mx-auto text-[#0E4D52] dark:text-[#5DC2C9]" />
                    <h3 className="font-display-serif text-xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                      {drawerT.confirmedTitle}
                    </h3>
                    <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
                      {drawerT.confirmedBody}
                    </p>
                    <button
                      type="button"
                      onClick={() => setConfirmed(false)}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium cursor-pointer"
                    >
                      {t.closeBtn}
                    </button>
                  </div>
                ) : items.length === 0 ? (
                  <div className="py-8 px-4 text-center space-y-3">
                    <ShoppingBag
                      className="w-8 h-8 mx-auto text-[#5C554C]/60 dark:text-[#BDB4A6]/60"
                      strokeWidth={1.5}
                    />
                    <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed max-w-sm mx-auto">
                      {t.smeCartEmpty}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab('marketplace');
                        onClose();
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium cursor-pointer"
                    >
                      {t.exploreSmeBtn}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-2.5 max-h-64 overflow-y-auto pe-1">
                      {smeItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 flex items-center gap-3"
                        >
                          {item.imageUrl && (
                            <ImageWithFallback
                              src={item.imageUrl}
                              alt={isAr ? item.titleAr : item.titleEn}
                              className="w-12 h-12 rounded-lg object-cover shrink-0"
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6] truncate">
                              {isAr ? item.titleAr : item.titleEn}
                            </div>
                            <div className="font-mono tabular-nums text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                              {formatOmr(item.priceOmr * item.quantity)} {currency}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, -1)}
                              aria-label="Decrease quantity"
                              className="w-8 h-8 rounded-lg border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 flex items-center justify-center text-[#1D1B18] dark:text-[#F4EFE6] hover:bg-white dark:hover:bg-[#222C30] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center font-mono tabular-nums text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item.id, 1)}
                              aria-label="Increase quantity"
                              className="w-8 h-8 rounded-lg border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 flex items-center justify-center text-[#1D1B18] dark:text-[#F4EFE6] hover:bg-white dark:hover:bg-[#222C30] cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}

                      {bookingItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6] truncate">
                              {isAr ? item.titleAr : item.titleEn}
                            </div>
                            <div className="font-mono tabular-nums text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                              {formatOmr(item.priceOmr)} {currency}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={drawerT.remove}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#5C554C] dark:text-[#BDB4A6] hover:text-red-700 hover:bg-red-50 dark:hover:text-red-300 dark:hover:bg-red-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-3">
                      <p className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                        {drawerT.deliveryNote}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-medium text-[#1D1B18] dark:text-[#F4EFE6]">
                          {drawerT.subtotal}
                        </span>
                        <span className="font-mono tabular-nums text-lg font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                          {formatOmr(totalCartOmr)} {currency}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmed(true)}
                          className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs sm:text-sm font-medium cursor-pointer"
                        >
                          {drawerT.confirmPlanBtn}
                        </button>
                        <button
                          type="button"
                          onClick={onClearAll}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 text-xs font-medium text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6] cursor-pointer"
                        >
                          {drawerT.clearAll}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* 3. Organized Feedback & Trip Reviews Section (Two Clean Tabs + Live Community Log) */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Two Clean Feedback Tabs */}
              <div className="lg:col-span-6 bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    <MessageSquareHeart className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
                    <span>{t.feedbackTitle}</span>
                  </div>
                  <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                    {t.feedbackSubtitle}
                  </p>
                </div>

                {/* Two Clean Sub-Tabs */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFE9DF]/70 dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12">
                  <button
                    type="button"
                    onClick={() => setFeedbackTab('spot')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      feedbackTab === 'spot'
                        ? 'bg-white text-[#0E4D52] dark:bg-[#146B72] dark:text-white shadow-xs font-semibold'
                        : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                    }`}
                  >
                    {t.tabs.tripSpot}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeedbackTab('app')}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      feedbackTab === 'app'
                        ? 'bg-white text-[#0E4D52] dark:bg-[#146B72] dark:text-white shadow-xs font-semibold'
                        : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                    }`}
                  >
                    {t.tabs.appFeedback}
                  </button>
                </div>

                {feedbackTab === 'spot' ? (
                  <form onSubmit={handleSubmitSpotReview} className="space-y-3.5">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {t.spotReview.spotLabel}
                      </span>
                      <select
                        value={selectedSpotId}
                        onChange={(e) => setSelectedSpotId(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#1D1B18]/15 bg-[#FBF9F5] text-xs sm:text-sm font-medium text-[#1D1B18] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6]"
                      >
                        {spotChoices.map((s) => (
                          <option key={s.id} value={s.id}>
                            {isAr ? s.nameAr : s.nameEn}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {t.spotReview.ratingLabel}
                      </div>
                      <div
                        className="flex items-center gap-1"
                        onMouseLeave={() => setSpotHover(0)}
                      >
                        {[1, 2, 3, 4, 5].map((star) => {
                          const active = star <= (spotHover || spotRating);
                          return (
                            <button
                              key={star}
                              type="button"
                              onMouseEnter={() => setSpotHover(star)}
                              onClick={() => {
                                setSpotRating(star);
                                setSpotError(null);
                              }}
                              aria-label={`${star} / 5`}
                              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl hover:bg-[#F6F2EA] dark:hover:bg-[#1B2326] cursor-pointer"
                            >
                              <Star
                                className={`w-6 h-6 transition-colors ${
                                  active
                                    ? 'text-[#B56E37] fill-[#B56E37] dark:text-[#E4B887] dark:fill-[#E4B887]'
                                    : 'text-[#1D1B18]/25 dark:text-[#F4EFE6]/25'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {t.spotReview.safetyCrowdLabel}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {t.spotReview.safetyCrowdTags.map((tag) => {
                          const selected = spotSafetyTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleSpotSafetyTag(tag)}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#0E4D52] border-[#0E4D52] dark:bg-[#146B72] dark:border-[#146B72] text-white font-semibold'
                                  : 'bg-[#FBF9F5] border-[#1D1B18]/12 text-[#5C554C] hover:text-[#1D1B18] dark:bg-[#1B2326] dark:border-[#F4EFE6]/12 dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                              }`}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="dash-spot-comment"
                        className="block text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
                      >
                        {t.spotReview.commentLabel}
                      </label>
                      <textarea
                        id="dash-spot-comment"
                        rows={2}
                        value={spotComment}
                        onChange={(e) => setSpotComment(e.target.value)}
                        placeholder={t.spotReview.commentPlaceholder}
                        className="w-full px-3 py-2 rounded-xl border border-[#1D1B18]/15 bg-[#FBF9F5] text-xs sm:text-sm text-[#1D1B18] placeholder:text-[#5C554C]/70 focus:outline-none focus:ring-2 focus:ring-[#0E4D52] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6] dark:placeholder:text-[#BDB4A6]/60 dark:focus:ring-[#5DC2C9]"
                      />
                    </div>

                    {spotError && (
                      <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                        {spotError}
                      </p>
                    )}
                    {spotSavedFlash && (
                      <p className="text-xs font-medium text-[#0E4D52] dark:text-[#5DC2C9] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t.spotReview.savedSuccess}</span>
                      </p>
                    )}

                    <button
                      type="submit"
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs sm:text-sm font-medium cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 rtl:rotate-180" />
                      <span>{t.spotReview.submitBtn}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSubmitAppFeedback} className="space-y-3.5">
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {appFbT.ratingQuestion}
                      </div>
                      <div
                        className="flex items-center gap-1"
                        onMouseLeave={() => setAppHover(0)}
                      >
                        {[1, 2, 3, 4, 5].map((star) => {
                          const active = star <= (appHover || appRating);
                          return (
                            <button
                              key={star}
                              type="button"
                              onMouseEnter={() => setAppHover(star)}
                              onClick={() => {
                                setAppRating(star);
                                setAppError(null);
                              }}
                              aria-label={`${star} / 5`}
                              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl hover:bg-[#F6F2EA] dark:hover:bg-[#1B2326] cursor-pointer"
                            >
                              <Star
                                className={`w-6 h-6 transition-colors ${
                                  active
                                    ? 'text-[#B56E37] fill-[#B56E37] dark:text-[#E4B887] dark:fill-[#E4B887]'
                                    : 'text-[#1D1B18]/25 dark:text-[#F4EFE6]/25'
                                }`}
                              />
                            </button>
                          );
                        })}
                        {(appHover || appRating) > 0 && (
                          <span className="text-xs font-semibold text-[#8B4E20] dark:text-[#E4B887] ms-2">
                            {appFbT.ratingLevels[(appHover || appRating) - 1]}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {appFbT.categoryLabel}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {FEEDBACK_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setAppCategory(cat)}
                            className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-medium truncate cursor-pointer ${
                              appCategory === cat
                                ? 'bg-[#0E4D52] border-[#0E4D52] dark:bg-[#146B72] dark:border-[#146B72] text-white font-semibold'
                                : 'bg-[#FBF9F5] border-[#1D1B18]/12 text-[#1D1B18] hover:bg-[#EFE9DF] dark:bg-[#1B2326] dark:border-[#F4EFE6]/12 dark:text-[#F4EFE6]'
                            }`}
                          >
                            {appFbT.categories[cat]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {appFbT.tagsLabel}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {appFbT.tags.map((tag) => {
                          const selected = appTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleAppTag(tag)}
                              className={`min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                                selected
                                  ? 'bg-[#B56E37]/15 border-[#B56E37]/45 text-[#8B4E20] dark:bg-[#B56E37]/25 dark:border-[#E4B887]/45 dark:text-[#E4B887] font-semibold'
                                  : 'bg-[#F6F2EA] border-[#1D1B18]/10 text-[#5C554C] dark:bg-[#1B2326] dark:border-[#F4EFE6]/10 dark:text-[#BDB4A6]'
                              }`}
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>{tag}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="dash-app-comment"
                        className="block text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
                      >
                        {appFbT.commentLabel}
                      </label>
                      <textarea
                        id="dash-app-comment"
                        rows={2}
                        value={appComment}
                        onChange={(e) => setAppComment(e.target.value)}
                        placeholder={appFbT.commentPlaceholder}
                        className="w-full px-3 py-2 rounded-xl border border-[#1D1B18]/15 bg-[#FBF9F5] text-xs sm:text-sm text-[#1D1B18] placeholder:text-[#5C554C]/70 focus:outline-none focus:ring-2 focus:ring-[#0E4D52] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6] dark:placeholder:text-[#BDB4A6]/60 dark:focus:ring-[#5DC2C9]"
                      />
                    </div>

                    {appError && (
                      <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                        {appError}
                      </p>
                    )}
                    {appSavedFlash && (
                      <p className="text-xs font-medium text-[#0E4D52] dark:text-[#5DC2C9] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{appFbT.thankYouTitle}</span>
                      </p>
                    )}

                    <button
                      type="submit"
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs sm:text-sm font-medium cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 rtl:rotate-180" />
                      <span>{appFbT.submitBtn}</span>
                    </button>
                  </form>
                )}
              </div>

              {/* Right: Live Community & Review Log */}
              <div className="lg:col-span-6 bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 pb-3">
                  <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                    {t.communityLog.title} ({unifiedCommunityLog.length})
                  </div>

                  <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F6F2EA] dark:bg-[#1B2326]">
                    {(['all', 'spot', 'app'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setLogFilter(f)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer ${
                          logFilter === f
                            ? 'bg-white text-[#0E4D52] dark:bg-[#146B72] dark:text-white font-semibold'
                            : 'text-[#5C554C] dark:text-[#BDB4A6]'
                        }`}
                      >
                        {f === 'all'
                          ? t.communityLog.filterAll
                          : f === 'spot'
                            ? t.communityLog.filterSpots
                            : t.communityLog.filterApp}
                      </button>
                    ))}
                  </div>
                </div>

                {unifiedCommunityLog.length === 0 ? (
                  <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] py-8 text-center">
                    {t.communityLog.empty}
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[400px] overflow-y-auto pe-1">
                    {unifiedCommunityLog.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-3.5 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6] truncate">
                              {entry.title}
                            </div>
                            <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                              <span>
                                {entry.isUser ? t.communityLog.youBadge : entry.author}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span>
                                {entry.kind === 'spot'
                                  ? t.communityLog.spotBadge
                                  : entry.kind === 'trip'
                                    ? t.communityLog.tripBadge
                                    : t.communityLog.appBadge}
                              </span>
                              {entry.createdAt && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span>{formatShortDate(entry.createdAt, lang)}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div
                            className="font-mono tabular-nums text-xs text-[#B56E37] dark:text-[#E4B887] shrink-0"
                            aria-label={`${entry.rating} / 5`}
                          >
                            {'★'.repeat(entry.rating)}
                            {'☆'.repeat(5 - entry.rating)}
                          </div>
                        </div>

                        {entry.tags.length > 0 && (
                          <div className="text-[11px] font-medium text-[#0E4D52] dark:text-[#5DC2C9]">
                            {entry.tags.join(' · ')}
                          </div>
                        )}

                        {entry.comment && (
                          <p className="text-xs text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-relaxed">
                            {entry.comment}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
