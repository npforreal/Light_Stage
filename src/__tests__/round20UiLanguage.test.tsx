import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CueInspector } from '../components/CueInspector';
import { StageClockWindow } from '../components/StageClockWindow';
import { RundownTable } from '../components/rundown/RundownTable';
import { Stage3DView } from '../components/stage/Stage3DView';
import { TimelineTracks } from '../components/timeline/TimelineTracks';
import { useLocaleStore } from '../i18n';
import { setupWebGLMock, WebGLMockControls } from './helpers/mockWebGL';
import { useShowStore } from '../store/useShowStore';
import { useStageStore } from '../store/useStageStore';
import { useVisualStore } from '../store/useVisualStore';
import { STAGE_PRESETS } from '../types/virtualStage';
import { createDefaultShow } from '../types/stage';

const VI_DIACRITICS = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứữựỳýỷỹỵđĐ]/;
const ENGLISH_UI_LEAKS =
  /\b(?:screens?|fixtures?|enabled|power|dimmer|configuration|outputs?|standard|visual|loop|audio|preset|overrun|active)\b/i;

let webGL: WebGLMockControls;

function prepareShow() {
  const show = createDefaultShow('S1');
  const cue = show.acts[0].cues[0];
  cue.title = 'C1';
  cue.departments.lx!.sceneName = '';
  cue.departments.vx!.contentName = '';
  cue.departments.sq!.trackName = '';
  cue.departments.st!.actionDescription = '';
  show.acts[0].title = 'A1';

  useShowStore.getState().loadShow(show);
  useShowStore.setState({
    activeCueId: cue.id,
    standbyCueId: null,
    selectedCueId: cue.id,
    isInspectorOpen: true,
  });
  useStageStore.setState({
    config: JSON.parse(JSON.stringify(STAGE_PRESETS.EndStage)),
    selectedFixtureId: null,
    selectedScreenId: null,
    cameraView: 'foh',
  });
  useVisualStore.setState({
    isFrozen: false,
    isBlackout: false,
    activeLayers: { background: true, slide: true, overlay: false },
  });
}

function getRenderedChrome(container: HTMLElement): string {
  const attributes = Array.from(
    container.querySelectorAll<HTMLElement>('[title], [aria-label], [placeholder]')
  )
    .map(
      (element) =>
        `${element.getAttribute('title') ?? ''} ${element.getAttribute('aria-label') ?? ''} ${element.getAttribute('placeholder') ?? ''}`
    )
    .join(' ');
  return `${container.textContent ?? ''} ${attributes}`;
}

describe('Round 20 UI language contract', () => {
  beforeEach(() => {
    localStorage.clear();
    webGL = setupWebGLMock();
    prepareShow();
  });

  afterEach(() => {
    cleanup();
    webGL.restore();
    vi.restoreAllMocks();
  });

  it.each(['vi', 'en'] as const)('renders main calling views in %s without language leaks', (locale) => {
    act(() => {
      useLocaleStore.setState({ locale });
      document.documentElement.lang = locale;
    });

    const { container } = render(
      <>
        <RundownTable />
        <TimelineTracks />
        <CueInspector />
        <Stage3DView rendererFactory={webGL.rendererFactory} />
        <StageClockWindow />
      </>
    );
    const chrome = getRenderedChrome(container);

    if (locale === 'vi') {
      expect(document.documentElement.lang).toBe('vi');
      expect(chrome).toMatch(VI_DIACRITICS);
      const englishLeak = chrome.match(ENGLISH_UI_LEAKS);
      const leakStart = Math.max(0, (englishLeak?.index ?? 0) - 60);
      const leakEnd = (englishLeak?.index ?? 0) + 100;
      expect(englishLeak, `Unexpected English UI copy near: "${chrome.slice(leakStart, leakEnd)}"`).toBeNull();
    } else {
      expect(document.documentElement.lang).toBe('en');
      expect(chrome).not.toMatch(VI_DIACRITICS);
    }
  });
});
