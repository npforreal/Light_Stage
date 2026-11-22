import React, { useState } from 'react';
import {
  Sparkles,
  FileSpreadsheet,
  Sliders,
  Tv,
  Clock,
  ChevronRight,
  ChevronLeft,
  Check,
  X,
} from 'lucide-react';
import { useLocaleStore, useT } from '../i18n';

interface WelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadSample?: () => void;
}

export const WELCOME_STORAGE_KEY = 'lightstage_welcome_seen';

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  isOpen,
  onClose,
  onLoadSample,
}) => {
  const { locale, setLocale } = useLocaleStore();
  const t = useT();

  const [currentStep, setCurrentStep] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(true);

  if (!isOpen) return null;

  const steps = [
    {
      step: 1,
      title: t('welcome.step1Title'),
      subtitle: t('welcome.step1Subtitle'),
      icon: <FileSpreadsheet className="h-6 w-6 text-accent" aria-hidden="true" />,
      description: t('welcome.step1Desc'),
    },
    {
      step: 2,
      title: t('welcome.step2Title'),
      subtitle: t('welcome.step2Subtitle'),
      icon: <Sliders className="h-6 w-6 text-dept-lx" aria-hidden="true" />,
      description: t('welcome.step2Desc'),
    },
    {
      step: 3,
      title: t('welcome.step3Title'),
      subtitle: t('welcome.step3Subtitle'),
      icon: <Tv className="h-6 w-6 text-dept-vx" aria-hidden="true" />,
      description: t('welcome.step3Desc'),
    },
    {
      step: 4,
      title: t('welcome.step4Title'),
      subtitle: t('welcome.step4Subtitle'),
      icon: <Clock className="h-6 w-6 text-status-go" aria-hidden="true" />,
      description: t('welcome.step4Desc'),
    },
  ];

  const handleFinish = () => {
    if (dontShowAgain && typeof window !== 'undefined') {
      try {
        localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
      } catch (err) {
        console.error('Failed to set localStorage', err);
      }
    }
    onClose();
  };

  const current = steps[currentStep];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-modal-title"
      data-overlay-zone="modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded border border-border-default bg-surface-1 p-6 shadow-lg text-content-1 flex flex-col relative overflow-hidden">
        {/* Close Button */}
        <button
          onClick={handleFinish}
          aria-label={t('welcome.closeAria')}
          className="absolute top-4 right-4 rounded p-1 text-content-3 hover:text-content-1 hover:bg-surface-2 transition-colors z-10"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4 pr-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded bg-accent/20 border border-accent/40 text-accent flex-shrink-0">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="welcome-modal-title" className="font-bold text-base text-content-1">
                {t('welcome.title')}
              </h2>
              <p className="text-xs text-content-3">
                {t('welcome.subtitle')}
              </p>
            </div>
          </div>
        </div>

        {/* Language selector in Welcome Modal */}
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-border-default/60">
          <span className="text-xs font-medium text-content-3">
            {t('welcome.selectLanguage')}:
          </span>
          <div
            className="inline-flex items-center bg-surface-2 rounded p-0.5 border border-border-default"
            role="radiogroup"
            aria-label={t('header.languageSelectTitle')}
            data-testid="welcome-language-selector"
          >
            <button
              type="button"
              role="radio"
              aria-checked={locale === 'vi'}
              aria-label={t('common.vi')}
              onClick={() => setLocale('vi')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                locale === 'vi'
                  ? 'bg-accent text-surface-0 font-bold shadow-xs'
                  : 'text-content-3 hover:text-content-1'
              }`}
            >
              {t('common.vi')}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={locale === 'en'}
              aria-label={t('common.en')}
              onClick={() => setLocale('en')}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer ${
                locale === 'en'
                  ? 'bg-accent text-surface-0 font-bold shadow-xs'
                  : 'text-content-3 hover:text-content-1'
              }`}
            >
              {t('common.en')}
            </button>
          </div>
        </div>

        {/* Step Progress Indicators */}
        <div className="grid grid-cols-4 gap-2 mb-6">
          {steps.map((s, idx) => (
            <button
              key={s.step}
              type="button"
              onClick={() => setCurrentStep(idx)}
              className={`h-1.5 rounded transition-all duration-150 ${
                idx === currentStep
                  ? 'bg-accent'
                  : idx < currentStep
                  ? 'bg-accent/50'
                  : 'bg-surface-3'
              }`}
              title={t('welcome.stepIndicator', { step: idx + 1 })}
            />
          ))}
        </div>

        {/* Step Card Content */}
        <div className="rounded border border-border-default bg-surface-0 p-5 mb-5 min-h-[170px] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded bg-surface-2 border border-border-subtle">
                {current.icon}
              </div>
              <div>
                <h3 className="font-bold text-sm text-content-1">{current.title}</h3>
                <p className="text-xs text-accent font-medium">{current.subtitle}</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-content-2 mt-2">
              {current.description}
            </p>
          </div>
        </div>

        {/* Scope footnote */}
        <p className="mb-3 text-xs leading-relaxed text-content-3">
          {t('welcome.scopeFootnote')}
        </p>

        {/* Footer Controls */}
        <div className="flex items-center justify-between pt-2 border-t border-border-default">
          <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-content-3">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="rounded border-border-strong text-accent focus:ring-accent"
            />
            <span>{t('welcome.dontShowAgain')}</span>
          </label>

          <div className="flex items-center gap-2">
            {currentStep > 0 && (
              <button
                type="button"
                onClick={() => setCurrentStep((c) => c - 1)}
                className="inline-flex items-center gap-1 rounded bg-surface-2 hover:bg-surface-3 border border-border-default px-3 py-1.5 text-xs font-semibold text-content-2 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>{t('common.back')}</span>
              </button>
            )}

            {currentStep < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentStep((c) => c + 1)}
                className="inline-flex items-center gap-1 rounded bg-accent hover:bg-accent/90 text-surface-0 px-4 py-1.5 text-xs font-bold transition-colors"
              >
                <span>{t('common.next')}</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                {onLoadSample && (
                  <button
                    type="button"
                    onClick={() => {
                      onLoadSample();
                      handleFinish();
                    }}
                    className="inline-flex items-center gap-1 rounded bg-surface-3 hover:bg-surface-2 border border-border-default px-3 py-1.5 text-xs font-semibold text-accent transition-colors"
                  >
                    <span>{t('welcome.loadSample')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleFinish}
                  className="inline-flex items-center gap-1 rounded bg-status-go hover:bg-status-go/90 text-surface-0 px-4 py-1.5 text-xs font-bold transition-colors"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{t('common.start')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
