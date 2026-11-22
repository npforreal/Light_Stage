import { create } from 'zustand';
import { vi, TranslationDictionary } from './vi';
import { en } from './en';

export type Locale = 'vi' | 'en';
export const LOCALE_STORAGE_KEY = 'lightstage_locale';
export const LOCALE_CHANNEL_NAME = 'lightstage_locale';

type NestedKeyOf<ObjectType extends object> = {
  [Key in keyof ObjectType & (string | number)]: ObjectType[Key] extends object
    ? `${Key}.${NestedKeyOf<ObjectType[Key]>}`
    : `${Key}`;
}[keyof ObjectType & (string | number)];

export type TranslationKey = NestedKeyOf<TranslationDictionary>;

const dictionaries: Record<Locale, TranslationDictionary> = {
  vi,
  en,
};

export function getSystemLocale(): Locale {
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'vi' || saved === 'en') {
        return saved;
      }
    } catch {
      // Ignore localStorage errors
    }
  }

  if (typeof navigator !== 'undefined' && navigator.language) {
    if (navigator.language.toLowerCase().startsWith('vi')) {
      return 'vi';
    }
    return 'en';
  }

  return 'en';
}

function updateHtmlLang(locale: Locale): void {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = locale;
  }
}

let localeBroadcastChannel: BroadcastChannel | null = null;

function getLocaleBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof window.BroadcastChannel === 'undefined') {
    return null;
  }
  if (!localeBroadcastChannel) {
    try {
      localeBroadcastChannel = new BroadcastChannel(LOCALE_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return localeBroadcastChannel;
}

export interface LocaleStoreState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export const useLocaleStore = create<LocaleStoreState>((set, get) => {
  const initialLocale = getSystemLocale();
  updateHtmlLang(initialLocale);

  return {
    locale: initialLocale,
    setLocale: (newLocale: Locale) => {
      if (get().locale === newLocale) return;

      set({ locale: newLocale });
      updateHtmlLang(newLocale);

      if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
        } catch {
          // Ignore localStorage errors
        }
      }

      // Broadcast to other windows / tabs
      const channel = getLocaleBroadcastChannel();
      if (channel) {
        try {
          channel.postMessage({
            type: 'LIGHTSTAGE_LOCALE_CHANGE',
            locale: newLocale,
          });
        } catch {
          // Ignore broadcast errors
        }
      }
    },
  };
});

// Setup listeners for multi-window synchronization (e.g. Stage Confidence Clock)
if (typeof window !== 'undefined') {
  const channel = getLocaleBroadcastChannel();
  if (channel) {
    channel.onmessage = (event) => {
      if (
        event?.data?.type === 'LIGHTSTAGE_LOCALE_CHANGE' &&
        (event.data.locale === 'vi' || event.data.locale === 'en')
      ) {
        const nextLocale = event.data.locale as Locale;
        if (useLocaleStore.getState().locale !== nextLocale) {
          useLocaleStore.setState({ locale: nextLocale });
          updateHtmlLang(nextLocale);
        }
      }
    };
  }

  // Storage event fallback for older / cross-origin isolation setups
  window.addEventListener('storage', (e) => {
    if (e.key === LOCALE_STORAGE_KEY && (e.newValue === 'vi' || e.newValue === 'en')) {
      const nextLocale = e.newValue as Locale;
      if (useLocaleStore.getState().locale !== nextLocale) {
        useLocaleStore.setState({ locale: nextLocale });
        updateHtmlLang(nextLocale);
      }
    }
  });
}

/**
 * Global translation function. Can be called outside React components.
 */
export function t(
  key: TranslationKey | string,
  params?: Record<string, string | number>,
  overrideLocale?: Locale
): string {
  const locale = overrideLocale || useLocaleStore.getState().locale;
  const dict = dictionaries[locale] || dictionaries.vi;

  const parts = key.split('.');
  let val: any = dict;
  for (const part of parts) {
    val = val?.[part];
    if (val === undefined) break;
  }

  // Fallback to vi or en if missing
  if (typeof val !== 'string') {
    const fallbackDict = locale === 'vi' ? dictionaries.en : dictionaries.vi;
    let fallbackVal: any = fallbackDict;
    for (const part of parts) {
      fallbackVal = fallbackVal?.[part];
      if (fallbackVal === undefined) break;
    }
    if (typeof fallbackVal === 'string') {
      val = fallbackVal;
    }
  }

  // If still not found, return key and warn in dev
  if (typeof val !== 'string') {
    if (process.env.NODE_ENV !== 'production' && typeof console !== 'undefined') {
      console.warn(`[i18n] Missing translation key: "${key}" for locale "${locale}"`);
    }
    return key;
  }

  // Parameter interpolation: {paramName}
  if (params) {
    return val.replace(/\{(\w+)\}/g, (match, paramName) => {
      return params[paramName] !== undefined ? String(params[paramName]) : match;
    });
  }

  return val;
}

/**
 * Hook to access translation function and reactive locale in React components.
 */
export function useT() {
  const locale = useLocaleStore((state) => state.locale);
  return (key: TranslationKey | string, params?: Record<string, string | number>) =>
    t(key, params, locale);
}

export type PluralCategory = 'screens' | 'fixtures' | 'cues';

/**
 * Format plural terms according to locale grammar rules.
 * English distinguishes 1 vs other (e.g. 1 screen vs 2 screens).
 * Vietnamese keeps invariant noun (e.g. 1 màn hình vs 2 màn hình).
 */
export function formatPlural(
  count: number,
  category: PluralCategory,
  overrideLocale?: Locale
): string {
  const locale = overrideLocale || useLocaleStore.getState().locale;
  if (locale === 'en') {
    const suffix = count === 1 ? 'one' : 'other';
    return t(`plural.${category}_${suffix}` as TranslationKey, { count }, locale);
  }
  return t(`plural.${category}_other` as TranslationKey, { count }, locale);
}

/**
 * Date / Time / Number formatting according to current locale
 */
export function formatDate(
  date: Date | number,
  options?: Intl.DateTimeFormatOptions,
  locale?: Locale
): string {
  const activeLocale = locale || useLocaleStore.getState().locale;
  const tag = activeLocale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.DateTimeFormat(tag, options).format(new Date(date));
}

export function formatTime(
  date: Date | number,
  options?: Intl.DateTimeFormatOptions,
  locale?: Locale
): string {
  return formatDate(
    date,
    {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      ...options,
    },
    locale
  );
}

export function formatNumber(
  num: number,
  options?: Intl.NumberFormatOptions,
  locale?: Locale
): string {
  const activeLocale = locale || useLocaleStore.getState().locale;
  const tag = activeLocale === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.NumberFormat(tag, options).format(num);
}

/**
 * Placeholder show titles generated by the app (any locale, current or legacy).
 * They are not user-authored, so the visible label follows the active locale.
 */
const DEFAULT_SHOW_TITLES = new Set([
  'Untitled Show',
  'Light Stage Show',
  'Dự Án Show Mới',
  'New Show Project',
  vi.header.untitledShow,
  en.header.untitledShow,
]);

export function displayShowTitle(title: string | undefined | null, overrideLocale?: Locale): string {
  const trimmed = (title ?? '').trim();
  if (!trimmed || DEFAULT_SHOW_TITLES.has(trimmed)) {
    return t('header.untitledShow', undefined, overrideLocale);
  }
  return trimmed;
}
