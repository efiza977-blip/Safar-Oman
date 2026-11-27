import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  Sparkles,
  Languages,
  ShoppingBag,
  ArrowUpRight,
  AlertTriangle,
  Check,
  X,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import type { Language, ScanAnalysisResult, SmeProduct } from '../types';
import { SAMPLE_HALWA_URL, SME_PRODUCTS } from '../data/omanData';
import { UI_COPY } from '../i18n/translations';
import {
  incrementScanCount,
  readCachedLastScan,
  saveLastScanCache,
} from '../utils/offlineStorage';
import { ImageWithFallback } from './ImageWithFallback';
import { OfflineCheatSheetPanel } from './OfflineCheatSheetPanel';

interface ScannerTabProps {
  lang: Language;
  isOffline: boolean;
  onAddSmeToPlan: (product: SmeProduct) => void;
  onOpenMarketplaceProduct: (productId: string) => void;
}

function formatOmr(val: number): string {
  return val.toFixed(3);
}

export function ScannerTab({
  lang,
  isOffline,
  onAddSmeToPlan,
  onOpenMarketplaceProduct,
}: ScannerTabProps) {
  const t = UI_COPY[lang].scanner;
  const currency = UI_COPY[lang].currency;
  const isAr = lang === 'ar';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const cachedScan = readCachedLastScan();
  const [previewUrl, setPreviewUrl] = useState<string | null>(() => cachedScan?.previewUrl ?? null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ScanAnalysisResult | null>(() => cachedScan?.result ?? null);
  const [isFromOfflineCache, setIsFromOfflineCache] = useState<boolean>(() => Boolean(cachedScan?.result));
  const [addedFeedback, setAddedFeedback] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const analyzeImageBase64 = async (base64DataUrl: string, mimeType: string) => {
    if (isOffline) return;
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    setIsFromOfflineCache(false);
    setAddedFeedback(false);
    setPreviewUrl(base64DataUrl);

    try {
      const response = await fetch('/api/scan-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64DataUrl,
          mimeType,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Unable to analyze image.');
      }
      const nextResult = data.result as ScanAnalysisResult;
      setResult(nextResult);
      saveLastScanCache({
        result: nextResult,
        previewUrl: base64DataUrl,
        savedAt: new Date().toISOString(),
      });
      incrementScanCount();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to analyze image.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        analyzeImageBase64(reader.result, file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleStartCamera = async () => {
    if (isOffline) return;
    setCameraError(null);
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t.errorCamera);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError(t.errorCamera);
    }
  };

  const handleCapturePhoto = () => {
    if (isOffline || !videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();
    analyzeImageBase64(dataUrl, 'image/jpeg');
  };

  const handleSampleDemo = async () => {
    if (isOffline) return;
    stopCamera();
    setCameraError(null);
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    setIsFromOfflineCache(false);
    setPreviewUrl(SAMPLE_HALWA_URL);
    try {
      const imgResp = await fetch(SAMPLE_HALWA_URL);
      const blob = await imgResp.blob();
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read sample image.'));
        reader.readAsDataURL(blob);
      });
      await analyzeImageBase64(base64, blob.type || 'image/jpeg');
    } catch (err) {
      setLoading(false);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load sample product.');
    }
  };

  const matchedSme = result
    ? SME_PRODUCTS.find((p) => p.id === result.recommendedSmeId) ?? SME_PRODUCTS[4]
    : null;

  return (
    <section aria-labelledby="scanner-heading" className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-4">
        <div className="max-w-2xl space-y-1">
          <h2
            id="scanner-heading"
            className="font-display-serif text-2xl sm:text-3xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6] tracking-tight"
          >
            {t.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
            {t.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading || isOffline}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{t.uploadBtn}</span>
          </button>

          <button
            type="button"
            onClick={cameraOpen ? stopCamera : handleStartCamera}
            disabled={loading || isOffline}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#1D1B18]/15 bg-white hover:bg-[#EFE9DF] text-[#1D1B18] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:hover:bg-[#222C30] dark:text-[#F4EFE6] text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Camera className="w-4 h-4 text-[#0E4D52] dark:text-[#5DC2C9]" />
            <span>{cameraOpen ? t.cancelCameraBtn : t.cameraBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleSampleDemo}
            disabled={loading || isOffline}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#B56E37]/35 bg-[#B56E37]/10 hover:bg-[#B56E37]/20 text-[#8B4E20] dark:border-[#E4B887]/35 dark:bg-[#B56E37]/20 dark:hover:bg-[#B56E37]/30 dark:text-[#E4B887] text-sm font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t.demoBtn}</span>
          </button>
        </div>
      </div>

      {isOffline && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-amber-50 border border-amber-300 dark:bg-amber-950/50 dark:border-amber-700/50 text-xs sm:text-sm text-amber-950 dark:text-amber-100">
          <WifiOff className="w-4 h-4 shrink-0 text-amber-800 dark:text-amber-300" />
          <span>{t.offlineDisabledNote}</span>
        </div>
      )}

      {cameraError && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-[#B56E37]/10 border border-[#B56E37]/30 dark:bg-[#B56E37]/20 dark:border-[#E4B887]/35 text-sm text-[#7A441B] dark:text-[#E4B887]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{cameraError}</span>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Capture / Preview Frame */}
        <div className="lg:col-span-5 bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-4 space-y-3">
          {cameraOpen ? (
            <div className="space-y-3">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#1D1B18]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>{t.captureBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-[#1D1B18]/15 text-[#5C554C] hover:bg-[#F6F2EA] dark:border-[#F4EFE6]/15 dark:text-[#BDB4A6] dark:hover:bg-[#1B2326] cursor-pointer"
                  aria-label={t.cancelCameraBtn}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : previewUrl ? (
            <div className="space-y-3">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F6F2EA] dark:bg-[#1B2326]">
                <ImageWithFallback
                  src={previewUrl}
                  alt={result ? (isAr ? result.productNameAr : result.productNameEn) : 'Scanned product'}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                <span>{result ? (isAr ? result.categoryAr : result.categoryEn) : t.detectedLabel}</span>
                {!isOffline && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 font-medium text-[#0E4D52] dark:text-[#5DC2C9] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.retryBtn}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="aspect-[4/3] rounded-xl border border-dashed border-[#1D1B18]/20 dark:border-[#F4EFE6]/20 bg-[#FBF9F5] dark:bg-[#1B2326] flex flex-col items-center justify-center p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#0E4D52]/10 dark:bg-[#5DC2C9]/15 flex items-center justify-center text-[#0E4D52] dark:text-[#5DC2C9]">
                <Camera className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                {t.emptyTitle}
              </h3>
              <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] max-w-xs leading-relaxed">
                {t.emptyDesc}
              </p>
            </div>
          )}
        </div>

        {/* Right: AI Analysis Report */}
        <div className="lg:col-span-7 space-y-4">
          {loading && (
            <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-6 flex flex-col items-center justify-center text-center space-y-3 min-h-[260px]">
              <div className="w-10 h-10 rounded-full border-2 border-[#0E4D52]/20 dark:border-[#5DC2C9]/20 border-t-[#0E4D52] dark:border-t-[#5DC2C9] animate-spin" />
              <p className="text-sm font-medium text-[#1D1B18] dark:text-[#F4EFE6]">
                {t.analyzing}
              </p>
            </div>
          )}

          {errorMsg && !loading && (
            <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-red-300 dark:border-red-700/60 p-5 space-y-3">
              <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-semibold text-sm">
                <AlertTriangle className="w-4 h-4" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={handleSampleDemo}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-sm font-medium cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t.demoBtn}</span>
              </button>
            </div>
          )}

          {!loading && !errorMsg && !result && (
            <div className="bg-[#EFE9DF]/60 dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#0E4D52] dark:text-[#5DC2C9]">
                <Languages className="w-4 h-4" />
                <span>{t.detectedLabel}</span>
              </div>
              <h3 className="font-display-serif text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                {t.emptyTitle}
              </h3>
              <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
                {t.emptyDesc}
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  disabled={isOffline}
                  onClick={handleSampleDemo}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{t.demoBtn}</span>
                </button>
              </div>
            </div>
          )}

          {result && !loading && (
            <div className="bg-white dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 p-5 space-y-4">
              {/* Product Title & Price Summary */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12">
                <div className="space-y-1">
                  <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                    {isAr ? result.categoryAr : result.categoryEn}
                    <span className="mx-2">·</span>
                    <span>{isAr ? result.productNameEn : result.productNameAr}</span>
                    {isFromOfflineCache && (
                      <>
                        <span className="mx-2">·</span>
                        <span className="text-[#8B4E20] dark:text-[#E4B887] font-medium">
                          {t.cachedScanBadge}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display-serif text-2xl sm:text-3xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                    {isAr ? result.productNameAr : result.productNameEn}
                  </h3>
                </div>

                <div className="sm:text-end shrink-0">
                  <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                    {t.fairPriceTitle}
                  </div>
                  <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    {formatOmr(result.estimatedFairPriceOmrMin)} – {formatOmr(result.estimatedFairPriceOmrMax)}{' '}
                    <span className="text-sm">{currency}</span>
                  </div>
                </div>
              </div>

              {/* Bidirectional Translation Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-1.5">
                  <div className="text-xs font-medium text-[#5C554C] dark:text-[#BDB4A6]">
                    {t.englishTranslation}
                  </div>
                  <p className="text-sm text-[#1D1B18] dark:text-[#F4EFE6] leading-relaxed" dir="ltr">
                    {result.translatedTextEn}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 space-y-1.5">
                  <div className="text-xs font-medium text-[#5C554C] dark:text-[#BDB4A6]">
                    {t.arabicTranslation}
                  </div>
                  <p className="text-sm text-[#1D1B18] dark:text-[#F4EFE6] leading-relaxed" dir="rtl">
                    {result.translatedTextAr}
                  </p>
                </div>
              </div>

              {/* Original Detected Text */}
              {result.detectedTextOriginal && (
                <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] border-b border-[#1D1B18]/8 dark:border-[#F4EFE6]/10 pb-4">
                  <span className="font-medium text-[#1D1B18] dark:text-[#F4EFE6]">
                    {t.originalText}:{' '}
                  </span>
                  <span>{result.detectedTextOriginal}</span>
                </div>
              )}

              {/* Cultural Significance & Ingredients */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    {t.significanceTitle}
                  </h4>
                  <p className="text-sm text-[#1D1B18]/85 dark:text-[#F4EFE6]/85 leading-relaxed">
                    {isAr ? result.culturalSignificanceAr : result.culturalSignificanceEn}
                  </p>
                </div>
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    {t.ingredientsTitle}
                  </h4>
                  <ul className="space-y-1.5 text-sm text-[#1D1B18]/85 dark:text-[#F4EFE6]/85">
                    {(isAr ? result.ingredientsOrMaterialsAr : result.ingredientsOrMaterialsEn).map(
                      (item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-[#B56E37] dark:text-[#E4B887] mt-1">•</span>
                          <span>{item}</span>
                        </li>
                      )
                    )}
                  </ul>
                </div>
              </div>

              {/* Price Context */}
              <div className="p-4 rounded-xl bg-[#EFE9DF]/70 dark:bg-[#1B2326] text-sm text-[#1D1B18] dark:text-[#F4EFE6]">
                <span className="font-semibold text-[#8B4E20] dark:text-[#E4B887]">
                  {t.priceContextLabel}:{' '}
                </span>
                <span>{isAr ? result.priceContextAr : result.priceContextEn}</span>
              </div>

              {/* Partnered Omani SME Recommendation */}
              {matchedSme && (
                <div className="pt-4 border-t border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 space-y-4">
                  <div className="text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    {t.recommendedSmeTitle}
                  </div>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#FBF9F5] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12">
                    <div className="flex items-center gap-4">
                      <ImageWithFallback
                        src={matchedSme.imageUrl}
                        alt={isAr ? matchedSme.nameAr : matchedSme.nameEn}
                        className="w-16 h-16 rounded-lg object-cover shrink-0"
                      />
                      <div className="space-y-1">
                        <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                          {isAr ? matchedSme.artisanAr : matchedSme.artisanEn} ·{' '}
                          {isAr ? matchedSme.villageAr : matchedSme.villageEn}
                        </div>
                        <div className="text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                          {isAr ? matchedSme.nameAr : matchedSme.nameEn}
                        </div>
                        <p className="text-xs text-[#5C554C] dark:text-[#BDB4A6]">
                          {isAr ? result.recommendedSmeReasonAr : result.recommendedSmeReasonEn}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-2 shrink-0 w-full sm:w-auto">
                      <div className="font-mono tabular-nums text-base font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                        {formatOmr(matchedSme.priceOmr)} {currency}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onAddSmeToPlan(matchedSme);
                            setAddedFeedback(true);
                            setTimeout(() => setAddedFeedback(false), 2000);
                          }}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E4D52] hover:bg-[#093539] dark:bg-[#146B72] dark:hover:bg-[#197F87] text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {addedFeedback ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
                          <span>{addedFeedback ? UI_COPY[lang].marketplace.addedFeedback : t.addSmeToPlan}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenMarketplaceProduct(matchedSme.id)}
                          className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 text-xs font-medium text-[#1D1B18] dark:text-[#F4EFE6] hover:bg-[#EFE9DF] dark:hover:bg-[#222C30] whitespace-nowrap cursor-pointer"
                        >
                          <span>{t.viewInMarket}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Offline Quick Arabic Phrase & Fair Baqala Price Cheat Sheet (Closed Accordion by Default) */}
      <OfflineCheatSheetPanel
        lang={lang}
        isOffline={isOffline}
        collapsible
        defaultExpanded={false}
      />
    </section>
  );
}
