import React from 'react';
import { useT } from '../../i18n';
import { useVisualStore } from '../../store/useVisualStore';
import { getOutputStatusDotClass } from '../../services/visualEngine';
import { Lock, Unlock, EyeOff, Power, Monitor } from 'lucide-react';

export interface VxControlBarProps {
  className?: string;
}

export const VxControlBar: React.FC<VxControlBarProps> = ({ className }) => {
  const t = useT();
  const outputs = useVisualStore((s) => s.outputs);
  const isFrozen = useVisualStore((s) => s.isFrozen);
  const isBlackout = useVisualStore((s) => s.isBlackout);
  const activeLayers = useVisualStore((s) => s.activeLayers);
  const toggleFreezeVx = useVisualStore((s) => s.toggleFreezeVx);
  const toggleBlackoutVx = useVisualStore((s) => s.toggleBlackoutVx);
  const toggleLayer = useVisualStore((s) => s.toggleLayer);
  const clearAllVx = useVisualStore((s) => s.clearAllVx);

  const anyLayerActive = activeLayers.background || activeLayers.slide || activeLayers.overlay;

  return (
    <div
      data-testid="vx-floating-dock"
      data-overlay-zone="stage-3d-dock"
      className={
        className ??
        [
          'relative z-10 flex flex-nowrap items-center justify-between xl:justify-center gap-1.5',
          'overflow-x-auto whitespace-nowrap xl:flex-wrap xl:overflow-visible xl:gap-2',
          'bg-surface-1 border-t border-border-default/60 px-2 py-1 xl:px-3 xl:py-1.5 select-none text-[11px] xl:text-xs w-full shrink-0',
        ].join(' ')
      }
    >
      <div data-testid="vx-control-bar" className="contents">
        {/* Output status chips */}
        <div className="flex items-center gap-1 overflow-x-auto py-0.5 sm:gap-1.5">
          <span className="flex items-center gap-1 text-xs font-semibold text-content-3 mr-1">
            <Monitor className="h-3.5 w-3.5 text-dept-vx" aria-hidden="true" />
            <span>{t('stage3d.outputsLabel')}</span>
          </span>
          {outputs.map((out) => {
            const name =
              out.id === 'out-main'
                ? t('stage3d.outputMain')
                : out.id === 'out-wing-l'
                  ? t('stage3d.outputWingLeft')
                  : out.id === 'out-wing-r'
                    ? t('stage3d.outputWingRight')
                    : out.name;
            const status = out.status === 'active' ? t('stage3d.outputActive') : out.status;
            return (
              <div
                key={out.id}
                className={`flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-mono transition-colors ${
                  out.enabled
                    ? 'border-border-subtle bg-surface-2 text-content-1'
                    : 'border-transparent bg-surface-0/60 text-content-3 line-through opacity-60'
                }`}
                title={`${name} (${out.aspectRatio}, ${out.resolution.width}x${out.resolution.height}) — ${status}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${getOutputStatusDotClass(out.status)}`} />
                <span className="truncate max-w-[50px] sm:max-w-[90px] text-[10px] sm:text-xs">{name}</span>
                <span className="text-[10px] sm:text-xs text-content-3">[{out.aspectRatio}]</span>
              </div>
            );
          })}
        </div>

        <div className="h-3 w-px bg-white/10 hidden lg:flex" />

        {/* Layer switches */}
        <div className="flex items-center rounded bg-surface-2/80 border border-border-subtle p-0.5 gap-0.5">
          <button
            type="button"
            onClick={() => toggleLayer('background')}
            className={`px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-semibold transition-colors flex items-center gap-1 ${
              activeLayers.background
                ? 'bg-dept-vx/20 text-dept-vx font-bold'
                : 'text-content-3 hover:text-content-2 line-through'
            }`}
            title={t('stage3d.layerBgTitle')}
            data-testid="vx-layer-background"
          >
            {t('stage3d.layerBg')}
          </button>
          <button
            type="button"
            onClick={() => toggleLayer('slide')}
            className={`px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-semibold transition-colors flex items-center gap-1 ${
              activeLayers.slide
                ? 'bg-dept-vx/20 text-dept-vx font-bold'
                : 'text-content-3 hover:text-content-2 line-through'
            }`}
            title={t('stage3d.layerSlideTitle')}
            data-testid="vx-layer-slide"
          >
            {t('stage3d.layerSlide')}
          </button>
          <button
            type="button"
            onClick={() => toggleLayer('overlay')}
            className={`px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-semibold transition-colors flex items-center gap-1 ${
              activeLayers.overlay
                ? 'bg-dept-vx/20 text-dept-vx font-bold'
                : 'text-content-3 hover:text-content-2 line-through'
            }`}
            title={t('stage3d.layerOverlayTitle')}
            data-testid="vx-layer-overlay"
          >
            {t('stage3d.layerOverlay')}
          </button>
        </div>

        <div className="h-3 w-px bg-white/10 hidden lg:flex" />

        {/* Panic actions */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {/* Clear VX Button */}
          <button
            type="button"
            onClick={clearAllVx}
            disabled={!anyLayerActive}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] sm:text-xs sm:px-2.5 sm:py-1 font-bold transition-all ${
              anyLayerActive
                ? 'bg-status-standby hover:opacity-90 active:scale-[0.98] text-surface-0 animate-pulse'
                : 'bg-surface-2 text-content-3 cursor-not-allowed opacity-50'
            }`}
            title={t('stage3d.clearVxTitle')}
            data-testid="vx-panic-clear"
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('stage3d.clearVx')}</span>
          </button>

          {/* Freeze VX Button */}
          <button
            type="button"
            onClick={toggleFreezeVx}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] sm:text-xs sm:px-2.5 sm:py-1 font-bold transition-colors ${
              isFrozen
                ? 'bg-status-standby text-surface-0 active:scale-[0.98]'
                : 'bg-surface-2 hover:bg-surface-3 text-content-2'
            }`}
            title={t('stage3d.freezeVxTitle')}
            data-testid="vx-panic-freeze"
          >
            {isFrozen ? <Lock className="h-3.5 w-3.5" aria-hidden="true" /> : <Unlock className="h-3.5 w-3.5 text-content-3" aria-hidden="true" />}
            <span>{isFrozen ? t('stage3d.frozenVxLabel') : t('stage3d.freezeVx')}</span>
          </button>

          {/* Blackout VX Button */}
          <button
            type="button"
            onClick={toggleBlackoutVx}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] sm:text-xs sm:px-2 sm:py-1 font-bold transition-colors ${
              isBlackout
                ? 'bg-status-danger text-surface-0 active:scale-[0.98]'
                : 'bg-surface-2 hover:bg-surface-3 text-content-2'
            }`}
            title={t('stage3d.blackoutVxTitle')}
            data-testid="vx-panic-blackout"
          >
            <Power className="h-3.5 w-3.5 text-status-danger" aria-hidden="true" />
            <span>{t('stage3d.blackoutVx')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
