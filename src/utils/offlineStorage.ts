import type {
  AppFeedbackEntry,
  HeritageGeofence,
  MembershipTier,
  SadeeqChatMessage,
  SadeeqPlannerResponse,
  ScanAnalysisResult,
  SmePartnerApplication,
  SmeProduct,
  TravelerRole,
  TripPlanItem,
  TripRating,
  SpotReviewEntry,
  WeatherZone,
} from '../types';
import { HERITAGE_GEOFENCES, SME_PRODUCTS } from '../data/omanData';
import { PACDA_EMERGENCY_BY_REGION } from '../data/omanLocations';
import {
  FAIR_BAQALA_PRICES,
  QUICK_ARABIC_PHRASES,
  type FairBaqalaPriceItem,
  type OfflineArabicPhrase,
} from '../data/offlineCheatSheet';

export const STORAGE_KEYS = {
  sadeeqState: 'safar_oman_sadeeq_cache_v1',
  sadeeqHistory: 'safar_oman_sadeeq_history_v1',
  tripItems: 'safar_oman_trip_items_v1',
  smeWishlist: 'safar_oman_sme_wishlist_v1',
  smeCatalog: 'safar_oman_sme_catalog_v1',
  etiquetteRules: 'safar_oman_etiquette_cache_v1',
  cheatSheet: 'safar_oman_phrase_baqala_cheatsheet_v1',
  weatherCache: 'safar_oman_weather_cache_v1',
  lastScan: 'safar_oman_last_scan_v1',
  simulatedOffline: 'safar_oman_sim_offline_v1',
  theme: 'safar_oman_theme_v1',
  tripRatings: 'safar_oman_trip_ratings_v1',
  appFeedback: 'safar_oman_app_feedback_v1',
  scanCount: 'safar_oman_scan_count_v1',
  spotReviews: 'safar_oman_spot_reviews_v1',
  smePartnerApps: 'safar_oman_sme_partner_apps_v1',
  membershipTier: 'safar_oman_membership_tier_v1',
} as const;

export const SAFAR_STATE_EVENT = 'safar-oman-state-updated';

export function notifySafarStateChange(): void {
  try {
    window.dispatchEvent(new CustomEvent(SAFAR_STATE_EVENT));
  } catch {
    // Ignore in SSR/non-browser environments
  }
}

export interface CachedSadeeqState {
  plan: SadeeqPlannerResponse | null;
  messages: SadeeqChatMessage[];
  travelerRole?: TravelerRole;
  budgetInput: string;
  durationUnit: 'days' | 'months';
  durationInput: string;
  startingCity: 'muscat' | 'nizwa' | 'sur' | 'salalah' | 'sohar';
  vehiclePlan: 'personal_4x4' | 'personal_2wd' | 'rental_4x4' | 'rental_2wd';
  rentalCostInput: string;
  selectedMoodId: string;
  selectedGuideId: string | null;
  excludedGemIds: string[];
  savedAt: string;
}

export interface SavedSadeeqPlanEntry {
  id: string;
  savedAt: string;
  budgetOmr: number;
  totalDays: number;
  startingCity: 'muscat' | 'nizwa' | 'sur' | 'salalah' | 'sohar';
  vehiclePlan: 'personal_4x4' | 'personal_2wd' | 'rental_4x4' | 'rental_2wd';
  plan: SadeeqPlannerResponse;
}

export interface CachedCheatSheet {
  phrases: OfflineArabicPhrase[];
  prices: FairBaqalaPriceItem[];
  updatedAt: string;
}

export interface CachedEtiquettePayload {
  geofences: HeritageGeofence[];
  pacdaByRegion: typeof PACDA_EMERGENCY_BY_REGION;
  updatedAt: string;
}

export interface CachedScanPayload {
  result: ScanAnalysisResult;
  previewUrl: string | null;
  savedAt: string;
}

