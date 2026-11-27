export type Language = 'en' | 'ar';

export type ThemeMode = 'light' | 'dark';

export type TravelerRole = 'tourist' | 'resident';

export type MembershipTier = 'explorer' | 'plus' | 'family';

export type TabId = 'scanner' | 'planner' | 'radar' | 'marketplace';

export type TravelStyle = 'solo' | 'family' | 'adventure';

export interface SmeProduct {
  id: string;
  nameEn: string;
  nameAr: string;
  artisanEn: string;
  artisanAr: string;
  villageEn: string;
  villageAr: string;
  category: 'botanicals' | 'pottery' | 'culinary';
  categoryLabelEn: string;
  categoryLabelAr: string;
  priceOmr: number;
  unitEn: string;
  unitAr: string;
  imageUrl: string;
  shortDescEn: string;
  shortDescAr: string;
  storyEn: string;
  storyAr: string;
  harvestMethodEn: string;
  harvestMethodAr: string;
  pickupDeliveryOptionsEn: string[];
  pickupDeliveryOptionsAr: string[];
  riyadaVerified: boolean;
  whatsappPhone: string;
  inStock: boolean;
}

export type SmePartnerCraftCategory =
  | 'botanicals'
  | 'pottery'
  | 'culinary'
  | 'textiles'
  | 'frankincense';

export type RiyadaCardStatus = 'active_riyada' | 'in_progress' | 'craft_permit';

export interface SmePartnerApplication {
  id: string;
  businessName: string;
  villageWilayat: string;
  craftCategory: SmePartnerCraftCategory;
  riyadaStatus: RiyadaCardStatus;
  whatsappNumber: string;
  notes: string;
  submittedAt: string;
  synced: boolean;
}

export interface TripPlanItem {
  id: string;
  type: 'sme' | 'booking';
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  priceOmr: number;
  originalPriceOmr?: number;
  quantity: number;
  imageUrl?: string;
}

export interface ScanAnalysisResult {
  productNameEn: string;
  productNameAr: string;
  categoryEn: string;
  categoryAr: string;
  detectedTextOriginal: string;
  translatedTextEn: string;
  translatedTextAr: string;
  ingredientsOrMaterialsEn: string[];
  ingredientsOrMaterialsAr: string[];
  culturalSignificanceEn: string;
  culturalSignificanceAr: string;
  estimatedFairPriceOmrMin: number;
  estimatedFairPriceOmrMax: number;
  priceContextEn: string;
  priceContextAr: string;
  recommendedSmeId: string;
  recommendedSmeReasonEn: string;
  recommendedSmeReasonAr: string;
}

export interface ItineraryActivity {
  timeWindow: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  heatSafetyNoteEn: string;
  heatSafetyNoteAr: string;
  estimatedCostOmr: number;
  isMiddayShaded: boolean;
}

export interface ItineraryDay {
  dayNumber: number;
  regionEn: string;
  regionAr: string;
  themeEn: string;
  themeAr: string;
  peacefulDaysEn: string;
  peacefulDaysAr: string;
  crowdedDaysEn: string;
  crowdedDaysAr: string;
  activities: ItineraryActivity[];
  estimatedDayCostOmr: number;
}

export interface GuideComparison {
  id: string;
  tierNameEn: string;
  tierNameAr: string;
  dailyRateOmr: number;
  includesEn: string;
  includesAr: string;
  recommended: boolean;
}

export interface BudgetAllocation {
  accommodationOmr: number;
  fourByFourOmr: number;
  campingGearOmr: number;
  tourGuideOmr: number;
  baqalaFoodOmr: number;
  activitiesAndEntryOmr: number;
}

export interface SadeeqGemRecommendation {
  id: string;
  nameEn: string;
  nameAr: string;
  governorateEn: string;
  governorateAr: string;
  fourByFourRequired: boolean;
  accessNoteEn: string;
  accessNoteAr: string;
  whyItFitsMoodEn: string;
  whyItFitsMoodAr: string;
  insiderTipEn: string;
  insiderTipAr: string;
  crowdForecast: {
    bestPeacefulDaysEn: string;
    bestPeacefulDaysAr: string;
    peakCrowdedDaysEn: string;
    peakCrowdedDaysAr: string;
    bestTimeWindow: string;
    vibeLabelEn: string;
    vibeLabelAr: string;
  };
  estimatedCostsOmr: {
    fuelAndFourByFourOmr: number;
    guideCostOmr: number;
    entryOrLocalFeeOmr: number;
  };
}

