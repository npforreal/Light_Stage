import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import App from '../App';
import { WelcomeModal } from '../components/WelcomeModal';
import { HelpModal } from '../components/HelpModal';
import { ImportModal } from '../components/importer/ImportModal';
import { ExportModal } from '../components/export/ExportModal';
import { StageClockWindow } from '../components/StageClockWindow';
import { useLocaleStore, t, LOCALE_STORAGE_KEY } from '../i18n';
import { useShowStore } from '../store/useShowStore';
import { createDefaultShow } from '../types/stage';

/**
 * Round 20.5 — Bilingual rendering contract.
 *
 * vi: every chrome string comes from src/i18n. No leftover English labels that
 *     were previously hardcoded (the exact leaks fixed in 20.3/20.5).
 * en: no Vietnamese diacritics anywhere in UI chrome (user data is out of scope;
 *     fixtures here use the English default show).
 */

const VI_DIACRITICS = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđĐ]/;

// Strings that used to be hardcoded in components before the i18n migration.
const LEGACY_EN_LEAKS = [
  'View mode',
  'Cue Inspector',
  'Kelvin Slider (1800K - 8000K):',
  'Gamut warning',
  'Outputs:',
  'LX Color:',
  'Import CSV',
  'Export & Print',
  'Target Role',
];

function setLocale(locale: 'vi' | 'en') {
  act(() => {
    useLocaleStore.getState().setLocale(locale);
  });
}

function chromeText(container: HTMLElement): string {
  // Language names are endonyms by contract (docs/I18N_GLOSSARY.md §1.2):
  // "Tiếng Việt" always renders in Vietnamese, even in English UI.
  return (container.textContent || '')
    .replace(/Tiếng Việt/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('lightstage_welcome_seen', 'true');
  useShowStore.getState().loadShow(createDefaultShow('Bilingual Contract Show'));
  useShowStore.getState().setOperatorLocked(false);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Round 20.5 — VI/EN rendering contract', () => {
  describe('App shell', () => {
    it('renders English chrome with zero Vietnamese diacritics', () => {
      setLocale('en');
      const { container } = render(<App />);

      expect(document.documentElement.lang).toBe('en');
      expect(chromeText(container)).not.toMatch(VI_DIACRITICS);
      expect(screen.getByTitle(t('header.tabRundownTitle'))).toBeInTheDocument();
      expect(screen.getByText(t('header.importRundown'))).toBeInTheDocument();
    });

    it('renders Vietnamese chrome with no legacy English leaks', () => {
      setLocale('vi');
      const { container } = render(<App />);
      const text = chromeText(container);

      expect(document.documentElement.lang).toBe('vi');
      expect(text).toMatch(VI_DIACRITICS);
      for (const leak of LEGACY_EN_LEAKS) {
        expect(text).not.toContain(leak);
      }
      expect(screen.getByTitle(t('header.tabRundownTitle'))).toBeInTheDocument();
    });

    it('switches language instantly without remounting the app', () => {
      setLocale('vi');
      render(<App />);

      expect(screen.getByText(t('header.importRundown'))).toBeInTheDocument();

      setLocale('en');

      expect(screen.getByText(t('header.importRundown'))).toBeInTheDocument();
      expect(screen.getByText('Import Rundown')).toBeInTheDocument();
      expect(screen.queryByText('Nhập file')).not.toBeInTheDocument();
      expect(document.documentElement.lang).toBe('en');
    });

    it('persists the chosen locale to localStorage', () => {
      setLocale('en');
      expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
      setLocale('vi');
      expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('vi');
    });
  });

  describe('Modals and secondary windows', () => {
    it('WelcomeModal: English has no Vietnamese, Vietnamese has no bilingual parentheses', () => {
      setLocale('en');
      const en = render(<WelcomeModal isOpen={true} onClose={vi.fn()} />);
      expect(chromeText(en.container)).not.toMatch(VI_DIACRITICS);
      en.unmount();

      setLocale('vi');
      const viView = render(<WelcomeModal isOpen={true} onClose={vi.fn()} />);
      // Banned style: "Nhập file (Import CSV)" — Vietnamese label + English translation.
      expect(chromeText(viView.container)).not.toMatch(
        /(Nhập|Xuất|Mở|Dự án|Trợ giúp|Hướng dẫn)[^()]{0,40}\(\s*(Import|Export|Open|New|Help|Guide)\b/i
      );
    });

    it('HelpModal: English has no Vietnamese, Vietnamese avoids bilingual parentheses', () => {
      setLocale('en');
      const en = render(<HelpModal isOpen={true} onClose={vi.fn()} />);
      expect(chromeText(en.container)).not.toMatch(VI_DIACRITICS);
      en.unmount();

      setLocale('vi');
      const viView = render(<HelpModal isOpen={true} onClose={vi.fn()} />);
      expect(chromeText(viView.container)).toMatch(VI_DIACRITICS);
      expect(chromeText(viView.container)).not.toContain('Operation Guide & Hotkeys');
    });

    it('ImportModal: both locales render localized chrome', () => {
      setLocale('en');
      const en = render(<ImportModal isOpen={true} onClose={vi.fn()} />);
      expect(chromeText(en.container)).not.toMatch(VI_DIACRITICS);
      expect(screen.getByText(t('importModal.downloadSampleBtn'))).toBeInTheDocument();
      en.unmount();

      setLocale('vi');
      const viView = render(<ImportModal isOpen={true} onClose={vi.fn()} />);
      expect(chromeText(viView.container)).toMatch(VI_DIACRITICS);
      // Scope honesty: CSV/TSV only, .xlsx is explicitly not read directly.
      expect(chromeText(viView.container)).toContain('.xlsx');
    });

    it('ExportModal: both locales render localized chrome', () => {
      setLocale('en');
      const en = render(<ExportModal isOpen={true} onClose={vi.fn()} />);
      expect(chromeText(en.container)).not.toMatch(VI_DIACRITICS);
      en.unmount();

      setLocale('vi');
      const viView = render(<ExportModal isOpen={true} onClose={vi.fn()} />);
      expect(chromeText(viView.container)).toMatch(VI_DIACRITICS);
      expect(chromeText(viView.container)).not.toContain('Export & Print');
    });

    it('StageClockWindow: default state follows the active locale', () => {
      setLocale('en');
      const en = render(<StageClockWindow />);
      expect(chromeText(en.container)).not.toMatch(VI_DIACRITICS);
      en.unmount();

      setLocale('vi');
      const viView = render(<StageClockWindow />);
      expect(chromeText(viView.container)).toMatch(VI_DIACRITICS);
    });
  });

  describe('Language switch controls', () => {
    it('Header admin menu exposes both endonyms with aria-checked state', () => {
      setLocale('vi');
      render(<App />);

      fireEvent.click(screen.getByTestId('header-admin-menu-button'));

      const viOption = screen.getByRole('radio', { name: 'Tiếng Việt' });
      const enOption = screen.getByRole('radio', { name: 'English' });

      expect(viOption).toHaveAttribute('aria-checked', 'true');
      expect(enOption).toHaveAttribute('aria-checked', 'false');

      fireEvent.click(enOption);

      expect(useLocaleStore.getState().locale).toBe('en');
      expect(document.documentElement.lang).toBe('en');
    });
  });
});
