import React, { useEffect } from 'react';
import { useT } from '../i18n';
import {
  X,
  Keyboard,
  HelpCircle,
  ShieldAlert,
  Play,
  RotateCcw,
  CheckCircle,
  AlertCircle,
  Pause,
  FastForward,
} from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  const t = useT();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      data-overlay-zone="modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded border border-border-default bg-surface-1 p-6 shadow-lg text-content-1 flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border-default pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-accent/20 text-accent">
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="help-modal-title" className="font-bold text-content-1 text-base">
                {t('help.title')}
              </h2>
              <p className="text-xs text-content-3">
                {t('help.subtitle')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('help.closeAria')}
            className="rounded p-1 text-content-3 hover:text-content-1 hover:bg-surface-2 transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content body */}
        <div className="flex-1 overflow-y-auto space-y-5 pr-1 text-xs">
          {/* Scope statement */}
          <section>
            <div className="flex items-center gap-2 mb-2.5 text-accent font-semibold text-xs">
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>{t('help.scopeTitle')}</span>
            </div>
            <div className="rounded border border-border-default bg-surface-0 p-3 text-content-2 space-y-1.5 text-xs leading-relaxed">
              <p>
                {t('help.scopeDesc1')}
              </p>
              <p>
                {t('help.scopeDesc2')}
              </p>
            </div>
          </section>

          {/* Hotkey Table */}
          <section>
            <div className="flex items-center gap-2 mb-2.5 text-accent font-semibold text-xs">
              <Keyboard className="h-4 w-4" aria-hidden="true" />
              <span>{t('help.hotkeysTitle')}</span>
            </div>
            <div className="rounded border border-border-default bg-surface-0 overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-2 text-content-3 border-b border-border-default">
                  <tr>
                    <th className="py-2 px-3 w-40 font-mono">{t('help.thHotkey')}</th>
                    <th className="py-2 px-3">{t('help.thAction')}</th>
                    <th className="py-2 px-3">{t('help.thDesc')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle font-sans">
                  <tr>
                    <td className="py-2 px-3 font-mono font-bold text-status-go">
                      <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Space</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Enter</kbd>
                    </td>
                    <td className="py-2 px-3 font-semibold text-content-1">{t('help.goAction')}</td>
                    <td className="py-2 px-3 text-content-3">{t('help.goDesc')}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono font-bold text-status-standby">
                      <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">B</kbd>
                    </td>
                    <td className="py-2 px-3 font-semibold text-content-1">{t('help.standbyAction')}</td>
                    <td className="py-2 px-3 text-content-3">{t('help.standbyDesc')}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono font-bold text-status-hold">
                      <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Escape</kbd>
                    </td>
                    <td className="py-2 px-3 font-semibold text-content-1">{t('help.holdAction')}</td>
                    <td className="py-2 px-3 text-content-3">{t('help.holdDesc')}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono font-bold text-content-2">
                      <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">↓</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">↑</kbd>
                    </td>
                    <td className="py-2 px-3 font-semibold text-content-1">{t('help.navAction')}</td>
                    <td className="py-2 px-3 text-content-3">{t('help.navDesc')}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono font-bold text-content-2">
                      <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Ctrl</kbd> + <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Z</kbd>
                    </td>
                    <td className="py-2 px-3 font-semibold text-content-1">{t('help.undoAction')}</td>
                    <td className="py-2 px-3 text-content-3">{t('help.undoDesc')}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono font-bold text-content-2">
                      <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Ctrl</kbd> + <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Y</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Shift+Z</kbd>
                    </td>
                    <td className="py-2 px-3 font-semibold text-content-1">{t('help.redoAction')}</td>
                    <td className="py-2 px-3 text-content-3">{t('help.redoDesc')}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono font-bold text-content-2">
                      <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Ctrl</kbd> + <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">S</kbd>
                    </td>
                    <td className="py-2 px-3 font-semibold text-content-1">{t('help.saveAction')}</td>
                    <td className="py-2 px-3 text-content-3">{t('help.saveDesc')}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono font-bold text-dept-vx">
                      <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">F1</kbd> .. <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">F4</kbd>
                    </td>
                    <td className="py-2 px-3 font-semibold text-dept-vx">{t('help.panicAction')}</td>
                    <td className="py-2 px-3 text-content-3">{t('help.panicDesc')}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-mono font-bold text-dept-vx">
                      <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">Alt</kbd> + <kbd className="px-1.5 py-0.5 rounded bg-surface-2 border border-border-default text-content-1">F</kbd>
                    </td>
                    <td className="py-2 px-3 font-semibold text-dept-vx">{t('help.freezeAction')}</td>
                    <td className="py-2 px-3 text-content-3">{t('help.freezeDesc')}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Cue Status Guide */}
          <section>
            <div className="flex items-center gap-2 mb-2.5 text-accent font-semibold text-xs">
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{t('help.statusLifecycleTitle')}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded border border-border-default bg-surface-0 p-2.5 flex items-start gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-status-go/20 text-status-go font-bold text-xs mt-0.5">
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                </span>
                <div>
                  <div className="font-bold text-status-go">{t('help.goTitle')}</div>
                  <div className="text-content-3 text-xs">{t('help.goSub')}</div>
                </div>
              </div>
              <div className="rounded border border-border-default bg-surface-0 p-2.5 flex items-start gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-status-standby/20 text-status-standby font-bold text-xs mt-0.5">
                  <AlertCircle className="h-3 w-3" aria-hidden="true" />
                </span>
                <div>
                  <div className="font-bold text-status-standby">{t('help.stbyTitle')}</div>
                  <div className="text-content-3 text-xs">{t('help.stbySub')}</div>
                </div>
              </div>
              <div className="rounded border border-border-default bg-surface-0 p-2.5 flex items-start gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-status-hold/20 text-status-hold font-bold text-xs mt-0.5">
                  <Pause className="h-3 w-3" aria-hidden="true" />
                </span>
                <div>
                  <div className="font-bold text-status-hold">{t('help.holdTitle')}</div>
                  <div className="text-content-3 text-xs">{t('help.holdSub')}</div>
                </div>
              </div>
              <div className="rounded border border-border-default bg-surface-0 p-2.5 flex items-start gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-surface-2 text-content-3 font-bold text-xs mt-0.5">
                  <FastForward className="h-3 w-3" aria-hidden="true" />
                </span>
                <div>
                  <div className="font-bold text-content-2">{t('help.skipTitle')}</div>
                  <div className="text-content-3 text-xs">{t('help.skipSub')}</div>
                </div>
              </div>
              <div className="rounded border border-border-default bg-surface-0 p-2.5 flex items-start gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-surface-2 text-content-3 font-bold text-xs mt-0.5">
                  <CheckCircle className="h-3 w-3" aria-hidden="true" />
                </span>
                <div>
                  <div className="font-bold text-content-2">{t('help.doneTitle')}</div>
                  <div className="text-content-3 text-xs">{t('help.doneSub')}</div>
                </div>
              </div>
              <div className="rounded border border-border-default bg-surface-0 p-2.5 flex items-start gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-surface-2 text-content-3 font-bold text-xs mt-0.5">
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                </span>
                <div>
                  <div className="font-bold text-content-3">{t('help.pendingTitle')}</div>
                  <div className="text-content-3 text-xs">{t('help.pendingSub')}</div>
                </div>
              </div>
            </div>
          </section>

          {/* Operator Lock Guide */}
          <section>
            <div className="flex items-center gap-2 mb-2.5 text-accent font-semibold text-xs">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>{t('help.lockGuideTitle')}</span>
            </div>
            <div className="rounded border border-status-standby/40 bg-status-standby/10 p-3 text-content-2 space-y-1.5">
              <p className="font-medium text-status-standby">
                {t('help.lockGuideSubtitle')}
              </p>
              <p className="text-xs leading-relaxed text-content-2">
                {t('help.lockGuideDesc1')}
              </p>
              <p className="text-xs leading-relaxed text-content-2">
                {t('help.lockGuideDesc2')}
              </p>
            </div>
          </section>
        </div>

        {/* Modal Footer */}
        <div className="border-t border-border-default pt-3 mt-4 flex justify-end">
          <button
            onClick={onClose}
            className="rounded bg-surface-2 hover:bg-surface-3 border border-border-default px-4 py-1.5 text-xs font-semibold text-content-1 transition-colors"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