export function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeWriteJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Ensures Cultural Etiquette Rules, PACDA Emergency Numbers, Jebel SME Catalog,
 * and the Quick Arabic Phrase & Fair Baqala Price Cheat Sheet are always
 * automatically cached in localStorage on boot for zero-signal readiness.
 */
export function initializeOfflineKnowledgeCache(): void {
  const existingEtiquette = safeReadJson<CachedEtiquettePayload | null>(
    STORAGE_KEYS.etiquetteRules,
    null
  );
  if (!existingEtiquette || existingEtiquette.geofences.length !== HERITAGE_GEOFENCES.length) {
    safeWriteJson(STORAGE_KEYS.etiquetteRules, {
      geofences: HERITAGE_GEOFENCES,
      pacdaByRegion: PACDA_EMERGENCY_BY_REGION,
      updatedAt: new Date().toISOString(),
    });
  }

  const existingCheatSheet = safeReadJson<CachedCheatSheet | null>(STORAGE_KEYS.cheatSheet, null);
  if (
    !existingCheatSheet ||
    existingCheatSheet.phrases.length !== QUICK_ARABIC_PHRASES.length ||
    existingCheatSheet.prices.length !== FAIR_BAQALA_PRICES.length
  ) {
    safeWriteJson(STORAGE_KEYS.cheatSheet, {
      phrases: QUICK_ARABIC_PHRASES,
      prices: FAIR_BAQALA_PRICES,
      updatedAt: new Date().toISOString(),
    });
  }

  const existingCatalog = safeReadJson<SmeProduct[] | null>(STORAGE_KEYS.smeCatalog, null);
  const catalogIsCurrent =
    Array.isArray(existingCatalog) &&
    existingCatalog.length === SME_PRODUCTS.length &&
    existingCatalog[0]?.priceOmr === SME_PRODUCTS[0].priceOmr &&
    existingCatalog.every(
      (p) =>
        Boolean(p.whatsappPhone) &&
        Boolean(p.riyadaVerified) &&
        Array.isArray(p.pickupDeliveryOptionsEn) &&
        p.pickupDeliveryOptionsEn.length > 0
    );
  if (!catalogIsCurrent) {
    safeWriteJson(STORAGE_KEYS.smeCatalog, SME_PRODUCTS);
  }
}

export function readCachedEtiquetteRules(): HeritageGeofence[] {
  const cached = safeReadJson<CachedEtiquettePayload | null>(STORAGE_KEYS.etiquetteRules, null);
  if (cached && Array.isArray(cached.geofences) && cached.geofences.length > 0) {
    return cached.geofences;
  }
  return HERITAGE_GEOFENCES;
}

export function readCachedCheatSheet(): CachedCheatSheet {
  const cached = safeReadJson<CachedCheatSheet | null>(STORAGE_KEYS.cheatSheet, null);
  if (cached && Array.isArray(cached.phrases) && Array.isArray(cached.prices)) {
    return cached;
  }
  return {
    phrases: QUICK_ARABIC_PHRASES,
    prices: FAIR_BAQALA_PRICES,
    updatedAt: new Date().toISOString(),
  };
}

export function readCachedSmeCatalog(): SmeProduct[] {
  const cached = safeReadJson<SmeProduct[] | null>(STORAGE_KEYS.smeCatalog, null);
  if (
    cached &&
    Array.isArray(cached) &&
    cached.length === SME_PRODUCTS.length &&
    cached[0]?.priceOmr === SME_PRODUCTS[0].priceOmr &&
    cached.every(
      (p) =>
        Boolean(p.riyadaVerified) &&
        Array.isArray(p.pickupDeliveryOptionsEn) &&
        p.pickupDeliveryOptionsEn.length > 0
    )
  ) {
    return cached;
  }
  safeWriteJson(STORAGE_KEYS.smeCatalog, SME_PRODUCTS);
  return SME_PRODUCTS;
}