export interface SadeeqPlannerResponse {
  sadeeqReplyEn: string;
  sadeeqReplyAr: string;
  titleEn: string;
  titleAr: string;
  summaryEn: string;
  summaryAr: string;
  recommendedGems: SadeeqGemRecommendation[];
  budgetAllocation: BudgetAllocation;
  guideComparisons: GuideComparison[];
  days: ItineraryDay[];
}

export interface SadeeqChatMessage {
  id: string;
  role: 'user' | 'assistant';
  textEn: string;
  textAr: string;
}

export interface TripRating {
  planTitle: string;
  rating: number;
  comment: string;
  travelerRole: TravelerRole;
  submittedAt: string;
}

export type AppFeedbackCategory =
  | 'scanner'
  | 'planner'
  | 'radar'
  | 'marketplace'
  | 'performance'
  | 'suggestion';

export interface AppFeedbackEntry {
  id: string;
  rating: number;
  category: AppFeedbackCategory;
  tags: string[];
  comment: string;
  createdAt: string;
  synced: boolean;
}

export interface SpotReviewEntry {
  id: string;
  spotId: string;
  spotNameEn: string;
  spotNameAr: string;
  rating: number;
  safetyCrowdTags: string[];
  comment: string;
  authorName: string;
  isUserSubmitted: boolean;
  createdAt: string;
}

export type OmanRegionId =
  | 'muscat'
  | 'batinah'
  | 'dakhiliyah'
  | 'sharqiyah'
  | 'dhofar'
  | 'dhahirah-buraimi'
  | 'musandam-wusta';

export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface OmanRegionDef {
  id: OmanRegionId;
  nameEn: string;
  nameAr: string;
  taglineEn: string;
  taglineAr: string;
}

export interface OmanCityDef {
  id: string;
  regionId: OmanRegionId;
  nameEn: string;
  nameAr: string;
  latitude: number;
  longitude: number;
  elevationM: number;
}

export interface WeatherZone {
  id: string;
  regionId: OmanRegionId;
  nameEn: string;
  nameAr: string;
  regionEn: string;
  regionAr: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPct: number;
  windSpeedKmh: number;
  precipitationMm: number;
  precipitationProbMax: number;
  weatherCode: number;
  conditionEn: string;
  conditionAr: string;
  floodRisk: 'low' | 'moderate' | 'high';
  heatRisk: 'comfortable' | 'caution' | 'extreme';
  safetyAdviceEn: string;
  safetyAdviceAr: string;
  updatedAt: string;
}

export interface HeritageGeofence {
  id: string;
  regionId: OmanRegionId;
  nameEn: string;
  nameAr: string;
  governorateEn: string;
  governorateAr: string;
  lat: number;
  lng: number;
  radiusKm: number;
  dressCodeEn: string;
  dressCodeAr: string;
  etiquetteRulesEn: string[];
  etiquetteRulesAr: string[];
  visitingHoursEn: string;
  visitingHoursAr: string;
}

export interface TrafficRouteAdvisor {
  id: string;
  regionId: OmanRegionId;
  placeNameEn: string;
  placeNameAr: string;
  corridorEn: string;
  corridorAr: string;
  distanceKm: number;
  driveMinutesQuiet: number;
  driveMinutesWeekend: number;
  fourByFourRequired: boolean;
  dayNotesEn: Record<DayKey, string>;
  dayNotesAr: Record<DayKey, string>;
  bestDepartureEn: string;
  bestDepartureAr: string;
  congestionByDay: {
    dayKey: DayKey;
    level: 'quiet' | 'moderate' | 'heavy';
    score: number;
    driveMinutes: number;
  }[];
}
