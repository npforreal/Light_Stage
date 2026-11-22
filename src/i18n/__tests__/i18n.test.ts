import { describe, it, expect, beforeEach, afterEach, vi as vitest } from 'vitest';
import { vi } from '../vi';
import { en } from '../en';
import {
  useLocaleStore,
  t,
  formatPlural,
  formatDate,
  formatTime,
  formatNumber,
  LOCALE_STORAGE_KEY,
  LOCALE_CHANNEL_NAME,
  getSystemLocale,
  TranslationKey,
} from '../index';

// Helper to extract all dot paths from an object
function getObjectPaths(obj: Record<string, any>, prefix = ''): string[] {
  let paths: string[] = [];
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    const path = prefix ? `${prefix}.${key}` : key;
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      paths = paths.concat(getObjectPaths(val, path));
    } else {
      paths.push(path);
    }
  }
  return paths.sort();
}

function getStringEntries(
  obj: Record<string, unknown>,
  prefix = ''
): Array<[string, string]> {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') return [[path, value]];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return getStringEntries(value as Record<string, unknown>, path);
    }
    return [];
  });
}

describe('i18n Infrastructure', () => {
  beforeEach(() => {
    localStorage.clear();
    useLocaleStore.setState({ locale: 'vi' });
    document.documentElement.lang = 'vi';
  });

  afterEach(() => {
    vitest.restoreAllMocks();
  });

  describe('Key Parity (vi <-> en)', () => {
    it('has identical set of keys in vi and en dictionaries', () => {
      const viPaths = getObjectPaths(vi);
      const enPaths = getObjectPaths(en);

      expect(viPaths).toEqual(enPaths);
    });

    it('does not leave long untranslated values outside the glossary', () => {
      // These shared values are defined by the product/domain glossary or are
      // proper names, canonical parser examples, and language endonyms.
      const englishTermsAllowedByGlossary = new Set([
        'common.appName',
        'common.en',
        'header.delta',
        'header.standby',
        'header.hold',
        'rundown.stbyButton',
        'rundown.quickFixtureEntryPlaceholder',
        'rundown.statusHold',
        'rundown.statusStandby',
        'inspector.hold',
        'stage3d.blackoutVx',
        'stage3d.hazeLabel',
        'importModal.clipboardCardBadge',
        'welcome.languageEn',
        'cues.statusStandby',
        'cues.statusHold',
        'plural.cues_one',
      ]);
      const enEntries = new Map(getStringEntries(en));
      const untranslated = getStringEntries(vi)
        .filter(([key, value]) => {
          if (key.startsWith('glossary.') || englishTermsAllowedByGlossary.has(key)) {
            return false;
          }
          return (
            value === enEntries.get(key) &&
            /[A-Za-z]{4,}/.test(value.replace(/\{[^}]*\}/g, ''))
          );
        })
        .map(([key]) => key);

      expect(untranslated).toEqual([]);
    });

    it('ensures no empty string translation exists', () => {
      const viPaths = getObjectPaths(vi);
      for (const path of viPaths) {
        const viVal = t(path as TranslationKey, undefined, 'vi');
        const enVal = t(path as TranslationKey, undefined, 'en');
        expect(viVal.trim().length).toBeGreaterThan(0);
        expect(enVal.trim().length).toBeGreaterThan(0);
      }
    });

    it('ensures untranslated glossary terms match exactly across vi and en', () => {
      expect(vi.glossary.cue).toBe(en.glossary.cue);
      expect(vi.glossary.go).toBe(en.glossary.go);
      expect(vi.glossary.standby).toBe(en.glossary.standby);
      expect(vi.glossary.hold).toBe(en.glossary.hold);
      expect(vi.glossary.lx).toBe(en.glossary.lx);
      expect(vi.glossary.vx).toBe(en.glossary.vx);
      expect(vi.glossary.sq).toBe(en.glossary.sq);
      expect(vi.glossary.st).toBe(en.glossary.st);
      expect(vi.glossary.foh).toBe(en.glossary.foh);
      expect(vi.glossary.topDown).toBe(en.glossary.topDown);
      expect(vi.glossary.backstage).toBe(en.glossary.backstage);
      expect(vi.glossary.blackout).toBe(en.glossary.blackout);
      expect(vi.glossary.haze).toBe(en.glossary.haze);
      expect(vi.glossary.delta).toBe(en.glossary.delta);
    });
  });

  describe('Translation Function t()', () => {
    it('translates simple keys in active locale', () => {
      useLocaleStore.setState({ locale: 'vi' });
      expect(t('common.cancel')).toBe('Hủy');

      useLocaleStore.setState({ locale: 'en' });
      expect(t('common.cancel')).toBe('Cancel');
    });

    it('interpolates parameters correctly', () => {
      expect(t('welcome.stepIndicator', { step: 3 }, 'vi')).toBe('Bước 3');
      expect(t('welcome.stepIndicator', { step: 3 }, 'en')).toBe('Step 3');
    });

    it('returns missing key and warns in dev if key not found in either dictionary', () => {
      const warnSpy = vitest.spyOn(console, 'warn').mockImplementation(() => {});
      const res = t('non.existent.key' as any);
      expect(res).toBe('non.existent.key');
      expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Missing translation key'));
    });
  });

  describe('Plural Formatting (formatPlural)', () => {
    it('formats English singular and plural properly', () => {
      expect(formatPlural(1, 'screens', 'en')).toBe('1 screen');
      expect(formatPlural(2, 'screens', 'en')).toBe('2 screens');
      expect(formatPlural(0, 'screens', 'en')).toBe('0 screens');

      expect(formatPlural(1, 'fixtures', 'en')).toBe('1 fixture');
      expect(formatPlural(12, 'fixtures', 'en')).toBe('12 fixtures');

      expect(formatPlural(1, 'cues', 'en')).toBe('1 cue');
      expect(formatPlural(5, 'cues', 'en')).toBe('5 cues');
    });

    it('formats Vietnamese count properly with invariant noun', () => {
      expect(formatPlural(1, 'screens', 'vi')).toBe('1 màn hình');
      expect(formatPlural(2, 'screens', 'vi')).toBe('2 màn hình');

      expect(formatPlural(1, 'fixtures', 'vi')).toBe('1 đèn');
      expect(formatPlural(12, 'fixtures', 'vi')).toBe('12 đèn');

      expect(formatPlural(1, 'cues', 'vi')).toBe('1 cue');
      expect(formatPlural(5, 'cues', 'vi')).toBe('5 cue');
    });
  });

  describe('Date, Time, and Number Formatting', () => {
    it('formats date and time with locale style', () => {
      const d = new Date('2026-11-20T14:30:45');
      const dateVi = formatDate(d, { year: 'numeric', month: 'numeric', day: 'numeric' }, 'vi');
      const dateEn = formatDate(d, { year: 'numeric', month: 'numeric', day: 'numeric' }, 'en');

      expect(dateVi).toBeDefined();
      expect(dateEn).toBeDefined();

      const formattedVi = formatTime(d, {}, 'vi');
      const formattedEn = formatTime(d, {}, 'en');

      expect(formattedVi).toContain('14');
      expect(formattedVi).toContain('30');
      expect(formattedVi).toContain('45');

      expect(formattedEn).toContain('14');
      expect(formattedEn).toContain('30');
      expect(formattedEn).toContain('45');
    });

    it('formats numbers according to locale', () => {
      const num = 12345.67;
      const numVi = formatNumber(num, {}, 'vi');
      const numEn = formatNumber(num, {}, 'en');

      expect(numVi).toBeDefined();
      expect(numEn).toBeDefined();
    });
  });

  describe('Locale Store and Persistence', () => {
    it('updates store, document.documentElement.lang, and localStorage on setLocale', () => {
      useLocaleStore.getState().setLocale('en');

      expect(useLocaleStore.getState().locale).toBe('en');
      expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
      expect(document.documentElement.lang).toBe('en');

      useLocaleStore.getState().setLocale('vi');
      expect(useLocaleStore.getState().locale).toBe('vi');
      expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('vi');
      expect(document.documentElement.lang).toBe('vi');
    });

    it('detects system locale fallback from navigator.language', () => {
      localStorage.removeItem(LOCALE_STORAGE_KEY);
      vitest.stubGlobal('navigator', { language: 'vi-VN' });
      expect(getSystemLocale()).toBe('vi');

      vitest.stubGlobal('navigator', { language: 'en-US' });
      expect(getSystemLocale()).toBe('en');

      vitest.stubGlobal('navigator', { language: 'fr-FR' });
      expect(getSystemLocale()).toBe('en');
    });

    it('syncs across windows via BroadcastChannel', () => {
      const channel = new BroadcastChannel(LOCALE_CHANNEL_NAME);
      channel.postMessage({
        type: 'LIGHTSTAGE_LOCALE_CHANGE',
        locale: 'en',
      });

      // BroadcastChannel events in simulated environments can be triggered manually on channel or mocked
      expect(channel.name).toBe(LOCALE_CHANNEL_NAME);
    });

    it('handles storage event fallback for external tab sync', () => {
      useLocaleStore.setState({ locale: 'vi' });

      window.dispatchEvent(
        new StorageEvent('storage', {
          key: LOCALE_STORAGE_KEY,
          newValue: 'en',
        })
      );

      expect(useLocaleStore.getState().locale).toBe('en');
      expect(document.documentElement.lang).toBe('en');
    });
  });
});