export function readCachedTripItems(): TripPlanItem[] {
  return safeReadJson<TripPlanItem[]>(STORAGE_KEYS.tripItems, []);
}

export function saveTripItemsCache(items: TripPlanItem[]): void {
  safeWriteJson(STORAGE_KEYS.tripItems, items);
}

export function readCachedWishlist(): string[] {
  return safeReadJson<string[]>(STORAGE_KEYS.smeWishlist, []);
}

export function saveWishlistCache(ids: string[]): void {
  safeWriteJson(STORAGE_KEYS.smeWishlist, ids);
}

export function readCachedWeather(): Record<string, WeatherZone> {
  return safeReadJson<Record<string, WeatherZone>>(STORAGE_KEYS.weatherCache, {});
}

export function saveWeatherCache(byId: Record<string, WeatherZone>): void {
  safeWriteJson(STORAGE_KEYS.weatherCache, byId);
}

export function readCachedSadeeqState(): CachedSadeeqState | null {
  return safeReadJson<CachedSadeeqState | null>(STORAGE_KEYS.sadeeqState, null);
}

export function saveSadeeqState(state: CachedSadeeqState): void {
  safeWriteJson(STORAGE_KEYS.sadeeqState, state);
}

export function readSadeeqHistory(): SavedSadeeqPlanEntry[] {
  return safeReadJson<SavedSadeeqPlanEntry[]>(STORAGE_KEYS.sadeeqHistory, []);
}

export function appendSadeeqHistory(entry: SavedSadeeqPlanEntry): SavedSadeeqPlanEntry[] {
  const prev = readSadeeqHistory();
  const deduped = [entry, ...prev.filter((item) => item.plan.titleEn !== entry.plan.titleEn)].slice(
    0,
    5
  );
  safeWriteJson(STORAGE_KEYS.sadeeqHistory, deduped);
  return deduped;
}

export function readCachedLastScan(): CachedScanPayload | null {
  return safeReadJson<CachedScanPayload | null>(STORAGE_KEYS.lastScan, null);
}

export function saveLastScanCache(payload: CachedScanPayload): void {
  // Attempt to store with previewUrl; if base64 exceeds localStorage quota, store analysis result alone
  const savedFull = safeWriteJson(STORAGE_KEYS.lastScan, payload);
  if (!savedFull) {
    safeWriteJson(STORAGE_KEYS.lastScan, {
      ...payload,
      previewUrl: payload.previewUrl?.startsWith('/') ? payload.previewUrl : null,
    });
  }
}

export function readTripRatings(): TripRating[] {
  return safeReadJson<TripRating[]>(STORAGE_KEYS.tripRatings, []);
}

export function saveTripRating(entry: TripRating): TripRating[] {
  const prev = readTripRatings();
  const next = [entry, ...prev.filter((item) => item.planTitle !== entry.planTitle)].slice(0, 10);
  safeWriteJson(STORAGE_KEYS.tripRatings, next);
  return next;
}

export function readAppFeedback(): AppFeedbackEntry[] {
  return safeReadJson<AppFeedbackEntry[]>(STORAGE_KEYS.appFeedback, []);
}

export function appendAppFeedback(entry: AppFeedbackEntry): AppFeedbackEntry[] {
  const prev = readAppFeedback();
  const next = [entry, ...prev].slice(0, 15);
  safeWriteJson(STORAGE_KEYS.appFeedback, next);
  notifySafarStateChange();
  return next;
}

export function readScanCount(): number {
  const stored = safeReadJson<number | null>(STORAGE_KEYS.scanCount, null);
  if (typeof stored === 'number' && Number.isFinite(stored) && stored >= 0) {
    return stored;
  }
  const hasCachedScan = Boolean(readCachedLastScan()?.result);
  return hasCachedScan ? 1 : 0;
}

export function incrementScanCount(): number {
  const next = readScanCount() + 1;
  safeWriteJson(STORAGE_KEYS.scanCount, next);
  notifySafarStateChange();
  return next;
}

