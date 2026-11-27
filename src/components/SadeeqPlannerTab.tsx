import { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  SunMedium,
  ShieldCheck,
  Car,
  Tent,
  UserCheck,
  Check,
  AlertTriangle,
  ExternalLink,
  MapPin,
  Users,
  CalendarCheck2,
  Clock,
  Sparkles,
  Send,
  Download,
  Map,
  WifiOff,
  BookmarkCheck,
  MessageCircle,
  Star,
  CheckCircle2,
} from 'lucide-react';
import type {
  Language,
  MembershipTier,
  SadeeqChatMessage,
  SadeeqGemRecommendation,
  SadeeqPlannerResponse,
  TravelerRole,
  TripPlanItem,
  TripRating,
} from '../types';
import { OMAN_HIDDEN_GEMS } from '../data/omanData';
import {
  OFFLINE_MAP_SEGMENTS,
  resolveOfflineSegmentForGem,
  downloadGpxSegment,
  downloadOfflineHtmlCard,
  type OfflineMapSegment,
} from '../utils/offlineMaps';
import {
  appendSadeeqHistory,
  notifySafarStateChange,
  readCachedSadeeqState,
  readSadeeqHistory,
  readTripRatings,
  saveSadeeqState,
  saveTripRating,
  type SavedSadeeqPlanEntry,
} from '../utils/offlineStorage';
import { UI_COPY } from '../i18n/translations';

interface SadeeqPlannerTabProps {
  lang: Language;
  isOffline: boolean;
  membershipTier: MembershipTier;
  tripItems: TripPlanItem[];
  onAddBookingToPlan: (item: Omit<TripPlanItem, 'quantity'>) => void;
}

type VehiclePlan = 'personal_4x4' | 'personal_2wd' | 'rental_4x4' | 'rental_2wd';

function formatOmr(val: number): string {
  return val.toFixed(3);
}

