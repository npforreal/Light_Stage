import React, { useState, useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useT } from '../../i18n';
import { useStageStore } from '../../store/useStageStore';
import { useShowStore } from '../../store/useShowStore';
import { useVisualStore } from '../../store/useVisualStore';
import { StagePreset } from '../../types/virtualStage';
import { resolveLightingColorToLinear, getLightingColorLabel } from '../../data/colors';
import { applyDimmer, linearToOklab, oklabToOklch, gamutMap, rgbToHex } from '../../services/color';
import { placeFixtures } from '../../services/stageAutoPatch';
import {
  FIXTURE_SYMBOLS,
  analyzeStageWarnings,
  formatStageWarningMessage,
  getLegendTypes,
  getStageWarningLabel,
} from '../../services/stageSymbols';
import { StageRigEditor } from './StageRigEditor';
import { VxControlBar } from './VxControlBar';
import { Stage3DScene, isWebGLAvailable, CameraPresetType, CameraMode } from './Stage3DScene';
import {
  Sliders,
  AlertTriangle,
  Info,
  Wind,
  Box,
  Layers,
} from 'lucide-react';

export interface Stage3DViewProps {
  rendererFactory?: (params?: THREE.WebGLRendererParameters) => THREE.WebGLRenderer;
  initialBeamThreshold?: number;
  /** Optional hook exposing the live engine instance (external controls & integration tests). */
  onSceneRef?: (scene: Stage3DScene | null) => void;
}

