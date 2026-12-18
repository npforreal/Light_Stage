import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { StageClockWindow } from '../StageClockWindow';
import {
  broadcastStageClock,
  subscribeStageClock,
  openStageClockWindow,
  DEFAULT_STAGE_CLOCK_STATE,
  StageClockState,
  STAGE_CLOCK_STORAGE_KEY,
  OpenStageClockResult,
} from '../../services/stageClockSync';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { t, useLocaleStore } from '../../i18n';

vi.mock('@tauri-apps/api/webviewWindow', () => {
  const WebviewWindow = vi.fn(function MockWebviewWindow() {});
  (WebviewWindow as unknown as Record<string, unknown>).getByLabel = vi.fn();
  return { WebviewWindow };
});

const mockedGetByLabel = (
  WebviewWindow as unknown as { getByLabel: ReturnType<typeof vi.fn> }
).getByLabel;

function setTauri(enabled: boolean): void {
  if (enabled) {
    (window as unknown as Record<string, unknown>).__TAURI__ = true;
  } else {
    delete (window as unknown as Record<string, unknown>).__TAURI__;
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  }
}

describe('Stage Confidence Clock Component & Sync Service', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('StageClockWindow Component Rendering', () => {
    it('renders giant countdown timer, active cue, and standby cue', () => {
      const customState: StageClockState = {
        ...DEFAULT_STAGE_CLOCK_STATE,
        showTitle: 'Gala Night 2026',
        activeCueNumber: '02',
        activeCueTitle: 'Mở màn — Vũ khúc Ánh Sáng',
        standbyCueNumber: '03',
        standbyCueTitle: 'MC Giới thiệu Đại biểu',
        cueStatus: 'Go',
        cueRemainingMs: 185000, // 03:05
        cueElapsedMs: 15000,
        cueDurationMs: 200000,
        masterElapsedMs: 345000, // 05:45
        deltaMs: -15000, // -00:15
        isOverrun: false,
        isRunning: true,
        isPaused: false,
        timestamp: Date.now(),
      };

      render(<StageClockWindow overrideState={customState} />);

      expect(screen.getByText('Gala Night 2026')).toBeInTheDocument();
      expect(screen.getByTestId('active-cue-title')).toHaveTextContent('Mở màn — Vũ khúc Ánh Sáng');
      expect(screen.getByText('CUE 02')).toBeInTheDocument();
      expect(screen.getByTestId('giant-countdown')).toHaveTextContent('03:05');
      expect(screen.getByTestId('standby-cue-title')).toHaveTextContent('[03] MC Giới thiệu Đại biểu');
      expect(screen.getByTestId('master-elapsed-time')).toHaveTextContent('05:45');
      expect(screen.getByTestId('show-delta-time')).toHaveTextContent('-00:15');
      expect(screen.getByTestId('stage-status-badge')).toHaveTextContent('GO');
    });

    it('renders overrun visual alert when cue exceeds scheduled duration', () => {
      const overrunState: StageClockState = {
        ...DEFAULT_STAGE_CLOCK_STATE,
        activeCueTitle: 'Tiết mục Kéo dài',
        cueStatus: 'Go',
        cueRemainingMs: -45000, // -00:45
        cueElapsedMs: 165000,
        cueDurationMs: 120000,
        isOverrun: true,
        isRunning: true,
        isPaused: false,
        timestamp: Date.now(),
      };

      render(<StageClockWindow overrideState={overrunState} />);

      expect(screen.getByTestId('giant-countdown')).toHaveTextContent('-00:45');
      expect(screen.getByTestId('stage-status-badge')).toHaveTextContent(
        t('stageClock.overrun').toUpperCase()
      );
      expect(screen.getByTestId('overrun-alert-label')).toBeInTheDocument();
      expect(screen.getByTestId('giant-countdown')).toHaveClass('text-status-danger');
    });

    it('handles fullscreen toggle button and keyboard F shortcut', async () => {
      const requestFullscreenMock = vi.fn().mockResolvedValue(undefined);
      const exitFullscreenMock = vi.fn().mockResolvedValue(undefined);

      document.documentElement.requestFullscreen = requestFullscreenMock;
      document.exitFullscreen = exitFullscreenMock;

      render(<StageClockWindow />);

      const fullscreenBtn = screen.getByRole('button', { name: /toàn màn hình/i });
      fireEvent.click(fullscreenBtn);
      expect(requestFullscreenMock).toHaveBeenCalled();

      // Trigger 'f' keydown event
      fireEvent.keyDown(window, { key: 'f' });
      expect(requestFullscreenMock).toHaveBeenCalledTimes(2);
    });

    it('renders and invokes onClose callback when provided', () => {
      const onClose = vi.fn();
      render(<StageClockWindow onClose={onClose} />);

      const closeBtn = screen.getByRole('button', { name: /đóng cửa sổ/i });
      fireEvent.click(closeBtn);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('adapts labels, title, and buttons when locale is switched to en', () => {
      useLocaleStore.setState({ locale: 'en' });
      render(<StageClockWindow onClose={vi.fn()} />);

      expect(document.title).toContain('Stage Confidence Clock');
      expect(screen.getByRole('button', { name: /fullscreen/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /close window/i })).toBeInTheDocument();
      expect(screen.getByText('Show time')).toBeInTheDocument();
      expect(screen.getByText('Show delta')).toBeInTheDocument();
      expect(screen.getByText('Next Standby')).toBeInTheDocument();
    });
  });

  describe('Stage Clock Sync Service', () => {
    it('broadcasts state to localStorage and invokes subscriber callback', () => {
      const callback = vi.fn();
      const unsubscribe = subscribeStageClock(callback);

      act(() => {
        broadcastStageClock({
          showTitle: 'Broadcasted Show',
          cueRemainingMs: 75000,
          cueStatus: 'Standby',
        });
      });

      // Stored in localStorage
      const stored = localStorage.getItem(STAGE_CLOCK_STORAGE_KEY);
      expect(stored).not.toBeNull();
      const parsed = JSON.parse(stored!);
      expect(parsed.showTitle).toBe('Broadcasted Show');
      expect(parsed.cueRemainingMs).toBe(75000);

      unsubscribe();
    });

    it('opens stage clock window using window.open in browser mode', async () => {
      setTauri(false);
      const originalOpen = window.open;
      const mockFocus = vi.fn();
      const mockWindow = { focus: mockFocus } as unknown as Window;
      window.open = vi.fn(() => mockWindow);

      const result: OpenStageClockResult = await openStageClockWindow();
      expect(window.open).toHaveBeenCalledWith(
        expect.stringContaining('?view=stage-clock'),
        'LightStageConfidenceClock',
        expect.stringContaining('width=1024')
      );
      expect(result.mode).toBe('web');
      expect(result.opened).toBe(true);
      expect(result.blocked).toBe(false);
      expect(result.action).toBe('opened');
      expect(result.result).toBe(mockWindow);
      expect(mockFocus).toHaveBeenCalled();

      window.open = originalOpen;
      setTauri(false);
    });

    it('web: popup blocker blocks window.open → result.blocked is true', async () => {
      setTauri(false);
      const originalOpen = window.open;
      window.open = vi.fn(() => null);

      const result: OpenStageClockResult = await openStageClockWindow();
      expect(window.open).toHaveBeenCalled();
      expect(result.mode).toBe('web');
      expect(result.opened).toBe(false);
      expect(result.blocked).toBe(true);
      expect(result.action).toBe('blocked');
      expect(result.result).toBeNull();

      window.open = originalOpen;
      setTauri(false);
    });
  });

  describe('Stage Clock Sync Service - Tauri branch', () => {
    beforeEach(() => {
      mockedGetByLabel.mockReset();
    });

    it('tauri: refocuses existing stage-clock window (unminimize → show → setFocus)', async () => {
      setTauri(true);
      const mockUnminimize = vi.fn().mockResolvedValue(undefined);
      const mockShow = vi.fn().mockResolvedValue(undefined);
      const mockSetFocus = vi.fn().mockResolvedValue(undefined);
      const existing = { unminimize: mockUnminimize, show: mockShow, setFocus: mockSetFocus };
      mockedGetByLabel.mockResolvedValue(existing as unknown as never);

      const result: OpenStageClockResult = await openStageClockWindow();

      expect(mockedGetByLabel).toHaveBeenCalledWith('stage-clock');
      expect(mockUnminimize).toHaveBeenCalledTimes(1);
      expect(mockShow).toHaveBeenCalledTimes(1);
      expect(mockSetFocus).toHaveBeenCalledTimes(1);
      expect(result.mode).toBe('tauri');
      expect(result.opened).toBe(true);
      expect(result.blocked).toBe(false);
      expect(result.action).toBe('refocused');
      expect(result.result).toBeNull();

      setTauri(false);
    });

    it('tauri: creates a new stage-clock window when none exists', async () => {
      setTauri(true);
      mockedGetByLabel.mockResolvedValue(undefined as unknown as never);

      const result: OpenStageClockResult = await openStageClockWindow();

      expect(mockedGetByLabel).toHaveBeenCalledWith('stage-clock');
      expect(result.mode).toBe('tauri');
      expect(result.opened).toBe(true);
      expect(result.blocked).toBe(false);
      expect(result.action).toBe('created');

      setTauri(false);
    });

    it('tauri: falls back to web when WebviewWindow throws', async () => {
      setTauri(true);
      const originalOpen = window.open;
      const mockFocus = vi.fn();
      const mockWindow = { focus: mockFocus } as unknown as Window;
      window.open = vi.fn(() => mockWindow);
      mockedGetByLabel.mockRejectedValue(new Error('tauri unavailable'));

      const result: OpenStageClockResult = await openStageClockWindow();

      expect(result.mode).toBe('web');
      expect(result.opened).toBe(true);
      expect(result.blocked).toBe(false);
      expect(window.open).toHaveBeenCalled();
      expect(mockFocus).toHaveBeenCalled();

      window.open = originalOpen;
      setTauri(false);
    });
  });
});