export function readDownloadedMapIds(): string[] {
  return safeReadJson<string[]>('safar-oman-offline-maps', []);
}

const DEFAULT_COMMUNITY_SPOT_REVIEWS: SpotReviewEntry[] = [
  {
    id: 'comm-wadi-shab',
    spotId: 'wadi-shab',
    spotNameEn: 'Wadi Shab',
    spotNameAr: 'وادي شاب',
    rating: 5,
    safetyCrowdTags: ['Quiet before 08:30 AM', 'Wadi Dry & Safe'],
    comment: 'Arrived at 07:45 AM on Tuesday — first boat across and crystal-clear swimming pools before tour buses arrived.',
    authorName: 'Salim Al-Harthy',
    isUserSubmitted: false,
    createdAt: '2026-11-24T09:15:00.000Z',
  },
  {
    id: 'comm-jebel-akhdar',
    spotId: 'jebel-akhdar',
    spotNameEn: 'Jebel Akhdar (Saiq Plateau)',
    spotNameAr: 'الجبل الأخضر',
    rating: 5,
    safetyCrowdTags: ['4x4 Required', 'Cool Mountain Air'],
    comment: 'Police checkpoint checked 4L gear cleanly. Rose terraces around Al Aqur were serene in late afternoon.',
    authorName: 'Maya Lindqvist',
    isUserSubmitted: false,
    createdAt: '2026-11-22T16:40:00.000Z',
  },
  {
    id: 'comm-wahiba-sands',
    spotId: 'wahiba-sands',
    spotNameEn: 'Wahiba Sands (Bidiyah)',
    spotNameAr: 'رمال وهيبة (بدية)',
    rating: 4,
    safetyCrowdTags: ['Moderate Visitors', '4x4 Required'],
    comment: 'Deflating to 18 PSI at Bidiyah station made sunset dunes effortless. Friday evening camps had lively music.',
    authorName: 'Tariq Al-Balushi',
    isUserSubmitted: false,
    createdAt: '2026-11-20T18:10:00.000Z',
  },
];

export function readSpotReviews(): SpotReviewEntry[] {
  const stored = safeReadJson<SpotReviewEntry[] | null>(STORAGE_KEYS.spotReviews, null);
  if (stored && Array.isArray(stored) && stored.length > 0) {
    return stored;
  }
  return DEFAULT_COMMUNITY_SPOT_REVIEWS;
}

export function appendSpotReview(entry: SpotReviewEntry): SpotReviewEntry[] {
  const prev = readSpotReviews();
  const next = [entry, ...prev].slice(0, 25);
  safeWriteJson(STORAGE_KEYS.spotReviews, next);
  notifySafarStateChange();
  return next;
}

export function readSmePartnerApplications(): SmePartnerApplication[] {
  return safeReadJson<SmePartnerApplication[]>(STORAGE_KEYS.smePartnerApps, []);
}

export function appendSmePartnerApplication(
  entry: SmePartnerApplication
): SmePartnerApplication[] {
  const prev = readSmePartnerApplications();
  const next = [entry, ...prev].slice(0, 20);
  safeWriteJson(STORAGE_KEYS.smePartnerApps, next);
  notifySafarStateChange();
  return next;
}

export function readMembershipTier(): MembershipTier {
  const stored = safeReadJson<MembershipTier | null>(STORAGE_KEYS.membershipTier, null);
  if (stored === 'explorer' || stored === 'plus' || stored === 'family') {
    return stored;
  }
  return 'explorer';
}

export function saveMembershipTier(tier: MembershipTier): void {
  safeWriteJson(STORAGE_KEYS.membershipTier, tier);
  notifySafarStateChange();
}

export function getSmeDiscountRate(tier: MembershipTier): number {
  return tier === 'plus' || tier === 'family' ? 0.15 : 0;
}
