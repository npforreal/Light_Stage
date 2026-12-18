import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Stage3DView } from '../Stage3DView';
import { setupWebGLMock, WebGLMockControls } from '../../../__tests__/helpers/mockWebGL';
import { useStageStore } from '../../../store/useStageStore';
import { useShowStore } from '../../../store/useShowStore';
import { useVisualStore } from '../../../store/useVisualStore';
import { STAGE_PRESETS } from '../../../types/virtualStage';
import { Stage3DScene } from '../Stage3DScene';
import { t } from '../../../i18n';

describe('Stage3DView Component', () => {
  let mockControls: WebGLMockControls;

  beforeEach(() => {
    mockControls = setupWebGLMock();
    useStageStore.setState({
      config: JSON.parse(JSON.stringify(STAGE_PRESETS.EndStage)),
      selectedFixtureId: null,
      selectedScreenId: null,
      cameraView: 'foh',
    });
    useShowStore.setState({
      activeCueId: null,
      standbyCueId: null,
      selectedCueId: null,
      isInspectorOpen: false,
    });
    useVisualStore.setState({
      isFrozen: false,
      isBlackout: false,
      activeLayers: { background: true, slide: true, overlay: false },
    });
  });

  afterEach(() => {
    mockControls.restore();
    vi.restoreAllMocks();
  });

  it('renders in-flow pill and in-flow VX dock for Stage 3D view', () => {
    render(<Stage3DView rendererFactory={mockControls.rendererFactory} />);

    // Camera & Optical controls pill (in-flow top toolbar)
    const floatingPill = screen.getByTestId('stage-3d-floating-pill');
    expect(floatingPill).toBeTruthy();
    expect(floatingPill.className).not.toContain('absolute');

    // Camera presets inside pill
    expect(screen.getByTestId('preset-foh')).toBeTruthy();
    expect(screen.getByTestId('preset-topdown')).toBeTruthy();
    expect(screen.getByTestId('preset-backstage')).toBeTruthy();

    // VX dock (in-flow bottom dock)
    const floatingDock = screen.getByTestId('vx-floating-dock');
    expect(floatingDock).toBeTruthy();
    expect(floatingDock.className).not.toContain('absolute');

    expect(screen.getByTestId('stage-footer')).toBeTruthy();
    expect(screen.getByText(t('stage3d.colorLabel'))).toBeTruthy();
  });

  it('switches camera preset buttons on click', () => {
    render(<Stage3DView rendererFactory={mockControls.rendererFactory} />);

    const topDownBtn = screen.getByTestId('preset-topdown');
    fireEvent.click(topDownBtn);
    expect(topDownBtn.className).toContain('bg-accent');

    const backstageBtn = screen.getByTestId('preset-backstage');
    fireEvent.click(backstageBtn);
    expect(backstageBtn.className).toContain('bg-accent');
  });

  it('switches stage presets via floating pill buttons', () => {
    render(<Stage3DView rendererFactory={mockControls.rendererFactory} />);

    const festivalBtn = screen.getByRole('button', { name: 'Festival' });
    fireEvent.click(festivalBtn);
    expect(useStageStore.getState().config.preset).toBe('Festival');

    const thrustBtn = screen.getByRole('button', { name: 'Thrust' });
    fireEvent.click(thrustBtn);
    expect(useStageStore.getState().config.preset).toBe('Thrust');

    const standardBtn = screen.getByRole('button', { name: t('stage3d.standardMode') });
    fireEvent.click(standardBtn);
    expect(useStageStore.getState().config.preset).toBe('EndStage');
  });

  it('toggles haze and changes dimmer curve', () => {
    render(<Stage3DView rendererFactory={mockControls.rendererFactory} />);

    const hazeBtn = screen.getByTestId('haze-toggle');
    expect(hazeBtn.textContent).toContain(t('stage3d.hazeOn'));

    fireEvent.click(hazeBtn);
    expect(hazeBtn.textContent).toContain(t('stage3d.hazeOff'));

    const dimmerSelect = screen.getByTitle(new RegExp(t('stage3d.dimmerCurveTitle'), 'i')) as HTMLSelectElement;
    fireEvent.change(dimmerSelect, { target: { value: 'linear' } });
    expect(dimmerSelect.value).toBe('linear');
  });

  it('toggles beams mode between Selected and All Beams and toggles threshold', () => {
    render(<Stage3DView rendererFactory={mockControls.rendererFactory} initialBeamThreshold={150} />);

    const beamToggle = screen.getByTestId('beam-show-all');
    expect(beamToggle.textContent).toContain(t('stage3d.selectedBeams'));

    fireEvent.click(beamToggle);
    expect(beamToggle.textContent).toContain(t('stage3d.allBeams'));

    const thresholdBtn = screen.getByTestId('beam-threshold-toggle');
    expect(thresholdBtn.textContent).toContain('150');

    fireEvent.click(thresholdBtn);
    expect(thresholdBtn.textContent).toContain('50');

    fireEvent.click(thresholdBtn);
    expect(thresholdBtn.textContent).toContain('150');
  });

  it('toggles Stage Rig Configuration sidebar', () => {
    render(<Stage3DView rendererFactory={mockControls.rendererFactory} />);

    expect(screen.queryByText(new RegExp(t('stage3d.rigConfigTitle'), 'i'))).toBeNull();

    const configBtn = screen.getByRole('button', { name: new RegExp(t('stage3d.configButton'), 'i') });
    fireEvent.click(configBtn);

    expect(screen.getByText(new RegExp(t('stage3d.rigConfigTitle'), 'i'))).toBeTruthy();
    expect(screen.getAllByText(new RegExp(t('stage3d.rigScreensLabel'), 'i')).length).toBeGreaterThanOrEqual(1);

    // Close config
    const closeBtn = screen.getByTitle(t('stage3d.closeConfigTitle'));
    fireEvent.click(closeBtn);
    expect(screen.queryByText(new RegExp(t('stage3d.rigConfigTitle'), 'i'))).toBeNull();
  });

  it('wires 3D canvas fixture/screen selection callbacks to inspector when cue is active', () => {
    useShowStore.setState({
      show: {
        ...useShowStore.getState().show,
        acts: [
          {
            id: 'act-1',
            title: 'Act 1',
            order: 1,
            cues: [
              {
                id: 'cue-active-1',
                actId: 'act-1',
                cueNumber: '101',
                title: 'Grand Entrance',
                status: 'Go',
                durationMs: 30000,
                totalLightingFixtures: 8,
                totalScreens: 1,
                departments: {
                  lx: {
                    sceneName: 'Amber Glow',
                    intensity: 90,
                    colorPreset: '#f59e0b',
                    fixtureCount: 8,
                  },
                },
              },
            ],
          },
        ],
      },
      activeCueId: 'cue-active-1',
      standbyCueId: null,
      selectedCueId: null,
      isInspectorOpen: false,
    });

    let liveScene: Stage3DScene | null = null;
    render(
      <Stage3DView
        rendererFactory={mockControls.rendererFactory}
        onSceneRef={(scene) => {
          liveScene = scene;
        }}
      />
    );

    expect(liveScene).toBeTruthy();
    const sceneOptions = (liveScene as any).options;

    // Simulate clicking a fixture on 3D canvas
    act(() => {
      sceneOptions.onSelectFixture('fixture-spot-1');
    });

    expect(useStageStore.getState().selectedFixtureId).toBe('fixture-spot-1');
    expect(useShowStore.getState().selectedCueId).toBe('cue-active-1');
    expect(useShowStore.getState().isInspectorOpen).toBe(true);

    // Simulate clicking a screen on 3D canvas
    act(() => {
      sceneOptions.onSelectScreen('screen-main-led');
    });

    expect(useStageStore.getState().selectedScreenId).toBe('screen-main-led');
    expect(useShowStore.getState().selectedCueId).toBe('cue-active-1');
    expect(useShowStore.getState().isInspectorOpen).toBe(true);
  });

  it('sets stage store selection without opening inspector when no cue is active', () => {
    useShowStore.setState({
      activeCueId: null,
      selectedCueId: null,
      isInspectorOpen: false,
    });

    let liveScene: Stage3DScene | null = null;
    render(
      <Stage3DView
        rendererFactory={mockControls.rendererFactory}
        onSceneRef={(scene) => {
          liveScene = scene;
        }}
      />
    );

    const sceneOptions = (liveScene as any).options;

    act(() => {
      sceneOptions.onSelectFixture('fixture-wash-2');
    });

    expect(useStageStore.getState().selectedFixtureId).toBe('fixture-wash-2');
    expect(useShowStore.getState().selectedCueId).toBeNull();
    expect(useShowStore.getState().isInspectorOpen).toBe(false);
  });

  it('interacts with embedded floating VX dock panic actions and layer toggles', () => {
    render(<Stage3DView rendererFactory={mockControls.rendererFactory} />);

    // Outputs display
    expect(screen.getByText(t('stage3d.outputsLabel'))).toBeInTheDocument();

    // Freeze VX toggle
    const freezeBtn = screen.getByTestId('vx-panic-freeze');
    fireEvent.click(freezeBtn);
    expect(useVisualStore.getState().isFrozen).toBe(true);
    expect(screen.getByText(t('stage3d.frozenVxLabel'))).toBeInTheDocument();

    // Blackout toggle
    const blackoutBtn = screen.getByTestId('vx-panic-blackout');
    fireEvent.click(blackoutBtn);
    expect(useVisualStore.getState().isBlackout).toBe(true);

    // Clear VX
    const clearBtn = screen.getByTestId('vx-panic-clear');
    fireEvent.click(clearBtn);
    expect(useVisualStore.getState().activeLayers.slide).toBe(false);
    expect(useVisualStore.getState().activeLayers.background).toBe(false);
  });

  it('displays active cue HUD information when cue is active', () => {
    useShowStore.setState({
      show: {
        ...useShowStore.getState().show,
        acts: [
          {
            id: 'act-1',
            title: 'Act 1',
            order: 1,
            cues: [
              {
                id: 'cue-1',
                actId: 'act-1',
                cueNumber: '101',
                title: 'Grand Entrance',
                status: 'Go',
                durationMs: 30000,
                totalLightingFixtures: 8,
                totalScreens: 1,
                departments: {
                  lx: {
                    sceneName: 'Amber Glow',
                    intensity: 90,
                    colorPreset: '#f59e0b',
                    fixtureCount: 8,
                  },
                },
              },
            ],
          },
        ],
      },
      activeCueId: 'cue-1',
      standbyCueId: null,
    });

    render(<Stage3DView rendererFactory={mockControls.rendererFactory} />);

    expect(screen.getByText('Cue #101')).toBeTruthy();
    expect(screen.getAllByText('Grand Entrance').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/LX: Amber Glow/i)).toBeTruthy();
  });

  it('renders fallback UI when WebGL is unavailable', () => {
    // Override getContext to return null
    HTMLCanvasElement.prototype.getContext = () => null;

    render(<Stage3DView />);

    expect(screen.getByTestId('webgl-fallback')).toBeTruthy();
    expect(screen.getByText(/Chế độ Fallback Sân Khấu 3D/i)).toBeTruthy();
    expect(screen.getByTestId('stage-footer')).toBeTruthy();
    expect(screen.getByTestId('stage-3d-floating-pill')).toBeTruthy();
    expect(screen.getByTestId('vx-floating-dock')).toBeTruthy();
  });

  it('renders all critical controls and keeps toolbar/footer/dock on a single row for small viewports', () => {
    render(<Stage3DView rendererFactory={mockControls.rendererFactory} />);

    // Critical control buttons must be present and clickable (21.2 R2).
    expect(screen.getByTestId('preset-foh')).toBeInTheDocument();
    expect(screen.getByTestId('preset-topdown')).toBeInTheDocument();
    expect(screen.getByTestId('preset-backstage')).toBeInTheDocument();
    expect(screen.getByTestId('haze-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('beam-show-all')).toBeInTheDocument();
    expect(screen.getByTestId('vx-panic-blackout')).toBeInTheDocument();

    // The pill, footer and dock encode a single-row (flex-nowrap) base layout
    // so they do not wrap into 2 rows on 960×640 / 1000×640 viewports.
    const pill = screen.getByTestId('stage-3d-floating-pill');
    expect(pill.className).toContain('flex-nowrap');

    const footer = screen.getByTestId('stage-footer');
    expect(footer.className).toContain('flex-nowrap');

    const dock = screen.getByTestId('vx-floating-dock');
    expect(dock.className).toContain('flex-nowrap');

    // In-flow (not absolutely positioned), per Light Stage layout discipline.
    expect(pill.className).not.toContain('absolute');
    expect(dock.className).not.toContain('absolute');
  });

  it('switches camera preset buttons on click and keeps controls in single row', () => {
    render(<Stage3DView rendererFactory={mockControls.rendererFactory} />);

    const topDownBtn = screen.getByTestId('preset-topdown');
    fireEvent.click(topDownBtn);
    expect(topDownBtn.className).toContain('bg-accent');

    const backstageBtn = screen.getByTestId('preset-backstage');
    fireEvent.click(backstageBtn);
    expect(backstageBtn.className).toContain('bg-accent');

    // Pill stays single-row after interaction.
    const pill = screen.getByTestId('stage-3d-floating-pill');
    expect(pill.className).toContain('flex-nowrap');
  });
});
