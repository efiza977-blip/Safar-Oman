import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ShoppingBag,
  Check,
  BookOpen,
  X,
  MapPin,
  Bookmark,
  MessageCircle,
  ShieldCheck,
  Truck,
  Store,
  CheckCircle2,
  Send,
  Sparkles,
} from 'lucide-react';
import type {
  Language,
  MembershipTier,
  RiyadaCardStatus,
  SmePartnerApplication,
  SmePartnerCraftCategory,
  SmeProduct,
} from '../types';
import { UI_COPY } from '../i18n/translations';
import {
  appendSmePartnerApplication,
  getSmeDiscountRate,
  readCachedSmeCatalog,
  readSmePartnerApplications,
} from '../utils/offlineStorage';
import { ImageWithFallback } from './ImageWithFallback';

interface MarketplaceTabProps {
  lang: Language;
  isOffline?: boolean;
  membershipTier: MembershipTier;
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  focusedProductId: string | null;
  onClearFocusedProduct: () => void;
  onAddSmeToPlan: (
    product: SmeProduct,
    fulfillmentOption?: { en: string; ar: string }
  ) => void;
}

function formatOmr(val: number): string {
  return val.toFixed(3);
}

function getEffectivePrice(priceOmr: number, discountRate: number): number {
  return Number((priceOmr * (1 - discountRate)).toFixed(3));
}

