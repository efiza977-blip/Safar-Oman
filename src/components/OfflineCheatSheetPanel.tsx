import { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, Languages, Tag, X } from 'lucide-react';
import type { Language } from '../types';
import { UI_COPY } from '../i18n/translations';
import { readCachedCheatSheet } from '../utils/offlineStorage';

interface OfflineCheatSheetPanelProps {
  lang: Language;
  isOffline: boolean;
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

export function OfflineCheatSheetPanel({
  lang,
  isOffline,
  collapsible = false,
  defaultExpanded = true,
}: OfflineCheatSheetPanelProps) {
  const t = UI_COPY[lang].offlineCheatSheet;
  const currency = UI_COPY[lang].currency;
  const isAr = lang === 'ar';

  const [expanded, setExpanded] = useState<boolean>(!collapsible || defaultExpanded);
  const [phraseFilter, setPhraseFilter] = useState<'all' | 'greetings' | 'baqala' | 'wadi'>('all');

  const cheatSheet = useMemo(() => readCachedCheatSheet(), []);

  const filteredPhrases = useMemo(
    () =>
      phraseFilter === 'all'
        ? cheatSheet.phrases
        : cheatSheet.phrases.filter((p) => p.category === phraseFilter),
    [cheatSheet.phrases, phraseFilter]
  );

  const isOpen = collapsible ? expanded : true;

  return (
    <div
      className={`rounded-2xl border overflow-hidden transition-colors ${
        isOffline
          ? 'bg-[#FBF9F5] border-[#B56E37]/40 dark:bg-[#13191B] dark:border-[#B56E37]/50'
          : 'bg-white border-[#1D1B18]/10 dark:bg-[#151C1E] dark:border-[#F4EFE6]/12'
      }`}
    >
      {collapsible ? (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="offline-cheatsheet-accordion-body"
          onClick={() => setExpanded((prev) => !prev)}
          className="w-full p-4 sm:px-5 sm:py-4 flex items-center justify-between gap-3 text-start hover:bg-[#FBF9F5] dark:hover:bg-[#1B2326] transition-colors cursor-pointer"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0E4D52]/10 dark:bg-[#146B72]/25 flex items-center justify-center text-[#B56E37] dark:text-[#E4B887] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="font-display-serif text-lg sm:text-xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                {t.title}
              </div>
              <div className="text-xs text-[#5C554C] dark:text-[#BDB4A6] truncate">
                {t.cachedStorageLabel} · {t.accordionHint}
              </div>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F6F2EA] dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 text-xs font-medium text-[#0E4D52] dark:text-[#5DC2C9] whitespace-nowrap shrink-0">
            <span>{isOpen ? t.collapseBtn : t.expandBtn}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            />
          </span>
        </button>
      ) : null}

      {isOpen && (
        <div
          id="offline-cheatsheet-accordion-body"
          className={`p-4 sm:p-5 space-y-5 ${
            collapsible ? 'border-t border-[#1D1B18]/10 dark:border-[#F4EFE6]/12' : ''
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-3.5">
            <div className="space-y-1 max-w-2xl">
              {!collapsible && (
                <>
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
                    <BookOpen className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
                    <span>{t.cachedStorageLabel}</span>
                  </div>
                  <h3 className="font-display-serif text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                    {t.title}
                  </h3>
                </>
              )}
              <p className="text-xs sm:text-sm text-[#5C554C] dark:text-[#BDB4A6] leading-relaxed">
                {t.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFE9DF]/70 dark:bg-[#1B2326] border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 shrink-0">
              {(['all', 'baqala', 'wadi', 'greetings'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPhraseFilter(cat)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    phraseFilter === cat
                      ? 'bg-white text-[#0E4D52] dark:bg-[#146B72] dark:text-white shadow-xs font-semibold'
                      : 'text-[#5C554C] hover:text-[#1D1B18] dark:text-[#BDB4A6] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  {t.categories[cat]}
                </button>
              ))}
            </div>
          </div>

          {/* Compact 2-Column Grid for Arabic Phrases */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
              <Languages className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
              <span>{t.phrasesHeading}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredPhrases.map((phrase) => (
                <div
                  key={phrase.id}
                  className="p-3 rounded-xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 bg-[#FBF9F5] dark:bg-[#1B2326] space-y-1"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-xs sm:text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6]">
                      {phrase.english}
                    </div>
                    <div
                      dir="rtl"
                      className="text-sm sm:text-base font-semibold text-[#0E4D52] dark:text-[#5DC2C9] shrink-0"
                    >
                      {phrase.arabic}
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-[#8B4E20] dark:text-[#E4B887]">
                    {t.phoneticLabel}: {phrase.phonetic}
                  </div>
                  <p className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6] leading-snug">
                    {isAr ? phrase.noteAr : phrase.noteEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Compact 2-Column Grid for Fair Baqala & Roadside Prices */}
          <div className="space-y-2.5 pt-2 border-t border-[#1D1B18]/8 dark:border-[#F4EFE6]/10">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0E4D52] dark:text-[#5DC2C9]">
              <Tag className="w-4 h-4 text-[#B56E37] dark:text-[#E4B887]" />
              <span>{t.pricesHeading}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {cheatSheet.prices.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 bg-[#FBF9F5] dark:bg-[#1B2326] flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-[#1D1B18] dark:text-[#F4EFE6] truncate">
                      {isAr ? item.itemAr : item.itemEn}
                    </div>
                    <div className="text-[11px] text-[#5C554C] dark:text-[#BDB4A6] truncate">
                      {isAr ? item.venueAr : item.venueEn} · {isAr ? item.noteAr : item.noteEn}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#0E4D52] dark:text-[#5DC2C9] whitespace-nowrap shrink-0">
                    {item.priceRangeOmr} {currency}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface OfflineCheatSheetModalProps {
  open: boolean;
  lang: Language;
  isOffline: boolean;
  onClose: () => void;
}

export function OfflineCheatSheetModal({
  open,
  lang,
  isOffline,
  onClose,
}: OfflineCheatSheetModalProps) {
  const t = UI_COPY[lang].offlineCheatSheet;

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-cheatsheet-modal-title"
      className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FBF9F5] dark:bg-[#151C1E] rounded-2xl border border-[#1D1B18]/15 dark:border-[#F4EFE6]/15 max-w-5xl w-full max-h-[88vh] overflow-y-auto p-4 sm:p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#1D1B18]/10 dark:border-[#F4EFE6]/12 pb-3">
          <h2
            id="offline-cheatsheet-modal-title"
            className="font-display-serif text-xl sm:text-2xl font-semibold text-[#1D1B18] dark:text-[#F4EFE6]"
          >
            {t.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#1D1B18]/15 bg-white text-[#1D1B18] hover:bg-[#EFE9DF] dark:border-[#F4EFE6]/15 dark:bg-[#1B2326] dark:text-[#F4EFE6] dark:hover:bg-[#222C30] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <OfflineCheatSheetPanel lang={lang} isOffline={isOffline} collapsible={false} />
      </div>
    </div>
  );
}