export const Stage3DView: React.FC<Stage3DViewProps> = ({
  rendererFactory,
  initialBeamThreshold = 150,
  onSceneRef,
}) => {
  const t = useT();
  const config = useStageStore((s) => s.config);
  const applyPreset = useStageStore((s) => s.applyPreset);
  const selectedFixtureId = useStageStore((s) => s.selectedFixtureId);
  const selectedScreenId = useStageStore((s) => s.selectedScreenId);
  const selectFixture = useStageStore((s) => s.selectFixture);
  const selectScreen = useStageStore((s) => s.selectScreen);

  const activeCue = useShowStore((s) => s.getActiveCue());
  const vxOutputs = useVisualStore((s) => s.outputs);

  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Stage3DScene | null>(null);
  const onSceneRefRef = useRef(onSceneRef);
  onSceneRefRef.current = onSceneRef;

  const [cameraPreset, setCameraPresetState] = useState<CameraMode>('foh');
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [haze, setHaze] = useState<boolean>(true);
  const [dimmerCurve, setDimmerCurve] = useState<'square' | 'linear' | 's-curve'>('square');
  const dimmerCurveLabel =
    dimmerCurve === 'square'
      ? t('stage3d.dimmerSquareValue')
      : dimmerCurve === 'linear'
        ? t('stage3d.dimmerLinearValue')
        : t('stage3d.dimmerSCurveValue');
  const [beamThreshold, setBeamThresholdState] = useState<number>(initialBeamThreshold);
  const [showAllBeams, setShowAllBeams] = useState<boolean>(false);
  const [webglAvailable] = useState<boolean>(() => isWebGLAvailable());

  // Lighting & Visual state from active cue
  const lxCue = activeCue?.departments?.lx;

  const hasLx = Boolean(
    activeCue &&
      lxCue &&
      (Boolean(lxCue.sceneName) ||
        (lxCue.fixtureCount ?? 0) > 0 ||
        (lxCue.fixtures && lxCue.fixtures.length > 0))
  );

  // Optical color pipeline for HUD & footer
  const { fixtureColor, isOutOfGamut, colorLabel } = useMemo(() => {
    if (!lxCue) {
      return {
        fixtureColor: '#38bdf8',
        isOutOfGamut: false,
        colorLabel: 'Default Sky',
      };
    }

    const lightingColor =
      lxCue.color ||
      (lxCue.colorPreset ? { mode: 'rgb' as const, hex: lxCue.colorPreset } : undefined);

    const baseLinear = resolveLightingColorToLinear(lightingColor);
    const rawIntensity = lxCue.intensity ?? 80;
    const dimmer = applyDimmer(rawIntensity, dimmerCurve === 's-curve' ? 'cube' : dimmerCurve);

    const dimmedLinear = {
      r: baseLinear.r * dimmer,
      g: baseLinear.g * dimmer,
      b: baseLinear.b * dimmer,
    };

    const lab = linearToOklab(dimmedLinear);
    const lch = oklabToOklch(lab);
    const mapped = gamutMap(lch);
    const hex = rgbToHex(mapped.color);
    const label = getLightingColorLabel(lightingColor);

    return {
      fixtureColor: hex,
      isOutOfGamut: mapped.outOfGamut,
      colorLabel: label,
    };
  }, [lxCue, dimmerCurve]);

  // Deterministic Auto-Patch fixture placement
  const placementResult = useMemo(() => {
    return placeFixtures(config, lxCue);
  }, [config, lxCue]);

  const requestedCount = hasLx ? placementResult.requestedCount : 0;
  const activeCount = hasLx ? placementResult.activeCount : 0;
  const rigCount = config.fixtures?.length ?? 0;
  const isCountMismatch = hasLx && requestedCount > 0 && requestedCount !== activeCount;

  const totalLoadWatts = hasLx ? placementResult.totalLoadWatts : 0;
  const powerKw = (totalLoadWatts / 1000).toFixed(1);

  // USITT warnings and legend
  const stageWarnings = useMemo(
    () =>
      analyzeStageWarnings({
        config,
        placements: placementResult.placements,
        requestedCount,
      }),
    [config, placementResult.placements, requestedCount]
  );

  const legendTypes = useMemo(
    () => getLegendTypes(placementResult.placements, Object.keys(placementResult.byType)),
    [placementResult.placements, placementResult.byType]
  );

  // Initialize Stage3DScene
  useEffect(() => {
    if (!containerRef.current || !webglAvailable) return;

    const scene = new Stage3DScene(containerRef.current, {
      beamThreshold,
      rendererFactory,
      onSelectFixture: (id) => {
        selectFixture(id);
        const activeCue = useShowStore.getState().getActiveCue();
        if (activeCue) {
          useShowStore.getState().selectCue(activeCue.id);
          useShowStore.getState().setInspectorOpen(true);
        }
      },
      onSelectScreen: (id) => {
        selectScreen(id);
        const activeCue = useShowStore.getState().getActiveCue();
        if (activeCue) {
          useShowStore.getState().selectCue(activeCue.id);
          useShowStore.getState().setInspectorOpen(true);
        }
      },
      onCameraModeChange: (mode) => setCameraPresetState(mode),
    });

    sceneRef.current = scene;
    onSceneRefRef.current?.(scene);

    return () => {
      onSceneRefRef.current?.(null);
      scene.dispose();
      sceneRef.current = null;
    };
  }, [webglAvailable, rendererFactory]);

  // Update scene when props or stores change
  useEffect(() => {
    if (!sceneRef.current) return;

    sceneRef.current.setBeamThreshold(beamThreshold);
    sceneRef.current.update({
      config,
      activeCue,
      selectedFixtureId,
      selectedScreenId,
      haze,
      vxOutputs,
      beamMode: showAllBeams ? 'all' : 'selected',
    });
  }, [config, activeCue, selectedFixtureId, selectedScreenId, haze, vxOutputs, beamThreshold, showAllBeams]);

  const handleCameraPreset = (preset: CameraPresetType) => {
    setCameraPresetState(preset);
    sceneRef.current?.setCameraPreset(preset);
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-surface-0 text-content-1 select-none overflow-hidden" data-testid="stage-3d-view">
      {/* Top Toolbar: Combined Status HUD + Camera & Optical Controls.
          Compact into a single row on small viewports (< 1024px) so the
          3D canvas keeps ≥ 50% of the viewport height. */}
      <div
        data-overlay-zone="stage-3d-toolbar"
        className={[
          'flex items-center justify-between gap-2 overflow-x-auto border-b border-border-default/60',
          'bg-surface-1 px-2 py-1 z-10 shrink-0 xl:flex-wrap xl:overflow-visible xl:px-3 xl:py-1.5',
        ].join(' ')}
      >
        {/* Group Left: Status HUD */}
        <div className="flex flex-nowrap items-center gap-1.5 shrink-0 xl:flex-wrap xl:gap-2">
          {activeCue ? (
            <div
              className={[
                'rounded border border-border-default/70 bg-surface-2/80',
                'px-2 py-0.5 xl:px-2.5 xl:py-1 text-xs whitespace-nowrap',
              ].join(' ')}
            >
              <div className="flex items-center gap-1.5 xl:gap-2">
                <span className="font-bold text-accent font-mono">Cue #{activeCue.cueNumber}</span>
                <span className="text-content-1 font-medium truncate max-w-[110px] xl:max-w-[200px]">
                  {activeCue.title}
                </span>
              </div>
              {lxCue && (
                <div className="mt-0.5 hidden xl:flex items-center gap-1.5 text-xs text-content-3 font-mono">
                  <span>LX: {lxCue.sceneName || t('stage3d.standardMode')}</span>
                  <span>·</span>
                  <span>{lxCue.intensity ?? 80}%</span>
                  <span>·</span>
                  <span
                    className="inline-block h-2 w-2 rounded-full border border-black/40"
                    style={{ backgroundColor: fixtureColor }}
                  />
                  <span className="text-content-2">{colorLabel}</span>
                </div>
              )}
            </div>
          ) : (
            <div
              className={[
                'rounded border border-border-default/70 bg-surface-2/80',
                'px-2 py-0.5 xl:px-2.5 xl:py-1 text-xs text-content-3 whitespace-nowrap',
              ].join(' ')}
              data-testid="no-cue-hint"
            >
              <span className="font-semibold text-content-2">{t('common.none')}</span>
              <span className="mx-1">·</span>
              <span>{t('stage3d.stageEmpty')}</span>
              <span className="mx-1 hidden xl:inline">·</span>
              <span className="font-mono hidden xl:inline">{t('stage3d.defaultRigLights', { count: rigCount })}</span>
            </div>
          )}

          {/* Cue fixture counter badge */}
          <div
            className={[
              'flex items-center gap-1.5 rounded border px-2 py-0.5 xl:px-2.5 xl:py-1',
              'text-xs font-mono font-medium whitespace-nowrap',
              isCountMismatch
                ? 'bg-status-danger/20 text-status-danger border-status-danger/60 animate-pulse'
                : 'bg-surface-2/80 text-content-2 border-border-default/70',
            ].join(' ')}
            title={
              isCountMismatch
                ? t('stage3d.cueCountBadgeMismatch')
                : t('stage3d.cueCountBadgeLive')
            }
            data-testid="cue-count-badge"
          >
            <span className="inline-flex items-center gap-2">
              {activeCue ? (
                <span>
                  {t('stage3d.cueCountLive', {
                    cueNumber: activeCue.cueNumber,
                    requested: requestedCount,
                    active: activeCount,
                  })}
                </span>
              ) : (
                <span>{t('stage3d.cueCountNotCalled')}</span>
              )}
            </span>
            {isCountMismatch && <AlertTriangle className="h-3.5 w-3.5 text-status-danger" aria-hidden="true" />}
          </div>

          {/* Base rig counter */}
          <div
            className={[
              'hidden xl:flex items-center gap-1 rounded bg-surface-2/80 border border-border-default/70',
              'px-2.5 py-1 text-xs text-content-3 font-mono whitespace-nowrap',
            ].join(' ')}
            title={t('stage3d.rigCountBadgeTitle')}
            data-testid="rig-count-badge"
          >
            <Box className="h-3.5 w-3.5 text-content-3" aria-hidden="true" />
            <span>{t('stage3d.rigDefaultCount', { count: rigCount })}</span>
          </div>
        </div>

        {/* Group Right: Camera & Optical Controls */}
        <div
          className={[
            'flex flex-nowrap items-center gap-1 shrink-0 whitespace-nowrap xl:flex-wrap xl:gap-2',
            'rounded bg-surface-2/80 border border-border-subtle px-1.5 py-0.5 xl:px-2.5 xl:py-1 select-none text-[11px] xl:text-xs',
          ].join(' ')}
          data-testid="stage-3d-floating-pill"
        >
          {/* Camera Presets Segmented Control */}
          <div className="inline-flex rounded bg-surface-1/80 p-0.5 border border-border-subtle text-xs">
            <button
              onClick={() => handleCameraPreset('foh')}
              className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                cameraPreset === 'foh'
                  ? 'bg-accent text-surface-0 font-bold'
                  : 'text-content-3 hover:text-content-1'
              }`}
              title={t('stage3d.presetFohTitle')}
              data-testid="preset-foh"
            >
              FOH
            </button>
            <button
              onClick={() => handleCameraPreset('topDown')}
              className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                cameraPreset === 'topDown'
                  ? 'bg-accent text-surface-0 font-bold'
                  : 'text-content-3 hover:text-content-1'
              }`}
              title={t('stage3d.presetTopDownTitle')}
              data-testid="preset-topdown"
            >
              Top-Down
            </button>
            <button
              onClick={() => handleCameraPreset('backstage')}
              className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                cameraPreset === 'backstage'
                  ? 'bg-accent text-surface-0 font-bold'
                  : 'text-content-3 hover:text-content-1'
              }`}
              title={t('stage3d.presetBackstageTitle')}
              data-testid="preset-backstage"
            >
              Backstage
            </button>
          </div>

          {cameraPreset === 'free' && (
            <span
              className="rounded border border-status-standby/60 bg-status-standby/15 px-2 py-0.5 text-xs font-semibold text-status-standby"
              title={t('stage3d.cameraFreeTitle')}
              data-testid="camera-free-indicator"
            >
              {t('stage3d.cameraFree')}
            </span>
          )}

          <div className="h-3 w-px bg-white/10 hidden lg:flex" />

          {/* Stage Presets */}
          <div className="flex items-center gap-1">
            {(['EndStage', 'Festival', 'Thrust'] as StagePreset[]).map((preset) => (
              <button
                key={preset}
                onClick={() => applyPreset(preset)}
                className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors sm:text-xs ${
                  config.preset === preset
                    ? 'bg-surface-3 text-content-1 border border-border-default'
                    : 'bg-surface-1 text-content-3 hover:text-content-1'
                }`}
              >
                {preset === 'EndStage' ? t('stage3d.standardMode') : preset}
              </button>
            ))}
          </div>

          <div className="h-3 w-px bg-white/10 hidden lg:flex" />

          {/* Optical Environment Controls: Haze & Dimmer */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setHaze(!haze)}
              className={[
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] sm:text-xs sm:gap-1.5',
                'sm:px-2 sm:py-0.5 font-semibold border transition-colors',
                haze
                  ? 'bg-accent/20 border-accent text-accent'
                  : 'bg-surface-1 border-border-default text-content-3 hover:text-content-1',
              ].join(' ')}
              title={t('stage3d.hazeToggleTitle')}
              data-testid="haze-toggle"
            >
              <Wind className="h-3 w-3.5 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>{haze ? t('stage3d.hazeOn') : t('stage3d.hazeOff')}</span>
            </button>

            <select
              value={dimmerCurve}
              onChange={(e) => setDimmerCurve(e.target.value as any)}
              className={[
                'rounded bg-surface-1 border border-border-default px-1.5 py-0.5 text-[11px] xl:text-xs',
                'text-content-2 font-mono max-w-[105px] xl:max-w-none truncate',
              ].join(' ')}
              title={t('stage3d.dimmerCurveTitle')}
            >
              <option value="square">{t('stage3d.curveSquare')}</option>
              <option value="linear">{t('stage3d.curveLinear')}</option>
              <option value="s-curve">{t('stage3d.curveSCurve')}</option>
            </select>
          </div>

          <div className="h-3 w-px bg-white/10 hidden lg:flex" />

          {/* Beams toggle: All Beams / Selected */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowAllBeams((prev) => !prev)}
              className={[
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] sm:text-xs sm:gap-1.5',
                'sm:px-2 sm:py-0.5 font-semibold border transition-colors',
                showAllBeams
                  ? 'bg-accent/20 border-accent text-accent'
                  : 'bg-surface-1 border-border-default text-content-3 hover:text-content-1',
              ].join(' ')}
              title={t('stage3d.beamToggleTitle')}
              data-testid="beam-show-all"
            >
              <Layers className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>{showAllBeams ? t('stage3d.allBeams') : t('stage3d.selectedBeams')}</span>
            </button>

            <button
              onClick={() => setBeamThresholdState((prev) => (prev > 50 ? 50 : 150))}
              className={[
                'font-mono text-[10px] sm:text-xs font-bold text-accent hover:underline rounded',
                'bg-surface-1 px-1.5 py-0.5 border border-border-subtle',
              ].join(' ')}
              title={t('stage3d.beamThresholdTitle')}
              data-testid="beam-threshold-toggle"
            >
              {beamThreshold > 50 ? '≤ 150' : '≤ 50'}
            </button>
          </div>

          <div className="h-3 w-px bg-white/10 hidden lg:flex" />

          {/* Rig Config Toggle */}
          <button
            onClick={() => setIsConfigOpen(!isConfigOpen)}
            className={[
              'inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] sm:text-xs sm:gap-1.5',
              'sm:px-2.5 sm:py-1 font-semibold transition-colors border border-border-default',
              isConfigOpen
                ? 'bg-accent text-surface-0 font-bold'
                : 'bg-surface-1 text-content-2 hover:bg-surface-3 hover:text-content-1',
            ].join(' ')}
            title={t('stage3d.configButtonTitle')}
          >
            <Sliders className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span>{t('stage3d.configButton')}</span>
          </button>
        </div>
      </div>

      {/* Middle Area: Canvas and In-flow Rig Editor */}
      <div
        data-overlay-zone="stage-3d-canvas-area"
        className="relative flex min-h-[320px] min-h-0 flex-1 flex-row overflow-hidden min-[1000px]:min-h-[40vh]"
      >
        {!webglAvailable ? (
          <div className="relative flex h-full w-full flex-1 flex-col items-center justify-center p-8 text-center overflow-auto" data-testid="webgl-fallback">
            <div className="rounded border border-border-default bg-surface-1 p-8 max-w-md shadow-lg">
              <Box className="mx-auto h-12 w-12 text-status-standby mb-3 opacity-80" aria-hidden="true" />
              <h3 className="text-sm font-bold text-content-1">{t('stage3d.webglFallbackTitle')}</h3>
              <p className="mt-2 text-xs text-content-3 leading-relaxed">
                {t('stage3d.webglFallbackDesc')}
              </p>
              <div className="mt-4 rounded border border-border-default bg-surface-2 p-2.5 text-left text-xs font-mono space-y-1">
                <div className="flex justify-between">
                  <span className="text-content-3">{t('stage3d.presetLabel')}</span>
                  <span className="text-content-1 font-semibold">{config.preset}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-content-3">{t('stage3d.dimensionsLabel')}</span>
                  <span className="text-content-1">{config.widthMeters}m × {config.depthMeters}m</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-content-3">{t('stage3d.screensCountLabel')}</span>
                  <span className="text-dept-vx font-semibold">{config.screens.filter((s) => s.enabled).length} {t('stage3d.screensUnit')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-content-3">{t('stage3d.activeCueFixturesLabel')}</span>
                  <span className="text-content-1 font-semibold">{activeCount} {t('stage3d.fixturesUnit')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-content-3">{t('stage3d.totalRigFixturesLabel')}</span>
                  <span className="text-dept-lx font-semibold">{config.fixtures?.length ?? 0} {t('stage3d.fixturesUnit')}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative flex min-h-0 min-w-0 w-full flex-1 items-center justify-center overflow-hidden bg-gradient-to-b from-[#0a0c10] via-surface-0 to-black">
            {/* 3D Canvas Mount Point */}
            <div ref={containerRef} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" data-testid="stage-3d-canvas" />

            {/* Bottom Instructions Prompt */}
            <div className="pointer-events-none absolute bottom-3 inset-x-0 flex justify-center">
              <span className="rounded bg-surface-1/60 px-3 py-0.5 text-xs text-content-3 border border-border-default/40">
                {t('stage3d.bottomCanvasHint')}
              </span>
            </div>
          </div>
        )}

        {/* In-flow Stage Rig Configuration Sidebar */}
        {isConfigOpen && (
          <div className="w-80 flex-shrink-0 flex flex-col h-full border-l border-border-default bg-surface-1/95 text-xs z-10">
            <div className="flex items-center justify-between border-b border-border-default px-4 py-3 flex-shrink-0">
              <span className="text-xs font-semibold text-content-1">
                {t('stage3d.rigConfigTitle')}
              </span>
              <button
                onClick={() => setIsConfigOpen(false)}
                className="p-1 text-content-3 hover:text-content-1"
                title={t('stage3d.closeConfigTitle')}
                aria-label={t('stage3d.closeConfigTitle')}
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
              <StageRigEditor />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Dock: In-flow VX Control Bar */}
      <VxControlBar />

      {/* Footer: colour, legend, warnings and specs.
          Compact into a single HUD row on small viewports (< 1024px). */}
      <div
        data-overlay-zone="stage-3d-footer"
        className={[
          'relative z-10 flex flex-nowrap items-center gap-x-2.5 overflow-x-auto whitespace-nowrap',
          'border-t border-border-default bg-surface-1 px-2.5 py-1 text-[11px] xl:text-xs',
          'xl:flex-wrap xl:overflow-visible xl:whitespace-normal xl:gap-x-4 xl:gap-y-1.5 xl:px-3 xl:py-1.5 shrink-0',
        ].join(' ')}
        data-testid="stage-footer"
      >
          <div className="flex items-center gap-1.5 shrink-0 xl:gap-2">
            <span className="font-semibold text-content-2">{t('stage3d.colorLabel')}</span>
            <span
              className="h-3 w-3 xl:h-3.5 xl:w-3.5 flex-shrink-0 rounded-full border border-black/50"
              style={{ backgroundColor: fixtureColor }}
            />
            <span className="font-mono font-bold text-content-1">{colorLabel}</span>
            <span className="font-mono text-content-3">({fixtureColor})</span>
          </div>

          {legendTypes.length > 0 && (
            <div
              className={[
                'flex flex-nowrap items-center gap-1.5 shrink-0 border-l border-border-default/60 pl-2.5',
                'xl:flex-wrap xl:gap-2 xl:pl-4',
              ].join(' ')}
            >
              {legendTypes.map((type) => (
                <span key={type} className="inline-flex items-center gap-1 text-content-3">
                  <span className="text-[11px] xl:text-[12px] leading-none text-content-2">
                    {FIXTURE_SYMBOLS[type].glyph}
                  </span>
                  <span className="truncate">{FIXTURE_SYMBOLS[type].label}</span>
                </span>
              ))}
            </div>
          )}

          <div
            className={[
              'flex flex-nowrap items-center gap-2 shrink-0 border-l border-border-default/60 pl-2.5',
              'xl:flex-wrap xl:gap-3 xl:pl-4 font-mono text-[11px] xl:text-xs text-content-3',
            ].join(' ')}
          >
            <span data-testid="footer-fixture-counts" className="inline-flex items-center gap-1 xl:gap-2">
              <span>{t('stage3d.cueActiveFixtures', { active: activeCount, total: requestedCount })}</span>
              <span aria-hidden="true">|</span>
              <span>{t('stage3d.rigLabel')} {rigCount}</span>
            </span>
            <span>{t('stage3d.dimmerLabel')} {dimmerCurveLabel}</span>
            <span>{t('stage3d.hazeLabel')} {haze ? t('stage3d.hazeEnabled') : t('stage3d.hazeDisabled')}</span>
            <span>{t('stage3d.powerLabel')} {powerKw} kW</span>
          </div>

          {stageWarnings.length > 0 && (
            <div
              className={[
                'flex flex-nowrap items-center gap-1 shrink-0 border-l border-border-default/60 pl-2.5',
                'xl:w-full xl:flex-wrap xl:gap-1.5 xl:border-l-0 xl:pl-0 xl:border-t xl:border-border-default/60 xl:pt-1.5',
              ].join(' ')}
              data-testid="stage-warning-chips"
            >
              <Info className="h-3 w-3 xl:h-3.5 xl:w-3.5 flex-shrink-0 text-content-3"  aria-hidden="true"/>
              {stageWarnings.map((warning) => (
                <span
                  key={warning.code}
                  title={formatStageWarningMessage(warning)}
                  className={`inline-flex items-center gap-1 rounded border px-1 py-0.5 xl:px-1.5 text-[10px] xl:text-xs ${
                    warning.severity === 'warn'
                      ? 'border-status-standby/50 bg-status-standby/10 text-status-standby'
                      : 'border-border-default bg-surface-2 text-content-3'
                  }`}
                >
                  <AlertTriangle className="h-2.5 w-2.5"  aria-hidden="true"/>
                  {getStageWarningLabel(warning.code)}
                </span>
              ))}
            </div>
          )}

          {isOutOfGamut && (
            <div
              className={[
                'flex flex-nowrap items-center gap-1 shrink-0 border-l border-border-default/60 pl-2.5',
                'xl:w-full xl:flex-wrap xl:gap-1.5 xl:border-l-0 xl:pl-0 xl:border-t xl:border-border-default/60 xl:pt-1.5',
                'text-[10px] xl:text-xs font-medium text-status-standby',
              ].join(' ')}
            >
              <AlertTriangle className="h-3 w-3 xl:h-3.5 xl:w-3.5 flex-shrink-0"  aria-hidden="true"/>
              <span className="truncate">{t('stage3d.gamutNotice')}</span>
            </div>
          )}

        </div>
    </div>
  );
};