function buildArtisanWhatsAppUrl(
  product: SmeProduct,
  lang: Language,
  effectivePriceOmr: number,
  selectedOptionEn?: string,
  selectedOptionAr?: string
): string {
  const phone = (product.whatsappPhone || '96891234001').replace(/\D/g, '');
  const optionEn = selectedOptionEn || product.pickupDeliveryOptionsEn[0] || '';
  const optionAr = selectedOptionAr || product.pickupDeliveryOptionsAr[0] || '';
  const message =
    lang === 'ar'
      ? `مرحباً ${product.artisanAr}، أتواصل معكم عبر سفر عُمان لحجز "${product.nameAr}" (${formatOmr(effectivePriceOmr)} ر.ع) — خيار الاستلام/التوصيل المفضل: ${optionAr}.`
      : `Salam ${product.artisanEn}, I found "${product.nameEn}" (${formatOmr(effectivePriceOmr)} OMR) on Safar Oman and would like to reserve it (${optionEn}).`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function MarketplaceTab({
  lang,
  isOffline = false,
  membershipTier,
  wishlistIds,
  onToggleWishlist,
  focusedProductId,
  onClearFocusedProduct,
  onAddSmeToPlan,
}: MarketplaceTabProps) {
  const t = UI_COPY[lang].marketplace;
  const plusCopy = UI_COPY[lang].safarPlus;
  const currency = UI_COPY[lang].currency;
  const isAr = lang === 'ar';
  const discountRate = getSmeDiscountRate(membershipTier);
  const hasMemberDiscount = discountRate > 0;

  const smeCatalog = useMemo(() => readCachedSmeCatalog(), []);

  const [categoryFilter, setCategoryFilter] = useState<
    'all' | 'botanicals' | 'pottery' | 'culinary' | 'wishlist'
  >('all');
  const [selectedDeliveryIdxById, setSelectedDeliveryIdxById] = useState<Record<string, number>>(
    {}
  );
  const [storyProduct, setStoryProduct] = useState<SmeProduct | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

  // Partner With Us (Omani SMEs) Onboarding Modal State
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [villageWilayat, setVillageWilayat] = useState('');
  const [craftCategory, setCraftCategory] = useState<SmePartnerCraftCategory>('botanicals');
  const [riyadaStatus, setRiyadaStatus] = useState<RiyadaCardStatus>('active_riyada');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [partnerNotes, setPartnerNotes] = useState('');
  const [partnerError, setPartnerError] = useState<string | null>(null);
  const [submittingPartner, setSubmittingPartner] = useState(false);
  const [submittedPartnerApp, setSubmittedPartnerApp] = useState<SmePartnerApplication | null>(null);
  const [partnerApplications, setPartnerApplications] = useState<SmePartnerApplication[]>(() =>
    readSmePartnerApplications()
  );

  useEffect(() => {
    if (focusedProductId) {
      const found = smeCatalog.find((p) => p.id === focusedProductId);
      if (found) {
        setCategoryFilter('all');
        setStoryProduct(found);
      }
      onClearFocusedProduct();
    }
  }, [focusedProductId, onClearFocusedProduct, smeCatalog]);

  const filteredProducts =
    categoryFilter === 'all'
      ? smeCatalog
      : categoryFilter === 'wishlist'
        ? smeCatalog.filter((p) => wishlistIds.includes(p.id))
        : smeCatalog.filter((p) => p.category === categoryFilter);

  const getSelectedOptionIndex = (product: SmeProduct): number => {
    const idx = selectedDeliveryIdxById[product.id] ?? 0;
    return idx >= 0 && idx < product.pickupDeliveryOptionsEn.length ? idx : 0;
  };

  const handleAdd = (product: SmeProduct) => {
    const idx = getSelectedOptionIndex(product);
    const fulfillmentOption = {
      en: product.pickupDeliveryOptionsEn[idx] ?? product.pickupDeliveryOptionsEn[0] ?? '',
      ar: product.pickupDeliveryOptionsAr[idx] ?? product.pickupDeliveryOptionsAr[0] ?? '',
    };
    onAddSmeToPlan(product, fulfillmentOption);
    setRecentlyAddedId(product.id);
    setTimeout(() => {
      setRecentlyAddedId((prev) => (prev === product.id ? null : prev));
    }, 1800);
  };

  const handlePartnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedBiz = businessName.trim();
    const trimmedVillage = villageWilayat.trim();
    const trimmedWa = whatsappNumber.trim();

    if (!trimmedBiz || !trimmedVillage || !trimmedWa) {
      setPartnerError(t.partnerModal.validationError);
      return;
    }

    setPartnerError(null);
    setSubmittingPartner(true);

    let synced = false;
    let appId = `SME-OM-${Math.floor(1000 + Math.random() * 9000)}`;
    let submittedAt = new Date().toISOString();

    if (!isOffline) {
      try {
        const res = await fetch('/api/sme-partner', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessName: trimmedBiz,
            villageWilayat: trimmedVillage,
            craftCategory,
            riyadaStatus,
            whatsappNumber: trimmedWa,
            notes: partnerNotes.trim(),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            application?: { id: string; submittedAt: string };
          };
          if (data.application?.id) appId = data.application.id;
          if (data.application?.submittedAt) submittedAt = data.application.submittedAt;
          synced = true;
        }
      } catch {
        synced = false;
      }
    }

    const entry: SmePartnerApplication = {
      id: appId,
      businessName: trimmedBiz,
      villageWilayat: trimmedVillage,
      craftCategory,
      riyadaStatus,
      whatsappNumber: trimmedWa,
      notes: partnerNotes.trim(),
      submittedAt,
      synced,
    };

    const updated = appendSmePartnerApplication(entry);
    setPartnerApplications(updated);
    setSubmittedPartnerApp(entry);
    setSubmittingPartner(false);
    setBusinessName('');
    setVillageWilayat('');
    setWhatsappNumber('');
    setPartnerNotes('');
  };

  const resetPartnerModal = () => {
    setPartnerError(null);
    setSubmittedPartnerApp(null);
    setPartnerModalOpen(true);
  };

  return (
    <section aria-labelledby="marketplace-heading" className="space-y-5">
      {/* Header Strip + Partner With Us (Omani SMEs) Onboarding CTA */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>{t.trustSummary}</span>
          </div>
          <h2
            id="marketplace-heading"
            className="font-display-serif text-2xl sm:text-3xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6] tracking-tight"
          >
            {t.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
            {t.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={resetPartnerModal}
          className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#B56E37]/40 bg-[#B56E37]/10 hover:bg-[#B56E37]/18 text-[#8B4E20] dark:border-[#E4B887]/40 dark:bg-[#B56E37]/20 dark:hover:bg-[#B56E37]/30 dark:text-[#E4B887] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Store className="w-4 h-4 shrink-0" />
          <span>{t.partnerWithUsBtn}</span>
        </button>
      </div>

      {/* Active Member Discount Banner */}
      {hasMemberDiscount && (
        <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-700/50 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-emerald-950 dark:text-emerald-100">
          <Sparkles className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887] shrink-0" />
          <span>
            {membershipTier === 'family' ? plusCopy.smeBannerFamily : plusCopy.smeBannerPlus}
          </span>
        </div>
      )}

      {/* Category Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EBE3D5]/70 dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12">
          {(['all', 'botanicals', 'pottery', 'culinary'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white text-[#0E4D52] dark:bg-[#146B72] dark:text-white shadow-xs font-semibold'
                  : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
              }`}
            >
              {t.filters[cat]}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCategoryFilter('wishlist')}
            className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              categoryFilter === 'wishlist'
                ? 'bg-white text-[#0E4D52] dark:bg-[#146B72] dark:text-white shadow-xs font-semibold'
                : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 text-[#B56E37] dark:text-[#E4B887]" />
            <span>
              {t.wishlistFilter} (<span className="font-mono tabular-nums">{wishlistIds.length}</span>)
            </span>
          </button>
        </div>
      </div>

      {/* 3-Column Storefront Grid */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#151C1E] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-8 text-center space-y-2">
          <Bookmark className="w-7 h-7 mx-auto text-[#B56E37]/70 dark:text-[#E4B887]/80" />
          <p className="text-sm text-[#5C554C] dark:text-[#BDB4A6]">{t.wishlistEmpty}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProducts.map((product) => {
            const isAdded = recentlyAddedId === product.id;
            const isWishlisted = wishlistIds.includes(product.id);
            const optionIdx = getSelectedOptionIndex(product);
            const selectedOptionEn = product.pickupDeliveryOptionsEn[optionIdx] ?? '';
            const selectedOptionAr = product.pickupDeliveryOptionsAr[optionIdx] ?? '';
            const effectivePrice = getEffectivePrice(product.priceOmr, discountRate);
            const whatsappHref = buildArtisanWhatsAppUrl(
              product,
              lang,
              effectivePrice,
              selectedOptionEn,
              selectedOptionAr
            );

            return (
              <article
                key={product.id}
                className="group bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  {/* Warm Artisan Heritage Photo + Verified Omani SME Badge */}
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F6F2EA] dark:bg-[#1B2326] relative">
                    <ImageWithFallback
                      src={product.imageUrl}
                      alt={isAr ? product.nameAr : product.nameEn}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-x-0 top-0 p-3 flex items-start justify-between gap-2 bg-gradient-to-b from-black/45 via-black/15 to-transparent">
                      {product.riyadaVerified && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0E4D52]/92 text-white text-[11px] font-semibold tracking-tight backdrop-blur-xs">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                          <span>{t.verifiedBadge}</span>
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product.id)}
                        aria-pressed={isWishlisted}
                        aria-label={isWishlisted ? t.savedWishlistBtn : t.saveWishlistBtn}
                        className={`min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-xs ${
                          isWishlisted
                            ? 'bg-[#B56E37] text-white'
                            : 'bg-black/45 hover:bg-black/65 text-white'
                        }`}
                      >
                        <Bookmark
                          className="w-3 h-3"
                          fill={isWishlisted ? 'currentColor' : 'none'}
                        />
                        <span>{isWishlisted ? t.savedWishlistBtn : t.saveWishlistBtn}</span>
                      </button>
                    </div>
                  </div>

                  {/* Artisan Workshop, Village, Title, Price & 2-Sentence Craft Story */}
                  <div className="p-4 sm:p-5 space-y-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#8B4E20] dark:text-[#E4B887]">
                          {isAr ? product.artisanAr : product.artisanEn}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                          <MapPin className="w-3 h-3 text-[#0E4D52] dark:text-[#5DC2C9] shrink-0" />
                          <span>{isAr ? product.villageAr : product.villageEn}</span>
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-3 pt-0.5">
                        <h3 className="text-base font-semibold text-[#1D1B18] dark:text-[#F4EFE6] leading-snug">
                          {isAr ? product.nameAr : product.nameEn}
                        </h3>
                        <div className="text-end shrink-0">
                          {hasMemberDiscount ? (
                            <div className="space-y-0.5">
                              <div className="font-mono tabular-nums text-[11px] line-through text-[#8E8477] dark:text-[#968E82]">
                                {formatOmr(product.priceOmr)} {currency}
                              </div>
                              <div className="font-mono tabular-nums text-base font-bold text-emerald-700 dark:text-emerald-300">
                                {formatOmr(effectivePrice)} {currency}
                              </div>
                              <div className="text-[10px] font-semibold text-[#B56E37] dark:text-[#E4B887]">
                                {plusCopy.smeDiscountTag}
                              </div>
                            </div>
                          ) : (
                            <div className="font-mono tabular-nums text-base font-bold text-[#0E4D52] dark:text-[#5DC2C9]">
                              {formatOmr(product.priceOmr)} {currency}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="text-[11px] text-[#6B6257] dark:text-[#A49B8D]">
                        {isAr ? product.unitAr : product.unitEn} ·{' '}
                        {isAr ? product.categoryLabelAr : product.categoryLabelEn}
                      </div>
                    </div>

                    {/* 2-Sentence Craft Story directly visible */}
                    <p className="text-xs text-[#4A433B] dark:text-[#C5BCB0] leading-relaxed">
                      {isAr ? product.storyAr : product.storyEn}
                    </p>

                    {/* Pre-Arrival Pickup / Delivery Options */}
                    <div className="rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/10 p-2.5 space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        <Truck className="w-3.5 h-3.5 text-[#0E4D52] dark:text-[#5DC2C9] shrink-0" />
                        <span>{t.pickupDeliveryLabel}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {(isAr
                          ? product.pickupDeliveryOptionsAr
                          : product.pickupDeliveryOptionsEn
                        ).map((optLabel, idx) => {
                          const selected = optionIdx === idx;
                          return (
                            <button
                              key={optLabel}
                              type="button"
                              onClick={() =>
                                setSelectedDeliveryIdxById((prev) => ({
                                  ...prev,
                                  [product.id]: idx,
                                }))
                              }
                              className={`text-start px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                                selected
                                  ? 'bg-[#0E4D52]/10 border-[#0E4D52]/40 text-[#0E4D52] dark:bg-[#146B72]/30 dark:border-[#5DC2C9]/45 dark:text-[#9BE2E6] font-semibold'
                                  : 'bg-white border-[#1D1B18]/10 text-[#5C554C] hover:text-[#1D1B18] dark:bg-[#151C1E] dark:border-[#F4EFE6]/10 dark:text-[#BDB4A6]'
                              }`}
                            >
                              <span className="truncate">{optLabel}</span>
                              {selected && <Check className="w-3 h-3 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Actions: Reserve to Trip Plan + Craft Method + Message Artisan on WhatsApp */}
                <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-3 border-t border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAdd(product)}
                      className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isAdded ? (
                        <Check className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{isAdded ? t.addedFeedback : t.addToPlan}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStoryProduct(product)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 text-xs font-medium text-[#1D1B18] dark:text-[#F4EFE6] hover:bg-[#F6F2EA] dark:hover:bg-[#1B2326] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#B56E37] dark:text-[#E4B887]" />
                      <span>{t.inspectStory}</span>
                    </button>
                  </div>

                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-xl border border-emerald-700/30 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 dark:border-emerald-600/40 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 dark:text-emerald-200 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                    <span>{t.chatWhatsappBtn}</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Artisan Craft Inspection Modal */}
      {storyProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="artisan-story-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70 backdrop-blur-xs"
          onClick={() => setStoryProduct(null)}
        >
          <div
            className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/15 max-w-2xl w-full overflow-hidden shadow-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-5 bg-[#F6F2EA] dark:bg-[#1B2326] aspect-[4/3] md:aspect-auto relative">
                <ImageWithFallback
                  src={storyProduct.imageUrl}
                  alt={isAr ? storyProduct.nameAr : storyProduct.nameEn}
                  className="w-full h-full object-cover"
                />
                {storyProduct.riyadaVerified && (
                  <span className="absolute top-3 start-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0E4D52]/92 text-white text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{t.verifiedBadge}</span>
                  </span>
                )}
              </div>

              <div className="md:col-span-7 p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#B56E37] dark:text-[#E4B887] font-semibold">
                      {isAr ? storyProduct.artisanAr : storyProduct.artisanEn}
                    </div>
                    <h3
                      id="artisan-story-title"
                      className="font-display-serif text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6] mt-0.5"
                    >
                      {isAr ? storyProduct.nameAr : storyProduct.nameEn}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStoryProduct(null)}
                    aria-label={t.closeModal}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/15 text-[#5C554C] dark:text-[#BDB4A6] hover:bg-[#F6F2EA] dark:hover:bg-[#1B2326] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0E4D52] dark:text-[#5DC2C9]" />
                    <span>{isAr ? storyProduct.villageAr : storyProduct.villageEn}</span>
                  </span>
                  <span>·</span>
                  <span>
                    {isAr ? storyProduct.harvestMethodAr : storyProduct.harvestMethodEn}
                  </span>
                </div>

                <p className="text-sm text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-relaxed">
                  {isAr ? storyProduct.storyAr : storyProduct.storyEn}
                </p>

                <div className="rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/10 p-3 space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                    <Truck className="w-3.5 h-3.5 text-[#0E4D52] dark:text-[#5DC2C9]" />
                    <span>{t.pickupDeliveryLabel}</span>
                  </div>
                  <ul className="text-xs text-[#5C554C] dark:text-[#BDB4A6] space-y-1">
                    {(isAr
                      ? storyProduct.pickupDeliveryOptionsAr
                      : storyProduct.pickupDeliveryOptionsEn
                    ).map((opt) => (
                      <li key={opt} className="flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-[#0E4D52] dark:text-[#5DC2C9] shrink-0" />
                        <span>{opt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      {hasMemberDiscount ? (
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <span className="font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-300">
                            {formatOmr(getEffectivePrice(storyProduct.priceOmr, discountRate))}{' '}
                            {currency}
                          </span>
                          <span className="font-mono tabular-nums text-xs line-through text-[#8E8477]">
                            {formatOmr(storyProduct.priceOmr)} {currency}
                          </span>
                          <span className="text-[11px] font-semibold text-[#B56E37] dark:text-[#E4B887]">
                            ({plusCopy.smeDiscountTag})
                          </span>
                        </div>
                      ) : (
                        <div className="font-mono tabular-nums text-lg font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                          {formatOmr(storyProduct.priceOmr)} {currency}
                        </div>
                      )}
                      <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6]">
                        {isAr ? storyProduct.unitAr : storyProduct.unitEn}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(storyProduct.id)}
                        aria-pressed={wishlistIds.includes(storyProduct.id)}
                        className={`min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          wishlistIds.includes(storyProduct.id)
                            ? 'bg-[#B56E37]/12 border-[#B56E37]/40 text-[#8B4E20] dark:bg-[#B56E37]/25 dark:border-[#E4B887]/40 dark:text-[#E4B887]'
                            : 'bg-[#FBF9F5] border-[#1D1B18]/15 text-[#1D1B18] hover:bg-[#EFE9DF] dark:bg-[#1B2326] dark:border-[#F4EFE6]/15 dark:text-[#F4EFE6] dark:hover:bg-[#222C30]'
                        }`}
                      >
                        <Bookmark
                          className="w-3.5 h-3.5"
                          fill={wishlistIds.includes(storyProduct.id) ? 'currentColor' : 'none'}
                        />
                        <span>
                          {wishlistIds.includes(storyProduct.id)
                            ? t.savedWishlistBtn
                            : t.saveWishlistBtn}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          handleAdd(storyProduct);
                          setStoryProduct(null);
                        }}
                        className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>{t.addToPlan}</span>
                      </button>
                    </div>
                  </div>

                  <a
                    href={buildArtisanWhatsAppUrl(
                      storyProduct,
                      lang,
                      getEffectivePrice(storyProduct.priceOmr, discountRate)
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-emerald-700/30 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 dark:border-emerald-600/40 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 dark:text-emerald-200 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                    <span>{t.chatWhatsappBtn}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Partner With Us (Omani SMEs) Vendor Onboarding Modal */}
      {partnerModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sme-partner-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => setPartnerModalOpen(false)}
        >
          <div
            className="bg-[#FBF9F5] dark:bg-[#13191B] rounded-2xl border border-[#1D1B18]/12 dark:border-[#F4EFE6]/15 max-w-xl w-full shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#B56E37] dark:text-[#E4B887]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t.verifiedBadge}</span>
                </div>
                <h3
                  id="sme-partner-modal-title"
                  className="font-display-serif text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
                >
                  {t.partnerModal.title}
                </h3>
                <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
                  {t.partnerModal.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPartnerModalOpen(false)}
                aria-label={t.partnerModal.cancelBtn}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl border border-[#1D1B18]/12 dark:border-[#F4EFE6]/15 text-[#5C554C] dark:text-[#BDB4A6] hover:bg-[#EFE9DF] dark:hover:bg-[#1B2326] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {submittedPartnerApp ? (
                <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-700/50 p-5 space-y-3 text-center">
                  <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-700 dark:text-emerald-400" />
                  <h4 className="font-display-serif text-xl font-semibold text-emerald-950 dark:text-emerald-100">
                    {t.partnerModal.successTitle}
                  </h4>
                  <p className="text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 leading-relaxed">
                    {t.partnerModal.successBody}
                  </p>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#151C1E] border border-emerald-200 dark:border-emerald-800/60 text-xs">
                    <span className="text-[#5C554C] dark:text-[#BDB4A6]">
                      {t.partnerModal.refLabel}:
                    </span>
                    <span className="font-mono font-bold text-[#0E4D52] dark:text-[#5DC2C9]">
                      #{submittedPartnerApp.id}
                    </span>
                  </div>
                  {!submittedPartnerApp.synced && (
                    <p className="text-[11px] text-amber-800 dark:text-amber-300">
                      {t.partnerModal.offlineNote}
                    </p>
                  )}
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSubmittedPartnerApp(null)}
                      className="min-h-[38px] px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] text-white text-xs font-semibold cursor-pointer"
                    >
                      {t.partnerModal.submitAnotherBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPartnerModalOpen(false)}
                      className="min-h-[38px] px-4 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 text-xs font-medium text-[#1D1B18] dark:text-[#F4EFE6] cursor-pointer"
                    >
                      {t.partnerModal.cancelBtn}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handlePartnerSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {t.partnerModal.businessNameLabel} *
                      </span>
                      <input
                        type="text"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder={t.partnerModal.businessNamePlaceholder}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-white dark:bg-[#1B2326] text-sm text-[#1D1B18] dark:text-[#F4EFE6] placeholder:text-[#8E8477]"
                      />
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {t.partnerModal.villageLabel} *
                      </span>
                      <input
                        type="text"
                        value={villageWilayat}
                        onChange={(e) => setVillageWilayat(e.target.value)}
                        placeholder={t.partnerModal.villagePlaceholder}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-white dark:bg-[#1B2326] text-sm text-[#1D1B18] dark:text-[#F4EFE6] placeholder:text-[#8E8477]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {t.partnerModal.craftCategoryLabel}
                      </span>
                      <select
                        value={craftCategory}
                        onChange={(e) =>
                          setCraftCategory(e.target.value as SmePartnerCraftCategory)
                        }
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-white dark:bg-[#1B2326] text-sm text-[#1D1B18] dark:text-[#F4EFE6]"
                      >
                        <option value="botanicals">
                          {t.partnerModal.craftCategories.botanicals}
                        </option>
                        <option value="pottery">{t.partnerModal.craftCategories.pottery}</option>
                        <option value="culinary">{t.partnerModal.craftCategories.culinary}</option>
                        <option value="textiles">{t.partnerModal.craftCategories.textiles}</option>
                        <option value="frankincense">
                          {t.partnerModal.craftCategories.frankincense}
                        </option>
                      </select>
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                        {t.partnerModal.riyadaStatusLabel}
                      </span>
                      <select
                        value={riyadaStatus}
                        onChange={(e) => setRiyadaStatus(e.target.value as RiyadaCardStatus)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-white dark:bg-[#1B2326] text-sm text-[#1D1B18] dark:text-[#F4EFE6]"
                      >
                        <option value="active_riyada">
                          {t.partnerModal.riyadaStatuses.active_riyada}
                        </option>
                        <option value="in_progress">
                          {t.partnerModal.riyadaStatuses.in_progress}
                        </option>
                        <option value="craft_permit">
                          {t.partnerModal.riyadaStatuses.craft_permit}
                        </option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                      {t.partnerModal.whatsappLabel} *
                    </span>
                    <input
                      type="tel"
                      dir="ltr"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder={t.partnerModal.whatsappPlaceholder}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-white dark:bg-[#1B2326] text-sm font-mono text-[#1D1B18] dark:text-[#F4EFE6] placeholder:text-[#8E8477]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                      {t.partnerModal.notesLabel}
                    </span>
                    <textarea
                      rows={2}
                      value={partnerNotes}
                      onChange={(e) => setPartnerNotes(e.target.value)}
                      placeholder={t.partnerModal.notesPlaceholder}
                      className="w-full px-3 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 bg-white dark:bg-[#1B2326] text-sm text-[#1D1B18] dark:text-[#F4EFE6] placeholder:text-[#8E8477]"
                    />
                  </label>

                  {partnerError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
                    >
                      {partnerError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPartnerModalOpen(false)}
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 text-xs font-medium text-[#1D1B18] dark:text-[#F4EFE6] hover:bg-[#EFE9DF] dark:hover:bg-[#1B2326] cursor-pointer"
                    >
                      {t.partnerModal.cancelBtn}
                    </button>
                    <button
                      type="submit"
                      disabled={submittingPartner}
                      className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs sm:text-sm font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {submittingPartner
                          ? t.partnerModal.submittingBtn
                          : t.partnerModal.submitBtn}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* Recent Device-Submitted Partner Applications */}
              {partnerApplications.length > 0 && (
                <div className="pt-4 border-t border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-2.5">
                  <h4 className="text-xs font-semibold text-[#5C554C] dark:text-[#BDB4A6]">
                    {t.partnerModal.recentTitle} ({partnerApplications.length})
                  </h4>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {partnerApplications.slice(0, 4).map((app) => (
                      <div
                        key={app.id}
                        className="rounded-xl bg-white dark:bg-[#151C1E] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/10 px-3 py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#1D1B18] dark:text-[#F4EFE6] truncate">
                            {app.businessName}
                          </div>
                          <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6] truncate">
                            {app.villageWilayat} ·{' '}
                            {t.partnerModal.riyadaStatuses[app.riyadaStatus]}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-[#0E4D52] dark:text-[#5DC2C9] shrink-0">
                          #{app.id}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