function buildItineraryWhatsAppUrl(
  plan: SadeeqPlannerResponse,
  totalOmr: number,
  totalDays: number,
  travelerRole: TravelerRole,
  lang: Language
): string {
  const isAr = lang === 'ar';
  const title = isAr ? plan.titleAr : plan.titleEn;
  const currency = UI_COPY[lang].currency;
  const gemsList = plan.recommendedGems
    .slice(0, 4)
    .map((g) => `• ${isAr ? g.nameAr : g.nameEn} (${isAr ? g.governorateAr : g.governorateEn})`)
    .join('\n');
  const firstDayHighlights = plan.days
    .slice(0, 2)
    .map((d) => {
      const prefix = isAr ? `اليوم ${d.dayNumber}` : `Day ${d.dayNumber}`;
      return `${prefix}: ${isAr ? d.themeAr : d.themeEn}`;
    })
    .join('\n');
  const roleLabel = UI_COPY[lang].planner.roles[travelerRole];

  const text = isAr
    ? `مسار سفر عُمان (${roleLabel})\n${title}\nالمدة: ${totalDays} يوم | الميزانية المقدرة: ${formatOmr(totalOmr)} ${currency}\n\nالوجهات المقترحة:\n${gemsList}\n\n${firstDayHighlights}\n\nتم التخطيط عبر سفر عُمان (مع حماية ظل الظهيرة ١٢–٤ عصراً).`
    : `Safar Oman Itinerary (${roleLabel})\n${title}\nDuration: ${totalDays} days | Estimated Total: ${formatOmr(totalOmr)} ${currency}\n\nSelected Destinations:\n${gemsList}\n\n${firstDayHighlights}\n\nPlanned via Safar Oman (12:00–16:00 Midday Shade Protected).`;

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function SadeeqPlannerTab({
  lang,
  isOffline,
  membershipTier,
  tripItems,
  onAddBookingToPlan,
}: SadeeqPlannerTabProps) {
  const t = UI_COPY[lang].planner;
  const plusCopy = UI_COPY[lang].safarPlus;
  const currency = UI_COPY[lang].currency;
  const isAr = lang === 'ar';

  const initialCache = useMemo(() => readCachedSadeeqState(), []);

  // Traveler Role Switcher (Tourist vs. Oman Resident)
  const [travelerRole, setTravelerRole] = useState<TravelerRole>(
    () => initialCache?.travelerRole ?? 'tourist'
  );

  // Clearable string input for Total Budget (OMR) with min 10 OMR validation
  const [budgetInput, setBudgetInput] = useState<string>(() => initialCache?.budgetInput ?? '450');

  // Flexible Days or Months duration
  const [durationUnit, setDurationUnit] = useState<'days' | 'months'>(
    () => initialCache?.durationUnit ?? 'days'
  );
  const [durationInput, setDurationInput] = useState<string>(
    () => initialCache?.durationInput ?? '4'
  );

  const [startingCity, setStartingCity] = useState<
    'muscat' | 'nizwa' | 'sur' | 'salalah' | 'sohar'
  >(() => initialCache?.startingCity ?? 'muscat');

  // Personal vs. Rental vehicle + rental cost input
  const [vehiclePlan, setVehiclePlan] = useState<VehiclePlan>(
    () => initialCache?.vehiclePlan ?? 'rental_4x4'
  );
  const [rentalCostInput, setRentalCostInput] = useState<string>(
    () => initialCache?.rentalCostInput ?? '110'
  );

  const [selectedMoodId, setSelectedMoodId] = useState<string>(
    () => initialCache?.selectedMoodId ?? 'quiet-wadi'
  );
  const [chatInput, setChatInput] = useState<string>('');

  const [messages, setMessages] = useState<SadeeqChatMessage[]>(() =>
    initialCache?.messages && initialCache.messages.length > 0
      ? initialCache.messages
      : [
          {
            id: 'welcome',
            role: 'assistant',
            textEn: UI_COPY.en.planner.welcomeMessage,
            textAr: UI_COPY.ar.planner.welcomeMessage,
          },
        ]
  );

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [plan, setPlan] = useState<SadeeqPlannerResponse | null>(() => initialCache?.plan ?? null);
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(
    () => initialCache?.selectedGuideId ?? null
  );
  const [excludedGemIds, setExcludedGemIds] = useState<string[]>(
    () => initialCache?.excludedGemIds ?? []
  );
  const [savedHistory, setSavedHistory] = useState<SavedSadeeqPlanEntry[]>(() =>
    readSadeeqHistory()
  );
  const [downloadedSegmentIds, setDownloadedSegmentIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('safar-oman-offline-maps');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  // 'Rate My Trip' state (persisted per itinerary to improve future Sadeeq recommendations)
  const [tripRatings, setTripRatings] = useState<TripRating[]>(() => readTripRatings());
  const [ratingStars, setRatingStars] = useState<number>(0);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [ratingComment, setRatingComment] = useState<string>('');
  const [ratingEditing, setRatingEditing] = useState<boolean>(false);
  const [ratingError, setRatingError] = useState<string | null>(null);

  const existingPlanRating = useMemo(() => {
    if (!plan) return null;
    return tripRatings.find((r) => r.planTitle === plan.titleEn) ?? null;
  }, [plan, tripRatings]);

  useEffect(() => {
    if (existingPlanRating) {
      setRatingStars(existingPlanRating.rating);
      setRatingComment(existingPlanRating.comment);
      setRatingEditing(false);
    } else {
      setRatingStars(0);
      setRatingComment('');
      setRatingEditing(true);
    }
    setRatingError(null);
  }, [existingPlanRating, plan?.titleEn]);

  // Automatically persist Sadeeq Trip Plans, traveler role, budget config, guide choice & excluded gems to localStorage
  useEffect(() => {
      saveSadeeqState({
        plan,
        messages: messages.slice(-12),
        travelerRole,
        budgetInput,
        durationUnit,
        durationInput,
        startingCity,
        vehiclePlan,
        rentalCostInput,
        selectedMoodId,
        selectedGuideId,
        excludedGemIds,
        savedAt: new Date().toISOString(),
      });
      notifySafarStateChange();
    }, [
    plan,
    messages,
    travelerRole,
    budgetInput,
    durationUnit,
    durationInput,
    startingCity,
    vehiclePlan,
    rentalCostInput,
    selectedMoodId,
    selectedGuideId,
    excludedGemIds,
  ]);

  const markSegmentSaved = (segmentId: string) => {
    setDownloadedSegmentIds((prev) => {
      if (prev.includes(segmentId)) return prev;
      const next = [...prev, segmentId];
      try {
        window.localStorage.setItem('safar-oman-offline-maps', JSON.stringify(next));
        notifySafarStateChange();
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleDownloadGpx = (segment: OfflineMapSegment) => {
    downloadGpxSegment(segment, lang);
    markSegmentSaved(segment.id);
  };

  const handleDownloadCard = (segment: OfflineMapSegment) => {
    downloadOfflineHtmlCard(segment, lang);
    markSegmentSaved(segment.id);
  };

  const handleDownloadAllPlannedSegments = (gems: SadeeqGemRecommendation[]) => {
    const uniqueSegments: OfflineMapSegment[] = [];
    const seen = new Set<string>();
    gems.forEach((gem) => {
      const segment = resolveOfflineSegmentForGem(gem);
      if (!seen.has(segment.id)) {
        seen.add(segment.id);
        uniqueSegments.push(segment);
      }
    });
    uniqueSegments.forEach((segment, idx) => {
      if (idx === 0) {
        handleDownloadGpx(segment);
      } else {
        window.setTimeout(() => handleDownloadGpx(segment), idx * 180);
      }
    });
  };

  const parsedBudget = Number(budgetInput);
  const isBudgetTooLow =
    budgetInput.trim() === '' || !Number.isFinite(parsedBudget) || parsedBudget < 10;

  const parsedDurationVal = Math.max(1, Math.round(Number(durationInput) || 1));
  const totalDays = Math.min(
    365,
    durationUnit === 'months' ? parsedDurationVal * 30 : parsedDurationVal
  );

  const isRental = vehiclePlan === 'rental_4x4' || vehiclePlan === 'rental_2wd';
  const hasFourByFour = vehiclePlan === 'personal_4x4' || vehiclePlan === 'rental_4x4';
  const parsedRentalCost = isRental ? Math.max(0, Number(rentalCostInput) || 0) : 0;

  const activeMoodLabel =
    t.moodPresets.find((m) => m.id === selectedMoodId)?.label ?? t.moodPresets[0].label;

  const runSadeeqPlanner = async (customMessage?: string) => {
    if (loading || isBudgetTooLow || isOffline) return;

    const moodToUse =
      UI_COPY.en.planner.moodPresets.find((m) => m.id === selectedMoodId)?.label ?? activeMoodLabel;

    const userText = (customMessage ?? chatInput).trim();
    const displayUserText =
      userText ||
      `${isAr ? t.cities[startingCity] : UI_COPY.en.planner.cities[startingCity]} · ${
        t.vehicleOptions[vehiclePlan]
      } · ${activeMoodLabel} (${parsedBudget} ${currency}, ${totalDays} ${
        isAr ? t.unitDays : UI_COPY.en.planner.unitDays
      })`;

    const nextMessages: SadeeqChatMessage[] = [
      ...messages,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        textEn: displayUserText,
        textAr: displayUserText,
      },
    ];
    setMessages(nextMessages);
    if (!customMessage) setChatInput('');
    setLoading(true);
    setErrorMsg(null);
    setExcludedGemIds([]);

    try {
      const historyPayload = nextMessages.slice(-6).map((m) => ({
        role: m.role,
        text: isAr ? m.textAr : m.textEn,
      }));

      const pastRatingsSummary = tripRatings
        .slice(0, 3)
        .map((r) => `${r.planTitle}: ${r.rating}/5${r.comment ? ` (${r.comment})` : ''}`)
        .join(' | ');

      const resp = await fetch('/api/sadeeq-planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          budgetOmr: parsedBudget,
          days: totalDays,
          startingCity: UI_COPY.en.planner.cities[startingCity],
          hasFourByFour,
          vehicleOwnership: isRental ? 'rental' : 'personal',
          rentalCostOmr: parsedRentalCost,
          travelerRole,
          mood: moodToUse,
          message: userText,
          history: historyPayload,
          pastRatingsSummary,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not generate Sadeeq Trip Plan.');
      }

      const generated = data.plan as SadeeqPlannerResponse;
      setPlan(generated);
      const recGuide =
        generated.guideComparisons.find((g) => g.recommended) ?? generated.guideComparisons[0];
      setSelectedGuideId(recGuide?.id ?? null);

      const updatedHistory = appendSadeeqHistory({
        id: `plan-${Date.now()}`,
        savedAt: new Date().toISOString(),
        budgetOmr: parsedBudget,
        totalDays,
        startingCity,
        vehiclePlan,
        plan: generated,
      });
      setSavedHistory(updatedHistory);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          textEn: generated.sadeeqReplyEn,
          textAr: generated.sadeeqReplyAr,
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sadeeq Trip Planner failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSavedPlan = (entry: SavedSadeeqPlanEntry) => {
    setPlan(entry.plan);
    setBudgetInput(String(entry.budgetOmr));
    setDurationUnit('days');
    setDurationInput(String(entry.totalDays));
    setStartingCity(entry.startingCity);
    setVehiclePlan(entry.vehiclePlan);
    const recGuide =
      entry.plan.guideComparisons.find((g) => g.recommended) ?? entry.plan.guideComparisons[0];
    setSelectedGuideId(recGuide?.id ?? null);
    setExcludedGemIds([]);
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSadeeqPlanner();
  };

  const defaultGuideId = useMemo(() => {
    if (!plan) return null;
    return (
      plan.guideComparisons.find((g) => g.recommended)?.id ??
      plan.guideComparisons[0]?.id ??
      null
    );
  }, [plan]);

  const activeGuide = useMemo(() => {
    if (!plan) return null;
    return (
      plan.guideComparisons.find((g) => g.id === selectedGuideId) ??
      plan.guideComparisons[0] ??
      null
    );
  }, [plan, selectedGuideId]);

  const excludedDelta = useMemo(() => {
    if (!plan) return { fuel: 0, guide: 0, entry: 0 };
    return plan.recommendedGems
      .filter((g) => excludedGemIds.includes(g.id))
      .reduce(
        (acc, g) => ({
          fuel: acc.fuel + g.estimatedCostsOmr.fuelAndFourByFourOmr,
          guide: acc.guide + g.estimatedCostsOmr.guideCostOmr,
          entry: acc.entry + g.estimatedCostsOmr.entryOrLocalFeeOmr,
        }),
        { fuel: 0, guide: 0, entry: 0 }
      );
  }, [plan, excludedGemIds]);

  const effectiveBudgetBreakdown = useMemo(() => {
    if (!plan) return null;
    const base = plan.budgetAllocation;
    const rawFourByFour = isRental ? Math.max(0, base.fourByFourOmr - excludedDelta.fuel) : 0;
    const isUsingDefaultGuide = !activeGuide || activeGuide.id === defaultGuideId;
    const guideBase = isUsingDefaultGuide
      ? base.tourGuideOmr
      : activeGuide.dailyRateOmr * totalDays;
    const rawGuide = Math.max(0, guideBase - excludedDelta.guide);
    const rawActivities = Math.max(0, base.activitiesAndEntryOmr - excludedDelta.entry);
    const rawCamping = Math.max(0, base.campingGearOmr);

    const round3 = (n: number) => Number(n.toFixed(3));
    const fourByFourRate = membershipTier === 'family' ? 0.2 : 0;
    const campingRate = membershipTier === 'family' ? 0.2 : membershipTier === 'plus' ? 0.15 : 0;
    const partnerRate = membershipTier === 'plus' || membershipTier === 'family' ? 0.15 : 0;

    const fourByFourTotal = round3(rawFourByFour * (1 - fourByFourRate));
    const campingTotal = round3(rawCamping * (1 - campingRate));
    const guideTotal = round3(rawGuide * (1 - partnerRate));
    const activitiesTotal = round3(rawActivities * (1 - partnerRate));

    const rawTotal =
      base.accommodationOmr +
      rawFourByFour +
      rawCamping +
      rawGuide +
      base.baqalaFoodOmr +
      rawActivities;

    const total = round3(
      base.accommodationOmr +
        fourByFourTotal +
        campingTotal +
        guideTotal +
        base.baqalaFoodOmr +
        activitiesTotal
    );

    const memberSavingsOmr = round3(Math.max(0, rawTotal - total));
    const target = Number.isFinite(parsedBudget) ? parsedBudget : 0;

    return {
      ...base,
      fourByFourOmr: fourByFourTotal,
      campingGearOmr: campingTotal,
      tourGuideOmr: guideTotal,
      activitiesAndEntryOmr: activitiesTotal,
      rawByKey: {
        accommodationOmr: base.accommodationOmr,
        fourByFourOmr: rawFourByFour,
        campingGearOmr: rawCamping,
        tourGuideOmr: rawGuide,
        baqalaFoodOmr: base.baqalaFoodOmr,
        activitiesAndEntryOmr: rawActivities,
      },
      discountRateByKey: {
        accommodationOmr: 0,
        fourByFourOmr: fourByFourRate,
        campingGearOmr: campingRate,
        tourGuideOmr: partnerRate,
        baqalaFoodOmr: 0,
        activitiesAndEntryOmr: partnerRate,
      },
      memberSavingsOmr,
      total,
      difference: target - total,
    };
  }, [plan, activeGuide, defaultGuideId, totalDays, parsedBudget, excludedDelta, isRental, membershipTier]);

  const affiliateResources = useMemo(() => {
    const fourByFourRate = membershipTier === 'family' ? 0.2 : 0;
    const campingRate = membershipTier === 'family' ? 0.2 : membershipTier === 'plus' ? 0.15 : 0;
    const partnerRate = membershipTier === 'plus' || membershipTier === 'family' ? 0.15 : 0;

    const fourByFourTotal = isRental
      ? effectiveBudgetBreakdown?.fourByFourOmr ?? Number((parsedRentalCost * (1 - fourByFourRate)).toFixed(3))
      : 0;
    const campingTotal =
      effectiveBudgetBreakdown?.campingGearOmr ?? Number((24 * (1 - campingRate)).toFixed(3));
    const guideTotal =
      effectiveBudgetBreakdown?.tourGuideOmr ??
      Number((totalDays * 25 * (1 - partnerRate)).toFixed(3));

    return [
      {
        id: 'aff-4x4-fleet',
        type: 'booking' as const,
        icon: Car,
        discountPct: isRental && fourByFourRate > 0 ? Math.round(fourByFourRate * 100) : 0,
        titleEn: !isRental
          ? `Personal ${hasFourByFour ? '4x4' : '2WD'} Vehicle (${totalDays} Days)`
          : hasFourByFour
            ? `4x4 Mountain & Wadi Fleet (${totalDays} Days)`
            : `City & Coastal Sedan Rental (${totalDays} Days)`,
        titleAr: !isRental
          ? `سيارتك الشخصية ${hasFourByFour ? 'دفع رباعي' : 'صالون'} (${totalDays} يوم)`
          : hasFourByFour
            ? `تأجير دفع رباعي للجبال والأودية (${totalDays} يوم)`
            : `تأجير سيارة صالون للمدن والسواحل (${totalDays} يوم)`,
        subtitleEn: !isRental
          ? 'Own vehicle — 0.000 OMR rental cost'
          : hasFourByFour
            ? 'Jebel Akhdar police-checkpoint compliant · Unlimited km'
            : 'Fuel-efficient coastal & city fleet · Unlimited km',
        subtitleAr: !isRental
          ? 'سيارة شخصية — 0.000 ر.ع رسوم إيجار'
          : hasFourByFour
            ? 'مطابق لاشتراطات الجبل الأخضر · كيلومترات مفتوحة'
            : 'موفرة للوقود ومناسبة للطرق المعبدة · كيلومترات مفتوحة',
        priceOmr: Number(fourByFourTotal.toFixed(3)),
      },
      {
        id: 'aff-camping-kit',
        type: 'booking' as const,
        icon: Tent,
        discountPct: Math.round(campingRate * 100),
        titleEn: 'Omani Desert & Wadi Camping Kit',
        titleAr: 'طقم التخييم الصحراوي والجبلي المتكامل',
        subtitleEn: 'Rooftop/ground tent, thermal mats, stove & solar lantern',
        subtitleAr: 'خيمة صحراوية، مراتب حرارية، موقد ومصباح شمسي',
        priceOmr: Number((campingTotal > 0 ? campingTotal : 24 * (1 - campingRate)).toFixed(3)),
      },
      {
        id: 'aff-licensed-guide',
        type: 'booking' as const,
        icon: UserCheck,
        discountPct: guideTotal > 0 ? Math.round(partnerRate * 100) : 0,
        titleEn: activeGuide
          ? `${activeGuide.tierNameEn} (${totalDays} Days)`
          : `Ministry-Licensed Omani Guide (${totalDays} Days)`,
        titleAr: activeGuide
          ? `${activeGuide.tierNameAr} (${totalDays} يوم)`
          : `مرشد عُماني مرخص (${totalDays} يوم)`,
        subtitleEn: activeGuide
          ? activeGuide.includesEn
          : 'Bilingual cultural host, falaj navigation & desert safety',
        subtitleAr: activeGuide
          ? activeGuide.includesAr
          : 'مرافق ثنائي اللغة ودليل الأفلاج والسلامة الصحراوية',
        priceOmr: Number(guideTotal.toFixed(3)),
      },
    ];
  }, [totalDays, effectiveBudgetBreakdown, activeGuide, hasFourByFour, parsedRentalCost, isRental, membershipTier]);

  const toggleGemIncluded = (gemId: string) => {
    setExcludedGemIds((prev) =>
      prev.includes(gemId) ? prev.filter((id) => id !== gemId) : [...prev, gemId]
    );
  };

  const isReserved = (id: string) => tripItems.some((item) => item.id === id);

  const handleSubmitTripRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plan) return;
    if (ratingStars < 1) {
      setRatingError(t.rating.selectStarError);
      return;
    }
    setRatingError(null);
    const entry: TripRating = {
      planTitle: plan.titleEn,
      rating: ratingStars,
      comment: ratingComment.trim(),
      travelerRole,
      submittedAt: new Date().toISOString(),
    };
    const updated = saveTripRating(entry);
    setTripRatings(updated);
    setRatingEditing(false);
    notifySafarStateChange();

    if (!isOffline) {
      try {
        await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'trip_rating',
            rating: entry.rating,
            category: 'planner',
            planTitle: entry.planTitle,
            comment: entry.comment,
          }),
        });
      } catch {
        // Already persisted locally in localStorage
      }
    }
  };

  return (
    <section aria-labelledby="planner-heading" className="space-y-5">
      {/* Header + Compact Traveler Role Switcher */}
      <div className="border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <h2
            id="planner-heading"
            className="font-display-serif text-2xl sm:text-3xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6] tracking-tight"
          >
            {t.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
            {t.subtitle}
          </p>
        </div>

        <div className="space-y-1.5 shrink-0">
          <div className="text-[11px] font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
            {t.travelerRoleLabel}
          </div>
          <div
            role="group"
            aria-label={t.travelerRoleLabel}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EBE3D5]/80 dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12"
          >
            {(['tourist', 'resident'] as const).map((role) => {
              const active = travelerRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTravelerRole(role)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white font-semibold shadow-xs'
                      : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  {t.roles[role]}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6] max-w-xs">
            {t.roleHints[travelerRole]}
          </p>
        </div>
      </div>

      {/* Unified Controls + Sadeeq Chat Panel */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4"
      >
        {/* Row 1: Budget (Clearable >= 10 OMR), Flexible Duration (Days/Months), Starting City, Vehicle Plan */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Budget (OMR) */}
          <div className="space-y-2">
            <label
              htmlFor="budget-omr"
              className="block text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
            >
              {t.budgetLabel}
            </label>
            <div className="relative">
              <input
                id="budget-omr"
                type="number"
                inputMode="decimal"
                step="any"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                aria-invalid={isBudgetTooLow}
                className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border bg-[#FBF9F5] dark:bg-[#1B2326] font-mono tabular-nums text-base font-semibold text-[#1D1B18] dark:text-[#F4EFE6] focus:outline-none focus:ring-2 ${
                  isBudgetTooLow
                    ? 'border-red-500 focus:ring-red-500'
                    : 'border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 focus:ring-[#0E4D52] dark:focus:ring-[#5DC2C9]'
                }`}
              />
              <span className="absolute inset-y-0 end-3 flex items-center text-xs font-medium text-[#5C554C] dark:text-[#BDB4A6] pointer-events-none">
                {currency}
              </span>
            </div>
            {isBudgetTooLow && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {t.minBudgetError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              {['10', '180', '450', '1200'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setBudgetInput(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                    budgetInput === preset
                      ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white'
                      : 'bg-[#F6F2EA] text-[#5C554C] hover:text-[#1D1B18] dark:bg-[#1B2326] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Flexible Trip Duration (Days OR Months) */}
          <div className="space-y-2">
            <label
              htmlFor="trip-duration"
              className="block text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
            >
              {t.durationLabel}
            </label>
            <div className="flex items-center gap-2">
              <input
                id="trip-duration"
                type="number"
                min={1}
                max={durationUnit === 'months' ? 12 : 365}
                value={durationInput}
                onChange={(e) => setDurationInput(e.target.value)}
                className="w-20 min-h-[44px] px-3 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-[#FBF9F5] dark:bg-[#1B2326] font-mono tabular-nums text-base font-semibold text-[#1D1B18] dark:text-[#F4EFE6] text-center focus:outline-none focus:ring-2 focus:ring-[#0E4D52] dark:focus:ring-[#5DC2C9]"
              />
              <div className="flex-1 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F6F2EA] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12">
                <button
                  type="button"
                  onClick={() => setDurationUnit('days')}
                  className={`min-h-[36px] px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    durationUnit === 'days'
                      ? 'bg-white text-[#0E4D52] dark:bg-[#146B72] dark:text-white shadow-xs font-semibold'
                      : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  {t.unitDays}
                </button>
                <button
                  type="button"
                  onClick={() => setDurationUnit('months')}
                  className={`min-h-[36px] px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    durationUnit === 'months'
                      ? 'bg-white text-[#0E4D52] dark:bg-[#146B72] dark:text-white shadow-xs font-semibold'
                      : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  {t.unitMonths}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                {[
                  { val: '3', unit: 'days' as const, label: isAr ? '٣ أيام' : '3d' },
                  { val: '7', unit: 'days' as const, label: isAr ? '٧ أيام' : '7d' },
                  { val: '1', unit: 'months' as const, label: isAr ? 'شهر' : '1m' },
                  { val: '3', unit: 'months' as const, label: isAr ? '٣ أشهر' : '3m' },
                ].map((chip) => {
                  const active = durationInput === chip.val && durationUnit === chip.unit;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setDurationUnit(chip.unit);
                        setDurationInput(chip.val);
                      }}
                      className={`px-2 py-1 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white'
                          : 'bg-[#F6F2EA] text-[#5C554C] hover:text-[#1D1B18] dark:bg-[#1B2326] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[#5C554C] dark:text-[#BDB4A6]">
                {totalDays} {t.totalDaysSuffix}
              </span>
            </div>
          </div>

          {/* Starting City */}
          <div className="space-y-2">
            <label
              htmlFor="start-city"
              className="block text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
            >
              {t.cityLabel}
            </label>
            <select
              id="start-city"
              value={startingCity}
              onChange={(e) =>
                setStartingCity(e.target.value as 'muscat' | 'nizwa' | 'sur' | 'salalah' | 'sohar')
              }
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-[#FBF9F5] dark:bg-[#1B2326] text-sm font-medium text-[#1D1B18] dark:text-[#F4EFE6] focus:outline-none focus:ring-2 focus:ring-[#0E4D52] dark:focus:ring-[#5DC2C9]"
            >
              {(['muscat', 'nizwa', 'sur', 'salalah', 'sohar'] as const).map((city) => (
                <option key={city} value={city}>
                  {t.cities[city]}
                </option>
              ))}
            </select>
          </div>

          {/* Personal vs. Rental Vehicle Plan */}
          <div className="space-y-2">
            <label
              htmlFor="vehicle-plan"
              className="block text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
            >
              {t.vehicleLabel}
            </label>
            <select
              id="vehicle-plan"
              value={vehiclePlan}
              onChange={(e) => setVehiclePlan(e.target.value as VehiclePlan)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-[#FBF9F5] dark:bg-[#1B2326] text-sm font-medium text-[#1D1B18] dark:text-[#F4EFE6] focus:outline-none focus:ring-2 focus:ring-[#0E4D52] dark:focus:ring-[#5DC2C9]"
            >
              <option value="personal_4x4">{t.vehicleOptions.personal_4x4}</option>
              <option value="personal_2wd">{t.vehicleOptions.personal_2wd}</option>
              <option value="rental_4x4">{t.vehicleOptions.rental_4x4}</option>
              <option value="rental_2wd">{t.vehicleOptions.rental_2wd}</option>
            </select>
          </div>
        </div>

        {/* Conditional Rental Cost Prompt OR Personal Vehicle Confirmation */}
        {isRental ? (
          <div className="p-4 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <label
                htmlFor="rental-cost-omr"
                className="block text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
              >
                {t.rentalCostLabel}
              </label>
              <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">{t.rentalCostHint}</p>
            </div>
            <div className="relative w-full sm:w-48 shrink-0">
              <input
                id="rental-cost-omr"
                type="number"
                min={0}
                step="any"
                value={rentalCostInput}
                onChange={(e) => setRentalCostInput(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-white dark:bg-[#151C1E] font-mono tabular-nums text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6] focus:outline-none focus:ring-2 focus:ring-[#0E4D52] dark:focus:ring-[#5DC2C9]"
              />
              <span className="absolute inset-y-0 end-3 flex items-center text-xs font-medium text-[#5C554C] dark:text-[#BDB4A6] pointer-events-none">
                {currency}
              </span>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-[#0E4D52]/6 border border-[#0E4D52]/20 dark:bg-[#146B72]/20 dark:border-[#5DC2C9]/30 text-xs font-medium text-[#0E4D52] dark:text-[#5DC2C9] flex items-center gap-2">
            <Car className="w-4 h-4 shrink-0" />
            <span>{t.personalVehicleNote}</span>
          </div>
        )}

        {/* Row 2: Vibe / Mood Selector */}
        <div className="space-y-2 pt-4 border-t border-[#1D1B18]/8 dark:border-[#F4EFE6]/10">
          <div className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
            {t.moodLabel}
          </div>
          <div className="flex flex-wrap gap-2">
            {t.moodPresets.map((preset) => {
              const active = selectedMoodId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedMoodId(preset.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0E4D52] dark:bg-[#146B72] text-white'
                      : 'bg-[#F6F2EA] hover:bg-[#EBE3D5] text-[#1D1B18] dark:bg-[#1B2326] dark:hover:bg-[#222C30] dark:text-[#F4EFE6]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 3: Sadeeq Conversation Stream & Free-Text Chat Input */}
        <div className="space-y-3 pt-4 border-t border-[#1D1B18]/8 dark:border-[#F4EFE6]/10">
          <div className="space-y-2 max-h-[200px] overflow-y-auto pe-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`p-3 rounded-xl text-xs sm:text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#0E4D52]/10 text-[#0E4D52] dark:bg-[#146B72]/25 dark:text-[#9BE2E6] font-medium ms-6'
                    : 'bg-[#FBF9F5] border border-[#1D1B18]/10 text-[#1D1B18] dark:bg-[#1B2326] dark:border-[#F4EFE6]/12 dark:text-[#F4EFE6] me-4'
                }`}
              >
                {isAr ? msg.textAr : msg.textEn}
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={t.chatPlaceholder}
              disabled={loading || isOffline}
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#1D1B18]/15 bg-[#FBF9F5] text-sm text-[#1D1B18] placeholder:text-[#5C554C]/70 focus:outline-none focus:ring-2 focus:ring-[#0E4D52] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6] dark:placeholder:text-[#BDB4A6]/60 dark:focus:ring-[#5DC2C9] disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={loading || isBudgetTooLow || isOffline}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {chatInput.trim() ? <Send className="w-4 h-4 rtl:rotate-180" /> : <Compass className="w-4 h-4" />}
              <span>{t.generateBtn}</span>
            </button>
          </div>

          {isOffline && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 dark:bg-amber-950/50 dark:border-amber-700/50 text-xs text-amber-950 dark:text-amber-100">
              <WifiOff className="w-4 h-4 shrink-0 text-amber-800 dark:text-amber-300" />
              <span>{t.offlineGeneratePaused}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8B4E20] dark:text-[#E4B887]">
            <div className="flex items-center gap-2">
              <SunMedium className="w-4 h-4 shrink-0 text-[#B56E37] dark:text-[#E4B887]" />
              <span>{t.shadeBadge}</span>
            </div>
            {plan && (
              <span className="inline-flex items-center gap-1.5 text-[#0E4D52] dark:text-[#5DC2C9] font-medium">
                <BookmarkCheck className="w-3.5 h-3.5" />
                <span>{t.autoCachedNotice}</span>
              </span>
            )}
          </div>
        </div>
      </form>

      {/* Saved Offline Trips Switcher (when user has cached generated itineraries) */}
      {savedHistory.length > 0 && !loading && (
        <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
            <BookmarkCheck className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
            <span>{t.savedPlansHeading}</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {savedHistory.map((entry) => {
              const isCurrent = plan?.titleEn === entry.plan.titleEn;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => handleLoadSavedPlan(entry)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-start transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#0E4D52] border-[#0E4D52] dark:bg-[#146B72] dark:border-[#146B72] text-white'
                      : 'bg-[#FBF9F5] hover:bg-[#EFE9DF] border-[#1D1B18]/12 text-[#1D1B18] dark:bg-[#1B2326] dark:hover:bg-[#222C30] dark:border-[#F4EFE6]/12 dark:text-[#F4EFE6]'
                  }`}
                >
                  <div className="text-xs font-semibold truncate max-w-[240px]">
                    {isAr ? entry.plan.titleAr : entry.plan.titleEn}
                  </div>
                  <div
                    className={`text-[11px] font-mono tabular-nums ${
                      isCurrent ? 'text-white/85' : 'text-[#5C554C] dark:text-[#BDB4A6]'
                    }`}
                  >
                    {entry.budgetOmr} {currency} · {entry.totalDays} {t.unitDays}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Loading / Error / Empty */}
      {loading && (
        <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-10 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-10 h-10 rounded-full border-2 border-[#0E4D52]/20 dark:border-[#5DC2C9]/20 border-t-[#0E4D52] dark:border-t-[#5DC2C9] animate-spin" />
          <p className="text-sm font-medium text-[#1D1B18] dark:text-[#F4EFE6]">{t.generating}</p>
        </div>
      )}

      {errorMsg && !loading && !isOffline && (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#151C1E] border border-red-300 dark:border-red-700/60 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-red-700 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            disabled={isBudgetTooLow || isOffline}
            onClick={() => runSadeeqPlanner()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
          >
            {t.generateBtn}
          </button>
        </div>
      )}

      {!plan && !loading && (!errorMsg || isOffline) && (
        <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                <Sparkles className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
                <span>{t.knownGemsHeading}</span>
              </div>
              <h3 className="font-display-serif text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                {t.emptyTitle}
              </h3>
              <p className="text-sm text-[#5C554C] dark:text-[#BDB4A6] max-w-2xl leading-relaxed">
                {t.emptyDesc}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {OMAN_HIDDEN_GEMS.map((gem) => (
              <button
                key={gem.id}
                type="button"
                disabled={isBudgetTooLow || isOffline}
                onClick={() =>
                  runSadeeqPlanner(
                    isAr
                      ? `خطط لي رحلة لمدة ${totalDays} يوماً تشمل ${gem.nameAr} انطلاقاً من ${t.cities[startingCity]} مع تفاصيل الهدوء والازدحام والميزانية.`
                      : `Build my ${totalDays}-day plan around ${gem.nameEn} from ${UI_COPY.en.planner.cities[startingCity]} with peaceful vs. crowded forecast and OMR budget.`
                  )
                }
                className="text-start p-4 rounded-xl bg-[#FBF9F5] hover:bg-[#EFE9DF] border border-[#1D1B18]/10 dark:bg-[#1B2326] dark:hover:bg-[#222C30] dark:border-[#F4EFE6]/12 transition-colors space-y-1.5 disabled:opacity-50 cursor-pointer"
              >
                <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                  {isAr ? gem.nameAr : gem.nameEn}
                </div>
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                  {isAr ? gem.governorateAr : gem.governorateEn}
                </div>
                <div className="text-[11px] font-medium text-[#0E4D52] dark:text-[#5DC2C9]">
                  {gem.peacefulDays}
                </div>
              </button>
            ))}
          </div>

          {/* Offline Wadi & Desert Navigation Segments */}
          <div className="pt-5 border-t border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                  <WifiOff className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
                  <span>{t.offlineMapTitle}</span>
                </div>
                <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
                  {t.offlineMapSubtitle}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {OFFLINE_MAP_SEGMENTS.map((segment) => {
                const isSaved = downloadedSegmentIds.includes(segment.id);
                return (
                  <div
                    key={segment.id}
                    className="p-4 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                          {isAr ? segment.nameAr : segment.nameEn}
                        </div>
                        {isSaved && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0E4D52] dark:text-[#5DC2C9] shrink-0">
                            <Check className="w-3.5 h-3.5" />
                            <span>{t.savedOfflineLabel}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                        {isAr ? segment.terrainAr : segment.terrainEn} ·{' '}
                        <span className="font-mono tabular-nums">
                          {segment.distanceKm} km · {segment.waypoints.length} {t.waypointsCountLabel}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#8B4E20] dark:text-[#E4B887]">
                        {isAr ? segment.coverageNoteAr : segment.coverageNoteEn}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1D1B18]/8 dark:border-[#F4EFE6]/10">
                      <button
                        type="button"
                        onClick={() => handleDownloadGpx(segment)}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{t.downloadGpxBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadCard(segment)}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-[#EFE9DF] border border-[#1D1B18]/15 text-[#1D1B18] dark:bg-[#151C1E] dark:hover:bg-[#222C30] dark:border-[#F4EFE6]/15 dark:text-[#F4EFE6] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Map className="w-3.5 h-3.5 text-[#B56E37] dark:text-[#E4B887]" />
                        <span>{t.downloadOfflineCardBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Smart Combined Output */}
      {plan && effectiveBudgetBreakdown && !loading && (
        <div className="space-y-5">
          {/* 1. Tailored Destinations & Peaceful vs. Crowded Forecast */}
          <div className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-display-serif text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                {t.gemsHeading}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={buildItineraryWhatsAppUrl(
                    plan,
                    effectiveBudgetBreakdown.total,
                    totalDays,
                    travelerRole,
                    lang
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-emerald-700/35 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 dark:border-emerald-600/45 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 dark:text-emerald-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                  <span>{t.shareWhatsappBtn}</span>
                </a>

                <button
                  type="button"
                  onClick={() => handleDownloadAllPlannedSegments(plan.recommendedGems)}
                  className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.downloadAllOfflineBtn}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {plan.recommendedGems.map((gem) => {
                const isExcluded = excludedGemIds.includes(gem.id);
                const offlineSegment = resolveOfflineSegmentForGem(gem);
                const isOfflineSaved = downloadedSegmentIds.includes(offlineSegment.id);
                const gemCostTotal =
                  gem.estimatedCostsOmr.fuelAndFourByFourOmr +
                  gem.estimatedCostsOmr.guideCostOmr +
                  gem.estimatedCostsOmr.entryOrLocalFeeOmr;

                return (
                  <article
                    key={gem.id}
                    className={`bg-white dark:bg-[#151C1E] rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-opacity ${
                      isExcluded
                        ? 'border-[#1D1B18]/10 dark:border-[#F4EFE6]/10 opacity-65'
                        : 'border-[#1D1B18]/12 dark:border-[#F4EFE6]/12'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3 border-b border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 pb-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                            <span className="inline-flex items-center gap-1 text-[#0E4D52] dark:text-[#5DC2C9] font-medium">
                              <MapPin className="w-3 h-3" />
                              <span>{isAr ? gem.governorateAr : gem.governorateEn}</span>
                            </span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Car className="w-3 h-3 text-[#B56E37] dark:text-[#E4B887]" />
                              <span>{gem.fourByFourRequired ? t.fourByFourBadge : t.twoWdBadge}</span>
                            </span>
                          </div>
                          <h4 className="font-display-serif text-xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                            {isAr ? gem.nameAr : gem.nameEn}
                          </h4>
                        </div>

                        <div className="text-end shrink-0">
                          <div className="font-mono tabular-nums text-sm font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                            {formatOmr(gemCostTotal)} {currency}
                          </div>
                          <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6] flex items-center justify-end gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{gem.crowdForecast.bestTimeWindow}</span>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-relaxed">
                        {isAr ? gem.whyItFitsMoodAr : gem.whyItFitsMoodEn}
                      </p>

                      <div className="p-3 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 text-xs space-y-1">
                        <div>
                          <span className="font-semibold text-[#8B4E20] dark:text-[#E4B887]">
                            {t.insiderTipLabel}:{' '}
                          </span>
                          <span className="text-[#1D1B18]/90 dark:text-[#F4EFE6]/90">
                            {isAr ? gem.insiderTipAr : gem.insiderTipEn}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                          {isAr ? gem.accessNoteAr : gem.accessNoteEn}
                        </div>
                      </div>

                      {/* Peaceful vs. Crowded Day Forecast */}
                      <div className="space-y-2">
                        <div className="p-2.5 rounded-xl bg-[#0E4D52]/6 border border-[#0E4D52]/20 dark:bg-[#146B72]/20 dark:border-[#5DC2C9]/30 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                            <CalendarCheck2 className="w-3.5 h-3.5" />
                            <span>{t.peacefulDaysLabel}</span>
                          </div>
                          <p className="text-xs text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-snug">
                            {isAr
                              ? gem.crowdForecast.bestPeacefulDaysAr
                              : gem.crowdForecast.bestPeacefulDaysEn}
                          </p>
                        </div>

                        <div className="p-2.5 rounded-xl bg-[#B56E37]/8 border border-[#B56E37]/25 dark:bg-[#B56E37]/20 dark:border-[#E4B887]/35 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8B4E20] dark:text-[#E4B887]">
                            <Users className="w-3.5 h-3.5" />
                            <span>{t.crowdedDaysLabel}</span>
                          </div>
                          <p className="text-xs text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-snug">
                            {isAr
                              ? gem.crowdForecast.peakCrowdedDaysAr
                              : gem.crowdForecast.peakCrowdedDaysEn}
                          </p>
                        </div>
                      </div>
                      {/* Offline Map Segment Download */}
                      <div className="p-3 rounded-xl bg-[#F6F2EA] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                            <WifiOff className="w-3.5 h-3.5 text-[#B56E37] dark:text-[#E4B887]" />
                            <span>
                              <span className="font-mono tabular-nums">
                                {offlineSegment.distanceKm} km · {offlineSegment.waypoints.length}{' '}
                                {t.waypointsCountLabel}
                              </span>
                            </span>
                          </span>
                          {isOfflineSaved && (
                            <span className="inline-flex items-center gap-1 font-medium text-[#0E4D52] dark:text-[#5DC2C9]">
                              <Check className="w-3 h-3" />
                              <span>{t.savedOfflineLabel}</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6] leading-snug">
                          {isAr ? offlineSegment.coverageNoteAr : offlineSegment.coverageNoteEn}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadGpx(offlineSegment)}
                            className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>{t.downloadGpxBtn}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadCard(offlineSegment)}
                            className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-[#EFE9DF] border border-[#1D1B18]/15 text-[#1D1B18] dark:bg-[#151C1E] dark:hover:bg-[#222C30] dark:border-[#F4EFE6]/15 dark:text-[#F4EFE6] text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Map className="w-3 h-3 text-[#B56E37] dark:text-[#E4B887]" />
                            <span>{t.downloadOfflineCardBtn}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 flex items-center justify-between gap-2">
                      <div className="text-[11px] font-mono tabular-nums text-[#5C554C] dark:text-[#BDB4A6]">
                        {t.fuelEstimateLabel} {formatOmr(gem.estimatedCostsOmr.fuelAndFourByFourOmr)} ·{' '}
                        {t.guideEstimateLabel} {formatOmr(gem.estimatedCostsOmr.guideCostOmr)}
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleGemIncluded(gem.id)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          isExcluded
                            ? 'bg-[#F6F2EA] text-[#5C554C] border border-[#1D1B18]/15 dark:bg-[#1B2326] dark:text-[#BDB4A6] dark:border-[#F4EFE6]/15'
                            : 'bg-[#0E4D52]/10 text-[#0E4D52] border border-[#0E4D52]/25 dark:bg-[#146B72]/25 dark:text-[#5DC2C9] dark:border-[#5DC2C9]/35'
                        }`}
                      >
                        {isExcluded ? t.excludeGemBtn : t.includeGemBtn}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* 2. Itemized OMR Budget Breakdown + Guide Comparisons + Affiliate Bookings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Budget Matrix */}
            <div className="lg:col-span-5 bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4">
              <div className="space-y-1 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-4">
                <h3 className="font-display-serif text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                  {isAr ? plan.titleAr : plan.titleEn}
                </h3>
                <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
                  {isAr ? plan.summaryAr : plan.summaryEn}
                </p>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                  {t.breakdownTitle}
                </div>
                {membershipTier !== 'explorer' && (
                  <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-700/50 px-3 py-2 flex items-start gap-2 text-[11px] font-medium text-emerald-950 dark:text-emerald-100">
                    <Sparkles className="w-3.5 h-3.5 text-[#B56E37] dark:text-[#E4B887] shrink-0 mt-0.5" />
                    <span>
                      {membershipTier === 'family'
                        ? plusCopy.plannerBannerFamily
                        : plusCopy.plannerBannerPlus}
                    </span>
                  </div>
                )}
                {(
                  [
                    ['accommodationOmr', effectiveBudgetBreakdown.accommodationOmr],
                    ['fourByFourOmr', effectiveBudgetBreakdown.fourByFourOmr],
                    ['campingGearOmr', effectiveBudgetBreakdown.campingGearOmr],
                    ['tourGuideOmr', effectiveBudgetBreakdown.tourGuideOmr],
                    ['baqalaFoodOmr', effectiveBudgetBreakdown.baqalaFoodOmr],
                    ['activitiesAndEntryOmr', effectiveBudgetBreakdown.activitiesAndEntryOmr],
                  ] as const
                ).map(([key, amount]) => {
                  const pct =
                    effectiveBudgetBreakdown.total > 0
                      ? Math.min(100, Math.round((amount / effectiveBudgetBreakdown.total) * 100))
                      : 0;
                  const rawAmount = effectiveBudgetBreakdown.rawByKey[key];
                  const discRate = effectiveBudgetBreakdown.discountRateByKey[key];
                  const hasDisc = discRate > 0 && rawAmount > amount;
                  return (
                    <div key={key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="text-[#1D1B18] dark:text-[#F4EFE6] flex items-center gap-1.5 flex-wrap">
                          <span>{t.categories[key]}</span>
                          {hasDisc && (
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              -{Math.round(discRate * 100)}%
                            </span>
                          )}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#1D1B18] dark:text-[#F4EFE6] flex items-center gap-1.5 shrink-0">
                          {hasDisc && (
                            <span className="text-[11px] font-normal line-through text-[#8E8477]">
                              {formatOmr(rawAmount)}
                            </span>
                          )}
                          <span className={hasDisc ? 'text-emerald-700 dark:text-emerald-300' : ''}>
                            {formatOmr(amount)} {currency}
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#F6F2EA] dark:bg-[#0D1112] overflow-hidden">
                        <div
                          className="h-full bg-[#0E4D52] dark:bg-[#5DC2C9] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-2">
                {effectiveBudgetBreakdown.memberSavingsOmr > 0 && (
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <span>{plusCopy.plannerSavingsLabel}</span>
                    <span className="font-mono tabular-nums">
                      -{formatOmr(effectiveBudgetBreakdown.memberSavingsOmr)} {currency}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span className="text-[#1D1B18] dark:text-[#F4EFE6]">{t.allocatedTotal}</span>
                  <span className="font-mono tabular-nums text-lg text-[#0E4D52] dark:text-[#5DC2C9]">
                    {formatOmr(effectiveBudgetBreakdown.total)} {currency}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                  <span>
                    {effectiveBudgetBreakdown.difference >= 0 ? t.remainingBuffer : t.overBudgetNote}
                  </span>
                  <span
                    className={`font-mono tabular-nums font-medium ${
                      effectiveBudgetBreakdown.difference >= 0
                        ? 'text-[#0E4D52] dark:text-[#5DC2C9]'
                        : 'text-[#B56E37] dark:text-[#E4B887]'
                    }`}
                  >
                    {formatOmr(Math.abs(effectiveBudgetBreakdown.difference))} {currency}
                  </span>
                </div>
              </div>
            </div>

            {/* Guide Comparisons + Affiliate Resource Bookings */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-6 space-y-4">
                <h3 className="text-base font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                  {t.guideCompareTitle}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {plan.guideComparisons.map((guide) => {
                    const isSelected = activeGuide?.id === guide.id;
                    return (
                      <button
                        key={guide.id}
                        type="button"
                        onClick={() => setSelectedGuideId(guide.id)}
                        className={`text-start p-4 rounded-xl border transition-colors flex flex-col justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? 'border-[#0E4D52] bg-[#0E4D52]/5 dark:border-[#5DC2C9] dark:bg-[#146B72]/20'
                            : 'border-[#1D1B18]/10 bg-[#FBF9F5] hover:bg-[#EFE9DF]/60 dark:border-[#F4EFE6]/12 dark:bg-[#1B2326] dark:hover:bg-[#222C30]'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                            {isAr ? guide.tierNameAr : guide.tierNameEn}
                          </div>
                          <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
                            {isAr ? guide.includesAr : guide.includesEn}
                          </p>
                        </div>
                        <div className="pt-2 border-t border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 flex items-center justify-between gap-2 w-full">
                          <span className="font-mono tabular-nums text-sm font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                            {formatOmr(guide.dailyRateOmr)} {currency}
                            <span className="text-[11px] font-normal text-[#5C554C] dark:text-[#BDB4A6]">
                              {' '}
                              {t.perDay}
                            </span>
                          </span>
                          <span className="text-[11px] font-medium text-[#0E4D52] dark:text-[#5DC2C9]">
                            {isSelected ? t.selectedGuide : t.selectGuide}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-6 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                    {t.affiliateTitle}
                  </h3>
                  <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] mt-0.5">
                    {t.affiliateSubtitle}
                  </p>
                </div>

                <div className="divide-y divide-[#1D1B18]/8 dark:divide-[#F4EFE6]/10">
                  {affiliateResources.map((res) => {
                    const Icon = res.icon;
                    const reserved = isReserved(res.id);
                    return (
                      <div
                        key={res.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#F6F2EA] dark:bg-[#1B2326] flex items-center justify-center text-[#0E4D52] dark:text-[#5DC2C9] shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                              {isAr ? res.titleAr : res.titleEn}
                            </div>
                            <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                              {isAr ? res.subtitleAr : res.subtitleEn}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className="flex items-center gap-1.5">
                            {res.discountPct > 0 && res.priceOmr > 0 && (
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                -{res.discountPct}%
                              </span>
                            )}
                            <span className="font-mono tabular-nums text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                              {formatOmr(res.priceOmr)} {currency}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onAddBookingToPlan({
                                id: res.id,
                                type: 'booking',
                                titleEn: res.titleEn,
                                titleAr: res.titleAr,
                                subtitleEn: res.subtitleEn,
                                subtitleAr: res.subtitleAr,
                                priceOmr: res.priceOmr,
                              })
                            }
                            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                              reserved
                                ? 'bg-[#EFE9DF] text-[#0E4D52] border border-[#0E4D52]/30 dark:bg-[#146B72]/25 dark:text-[#5DC2C9] dark:border-[#5DC2C9]/40'
                                : 'bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white'
                            }`}
                          >
                            {reserved ? <Check className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                            <span>{reserved ? t.addedBookingBtn : t.addBookingBtn}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 3. Day-by-Day / Phased Heat-Aware Schedule */}
          <div className="space-y-3.5">
            <h3 className="font-display-serif text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
              {t.scheduleTitle}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {plan.days.map((day) => (
                <div
                  key={day.dayNumber}
                  className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-4 border-b border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 pb-3">
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-[#B56E37] dark:text-[#E4B887]">
                        {totalDays <= 7
                          ? isAr
                            ? `اليوم ${day.dayNumber}`
                            : `Day ${day.dayNumber}`
                          : isAr
                            ? `المرحلة ${day.dayNumber}`
                            : `Phase ${day.dayNumber}`}{' '}
                        · {isAr ? day.regionAr : day.regionEn}
                      </div>
                      <h4 className="text-base sm:text-lg font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {isAr ? day.themeAr : day.themeEn}
                      </h4>
                      <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                        <span className="text-[#0E4D52] dark:text-[#5DC2C9] font-medium">
                          {isAr ? day.peacefulDaysAr : day.peacefulDaysEn}
                        </span>
                        <span className="mx-1.5">·</span>
                        <span>{isAr ? day.crowdedDaysAr : day.crowdedDaysEn}</span>
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-sm font-semibold text-[#0E4D52] dark:text-[#5DC2C9] shrink-0">
                      {formatOmr(day.estimatedDayCostOmr)} {currency}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {day.activities.map((act, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border space-y-1 ${
                          act.isMiddayShaded
                            ? 'bg-[#0E4D52]/6 border-[#0E4D52]/25 dark:bg-[#146B72]/20 dark:border-[#5DC2C9]/35'
                            : 'bg-[#FBF9F5] border-[#1D1B18]/8 dark:bg-[#1B2326] dark:border-[#F4EFE6]/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono tabular-nums font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                            {act.timeWindow}
                          </span>
                          <span className="font-mono tabular-nums text-[#5C554C] dark:text-[#BDB4A6]">
                            {formatOmr(act.estimatedCostOmr)} {currency}
                          </span>
                        </div>
                        {act.isMiddayShaded && (
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0E4D52] dark:text-[#5DC2C9]">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{t.shadeBadge}</span>
                          </div>
                        )}
                        <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                          {isAr ? act.titleAr : act.titleEn}
                        </div>
                        <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
                          {isAr ? act.descriptionAr : act.descriptionEn}
                        </p>
                        <div className="text-[11px] text-[#8B4E20] dark:text-[#E4B887] pt-0.5">
                          {isAr ? act.heatSafetyNoteAr : act.heatSafetyNoteEn}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 4. Rate My Trip Section */}
          <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 pb-3">
              <div className="space-y-0.5">
                <h3 className="font-display-serif text-xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                  {t.rating.title}
                </h3>
                <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">{t.rating.subtitle}</p>
              </div>
              {existingPlanRating && !ratingEditing && (
                <button
                  type="button"
                  onClick={() => setRatingEditing(true)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 text-xs font-medium text-[#1D1B18] dark:text-[#F4EFE6] hover:bg-[#F6F2EA] dark:hover:bg-[#1B2326] self-start sm:self-auto cursor-pointer"
                >
                  {t.rating.editBtn}
                </button>
              )}
            </div>

            {existingPlanRating && !ratingEditing ? (
              <div className="p-3.5 rounded-xl bg-[#0E4D52]/6 dark:bg-[#146B72]/20 border border-[#0E4D52]/20 dark:border-[#5DC2C9]/30 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t.rating.savedBadge}</span>
                  </div>
                  <div className="flex items-center gap-0.5" aria-label={`${existingPlanRating.rating} / 5`}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-4 h-4 ${
                          s <= existingPlanRating.rating
                            ? 'text-[#B56E37] fill-[#B56E37] dark:text-[#E4B887] dark:fill-[#E4B887]'
                            : 'text-[#1D1B18]/20 dark:text-[#F4EFE6]/20'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {existingPlanRating.comment && (
                  <p className="text-xs text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-relaxed">
                    “{existingPlanRating.comment}”
                  </p>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmitTripRating} className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    className="flex items-center gap-1"
                    onMouseLeave={() => setHoverStars(0)}
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (hoverStars || ratingStars);
                      return (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHoverStars(star)}
                          onClick={() => {
                            setRatingStars(star);
                            setRatingError(null);
                          }}
                          aria-label={`${star} / 5 — ${t.rating.starLabels[star - 1]}`}
                          aria-pressed={ratingStars === star}
                          className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl hover:bg-[#F6F2EA] dark:hover:bg-[#1B2326] transition-transform active:scale-95 cursor-pointer"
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
                  {(hoverStars || ratingStars) > 0 && (
                    <span className="text-xs font-semibold text-[#8B4E20] dark:text-[#E4B887]">
                      {t.rating.starLabels[(hoverStars || ratingStars) - 1]}
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    type="text"
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder={t.rating.commentPlaceholder}
                    className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-[#1D1B18]/15 bg-[#FBF9F5] text-xs sm:text-sm text-[#1D1B18] placeholder:text-[#5C554C]/70 focus:outline-none focus:ring-2 focus:ring-[#0E4D52] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6] dark:placeholder:text-[#BDB4A6]/60 dark:focus:ring-[#5DC2C9]"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5 fill-current text-[#E4B887]" />
                    <span>
                      {existingPlanRating ? t.rating.updateBtn : t.rating.submitBtn}
                    </span>
                  </button>
                </div>

                {ratingError && (
                  <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                    {ratingError}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
