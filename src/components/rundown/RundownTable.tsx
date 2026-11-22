import React, { useState, useRef, useEffect } from 'react';
import { formatPlural, useT } from '../../i18n';
import { useShowStore } from '../../store/useShowStore';
import { formatDuration } from '../../store/useClockStore';
import { Cue, CueStatus, DeviceSpecification, LightingColor, sumDeviceCounts } from '../../types/stage';
import { parseTimeString } from '../../services/importer';
import { ClampedPopover } from '../common/ClampedPopover';
import {
  LIGHTING_FIXTURE_TYPES,
  createDeviceSpec,
  formatFixtureSummary,
  getUnclassifiedLabel,
  getCueLightingCount,
  getEditableFixtures,
  hasUnclassifiedFixtures,
  parseFixtureText,
} from '../../services/fixtureModel';
import {
  resolveLightingColorToHex,
  getLightingColorLabel,
} from '../../data/colors';
import {
  kelvinToRgb,
  rgbToHex,
  hexToOklch,
  gamutMap,
} from '../../services/color';
import {
  Play,
  Clock,
  Lightbulb,
  Tv,
  Volume2,
  Users,
  Plus,
  Copy,
  Trash2,
  Pause,
  RotateCcw,
  FastForward,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Check,
  X,
  Palette,
  MoreHorizontal,
} from 'lucide-react';

export type RoleFilter = 'ALL' | 'LX' | 'VX' | 'SQ' | 'ST';

export interface EditingCellState {
  cueId: string;
  field: 'title' | 'duration' | 'lx' | 'vx' | 'sq' | 'st';
}

export const RundownTable: React.FC = () => {
  const t = useT();
  const show = useShowStore((s) => s.show);
  const activeCueId = useShowStore((s) => s.activeCueId);
  const standbyCueId = useShowStore((s) => s.standbyCueId);
  const standbyCue = useShowStore((s) => s.standbyCue);
  const holdCue = useShowStore((s) => s.holdCue);
  const skipCue = useShowStore((s) => s.skipCue);
  const resetCue = useShowStore((s) => s.resetCue);
  const updateCue = useShowStore((s) => s.updateCue);
  const addCue = useShowStore((s) => s.addCue);
  const deleteCue = useShowStore((s) => s.deleteCue);
  const selectedCueId = useShowStore((s) => s.selectedCueId);
  const selectCue = useShowStore((s) => s.selectCue);
  const setInspectorOpen = useShowStore((s) => s.setInspectorOpen);
  const isOperatorLocked = useShowStore((s) => s.isOperatorLocked);
  const triggerOperatorLockFeedback = useShowStore((s) => s.triggerOperatorLockFeedback);
  const clearShow = useShowStore((s) => s.clearShow);

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [editingCell, setEditingCell] = useState<EditingCellState | null>(null);
  const [activeRowMenuCueId, setActiveRowMenuCueId] = useState<string | null>(null);
  const rowMenuRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll with 5-second manual pause (PLAN 18.5, reopened 2026-11-20).
  // Manual intent is detected from real input (wheel / touch / scrollbar drag), never
  // from the `scroll` event: programmatic scrollIntoView fires `scroll` too, which
  // used to re-arm the 5s pause and swallow back-to-back GO calls.
  const MANUAL_SCROLL_PAUSE_MS = 5000;
  const userScrolledAtRef = useRef<number>(0);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  const markManualScroll = () => {
    userScrolledAtRef.current = Date.now();
  };

  useEffect(() => {
    const targetId = activeCueId || standbyCueId;
    if (!targetId) return;

    const scrollToTarget = () => {
      if (Date.now() - userScrolledAtRef.current < MANUAL_SCROLL_PAUSE_MS) return false;
      const rowEl = rowRefs.current[targetId];
      if (!rowEl || typeof rowEl.scrollIntoView !== 'function') return false;
      // Center the live cue so the next (standby) cue stays visible below it.
      rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return true;
    };

    if (scrollToTarget()) return;

    // A manual scroll is still inside its pause window: retry once the operator
    // stops scrolling so a queued GO never leaves the live cue off-screen.
    let attempts = 0;
    let timer = 0;
    const retry = () => {
      if (scrollToTarget()) return;
      if (++attempts >= 10) return;
      timer = window.setTimeout(retry, 1000);
    };
    timer = window.setTimeout(retry, 1000);
    return () => window.clearTimeout(timer);
  }, [activeCueId, standbyCueId]);

  const isDefaultSampleShow =
    show.acts.length === 1 &&
    show.acts[0].cues.length === 1 &&
    show.acts[0].cues[0].title === 'Pre-Show / Walk-in';

  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (rowMenuRef.current && !rowMenuRef.current.contains(e.target as Node)) {
        setActiveRowMenuCueId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveRowMenuCueId(null);
      }
    };
    document.addEventListener('click', handleDocumentClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleDocumentClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Edit draft states
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDuration, setDraftDuration] = useState('');
  const [draftLx, setDraftLx] = useState<{
    sceneName: string;
    fixtureSummary: string;
    fixtures: DeviceSpecification[];
    intensity: number;
    color: LightingColor;
    hex: string;
  }>({
    sceneName: '',
    fixtureSummary: '',
    fixtures: [],
    intensity: 100,
    color: { mode: 'kelvin', kelvin: 3200 },
    hex: '#ffd199',
  });
  const [draftVx, setDraftVx] = useState<{
    contentName: string;
    screenCount: number;
    screenTarget: string;
  }>({ contentName: '', screenCount: 1, screenTarget: 'All' });
  const [draftSq, setDraftSq] = useState<{
    trackName: string;
    volume: number;
  }>({ trackName: '', volume: 80 });
  const [draftSt, setDraftSt] = useState<{
    actionDescription: string;
  }>({ actionDescription: '' });

  // Color picker popover state for LX editing
  const [showColorPopover, setShowColorPopover] = useState(false);
  const [kelvinSliderVal, setKelvinSliderVal] = useState(3200);

  const editContainerRef = useRef<HTMLDivElement>(null);
  const [editAnchor, setEditAnchor] = useState<HTMLElement | null>(null);

  // Close editing on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (editContainerRef.current && !editContainerRef.current.contains(e.target as Node)) {
        // Commit edit when clicking outside
        if (editingCell) {
          commitCurrentEdit();
        }
      }
    };
    if (editingCell) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [editingCell, draftTitle, draftDuration, draftLx, draftVx, draftSq, draftSt]);

  const startEdit = (
    cue: Cue,
    field: EditingCellState['field'],
    anchor?: HTMLElement | null
  ) => {
    if (anchor) setEditAnchor(anchor);
    setEditingCell({ cueId: cue.id, field });
    setShowColorPopover(false);

    if (field === 'title') {
      setDraftTitle(cue.title);
    } else if (field === 'duration') {
      setDraftDuration(formatDuration(cue.durationMs));
    } else if (field === 'lx') {
      const lx = cue.departments.lx;
      const initialColor: LightingColor = lx?.color || (lx?.colorPreset ? { mode: 'rgb', hex: lx.colorPreset } : { mode: 'kelvin', kelvin: 3200 });
      const currentHex = resolveLightingColorToHex(initialColor);
      const initialKelvin = initialColor.mode === 'kelvin' ? initialColor.kelvin : 3200;

      const fixtures = getEditableFixtures(lx);
      setDraftLx({
        sceneName: lx?.sceneName || cue.title,
        fixtureSummary: lx?.fixtureSummary || (fixtures.length ? formatFixtureSummary(fixtures) : ''),
        fixtures,
        intensity: lx?.intensity ?? 100,
        color: initialColor,
        hex: currentHex,
      });
      setKelvinSliderVal(initialKelvin);
    } else if (field === 'vx') {
      const vx = cue.departments.vx;
      setDraftVx({
        contentName: vx?.contentName || t('rundown.defaultVxContent'),
        screenCount: vx?.screenCount ?? cue.totalScreens ?? 1,
        screenTarget: vx?.screenTarget || 'All',
      });
    } else if (field === 'sq') {
      const sq = cue.departments.sq;
      setDraftSq({
        trackName: sq?.trackName || t('rundown.defaultSqTrack'),
        volume: sq?.volume ?? 80,
      });
    } else if (field === 'st') {
      const st = cue.departments.st;
      setDraftSt({
        actionDescription: st?.actionDescription || '',
      });
    }
  };

  const commitCurrentEdit = () => {
    if (!editingCell) return;
    const { cueId, field } = editingCell;
    const cue = useShowStore.getState().getCueById(cueId);
    if (!cue) {
      setEditingCell(null);
      return;
    }

    if (field === 'title') {
      updateCue(cueId, { title: draftTitle.trim() || 'Untitled Cue' });
    } else if (field === 'duration') {
      const parsedSec = parseTimeString(draftDuration);
      updateCue(cueId, { durationMs: parsedSec > 0 ? parsedSec * 1000 : 60000 });
    } else if (field === 'lx') {
      const validFixtures = draftLx.fixtures.filter((f) => Number(f.count) > 0);
      updateCue(cueId, {
        departments: {
          ...cue.departments,
          lx: {
            ...cue.departments.lx,
            sceneName: draftLx.sceneName.trim(),
            fixtures: validFixtures.length > 0 ? validFixtures : undefined,
            fixtureCount: sumDeviceCounts(validFixtures),
            fixtureSummary:
              draftLx.fixtureSummary.trim() ||
              (validFixtures.length > 0 ? formatFixtureSummary(validFixtures) : undefined),
            intensity: Math.max(0, Math.min(100, Number(draftLx.intensity))),
            color: draftLx.color,
            colorPreset: draftLx.hex,
          },
        },
      });
    } else if (field === 'vx') {
      updateCue(cueId, {
        departments: {
          ...cue.departments,
          vx: {
            ...cue.departments.vx,
            contentName: draftVx.contentName.trim(),
            screenCount: Math.max(0, Number(draftVx.screenCount) || 0),
            screenTarget: draftVx.screenTarget.trim() || 'All',
          },
        },
      });
    } else if (field === 'sq') {
      updateCue(cueId, {
        departments: {
          ...cue.departments,
          sq: {
            ...cue.departments.sq,
            trackName: draftSq.trackName.trim(),
            volume: Math.max(0, Math.min(100, Number(draftSq.volume))),
          },
        },
      });
    } else if (field === 'st') {
      updateCue(cueId, {
        departments: {
          ...cue.departments,
          st: {
            ...cue.departments.st,
            actionDescription: draftSt.actionDescription.trim(),
          },
        },
      });
    }

    setEditingCell(null);
    setShowColorPopover(false);
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setShowColorPopover(false);
  };

  const handleDuplicateCue = (cue: Cue) => {
    addCue(
      cue.actId,
      {
        title: `${cue.title} (Copy)`,
        durationMs: cue.durationMs,
        notes: cue.notes,
        departments: JSON.parse(JSON.stringify(cue.departments)),
      },
      cue.id
    );
  };

  const handleDeleteCue = (cueId: string) => {
    deleteCue(cueId);
  };

  const handleAddCueBelow = (cue: Cue) => {
    addCue(cue.actId, { title: 'New Cue', durationMs: 60000 }, cue.id);
  };

  // Keyboard navigation for inline inputs
  const handleInputKeyDown = (
    e: React.KeyboardEvent,
    nextField?: EditingCellState['field']
  ) => {
    // Crucial: Stop space key from triggering GO when inside an input or textarea
    if (e.code === 'Space') {
      e.stopPropagation();
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      commitCurrentEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      cancelEdit();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      commitCurrentEdit();
      if (editingCell && nextField) {
        const cue = useShowStore.getState().getCueById(editingCell.cueId);
        if (cue) {
          startEdit(cue, nextField);
        }
      }
    }
  };

  // Gamut check helper
  const isOutOfGamut = (hex: string): boolean => {
    try {
      const lch = hexToOklch(hex);
      return gamutMap(lch).outOfGamut;
    } catch {
      return false;
    }
  };

  // Unified cue status badges with consistent icon + color
  const renderStatusBadge = (status: CueStatus, isActive: boolean, isStandby: boolean) => {
    // 18.2: Hold takes precedence over active GO
    if (status === 'Hold') {
      return (
        <span
          data-testid="status-badge-hold"
          className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-black bg-status-hold/20 text-status-hold border border-status-hold/60 ring-2 ring-status-hold/40 animate-pulse"
        >
          <Pause className="h-3 w-3 fill-current" aria-hidden="true" />
          <span>{t('rundown.statusHold')}</span>
        </span>
      );
    }
    if (isActive || status === 'Go') {
      return (
        <span
          data-testid="status-badge-go"
          className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-bold bg-status-go/20 text-status-go border border-status-go/60 ring-2 ring-status-go/40 animate-pulse"
        >
          <Play className="h-3 w-3 fill-current" aria-hidden="true" />
          <span>{t('rundown.statusGo')}</span>
          <span className="relative flex h-2 w-2 ml-0.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-status-go opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-status-go" />
          </span>
        </span>
      );
    }
    if (isStandby || status === 'Standby') {
      return (
        <span
          data-testid="status-badge-standby"
          className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-bold bg-status-standby/20 text-status-standby border border-status-standby/60 ring-1 ring-status-standby/40"
        >
          <AlertCircle className="h-3 w-3" aria-hidden="true" />
          <span>{t('rundown.statusStandby')}</span>
        </span>
      );
    }
    if (status === 'Skip') {
      return (
        <span
          data-testid="status-badge-skip"
          className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium bg-surface-2 text-content-3 border border-border-default line-through"
        >
          <FastForward className="h-3 w-3" aria-hidden="true" />
          <span>{t('rundown.statusSkip')}</span>
        </span>
      );
    }
    if (status === 'Completed') {
      return (
        <span
          data-testid="status-badge-completed"
          className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium bg-surface-2 text-content-3 border border-border-default/60"
        >
          <CheckCircle2 className="h-3 w-3 text-status-go/70" aria-hidden="true" />
          <span>{t('rundown.statusCompleted')}</span>
        </span>
      );
    }
    // Pending
    return (
      <span
        data-testid="status-badge-pending"
        className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium bg-surface-2/60 text-content-3 border border-border-default/40"
      >
        <Clock className="h-3 w-3 text-content-3" aria-hidden="true" />
        <span>{t('rundown.statusPending')}</span>
      </span>
    );
  };

  // Visual row highlight matrix (Active GO, Hold, Standby, Selected/Inspected, Normal)
  const getRowHighlight = (isActive: boolean, isStandby: boolean, isSelected: boolean, isHold?: boolean) => {
    if (isHold) {
      return `bg-status-hold/15 border-l-4 border-l-status-hold ${
        isSelected ? 'ring-2 ring-accent' : 'ring-1 ring-status-hold/40'
      }`;
    }
    if (isActive) {
      return `bg-status-go/10 border-l-4 border-l-status-go ${
        isSelected ? 'ring-2 ring-accent' : 'ring-1 ring-status-go/30'
      }`;
    }
    if (isSelected) {
      return 'bg-surface-2/80 ring-1 ring-accent/60 border-l-4 border-l-accent';
    }
    if (isStandby) {
      return 'bg-status-standby/10 border-l-4 border-l-status-standby';
    }
    return 'border-l-4 border-l-transparent hover:bg-surface-1/60 transition-colors';
  };

  return (
    <div className="flex h-full w-full flex-col bg-surface-0 text-content-1 select-none">
      {/* Table Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default bg-surface-1 px-4 py-2.5 flex-shrink-0">
        <div className="flex items-center gap-2">
<div className="inline-flex rounded bg-surface-2 p-0.5 text-xs border border-border-default">
            {(['ALL', 'LX', 'VX', 'SQ', 'ST'] as RoleFilter[]).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={`rounded px-3 py-1 font-medium transition-colors ${
                  roleFilter === role
                    ? 'bg-accent text-surface-0 font-bold '
                    : 'text-content-3 hover:text-content-1'
                }`}
              >
                {role === 'ALL' ? t('rundown.masterView') : role}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (show.acts.length > 0) {
                const actId = show.acts[0].id;
                addCue(actId, { title: 'New Cue' });
              }
            }}
            className="inline-flex items-center gap-1.5 rounded bg-surface-3 hover:bg-surface-2 border border-border-default px-3 py-1.5 text-xs font-semibold text-content-1 transition-colors"
          >
            <Plus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>{t('rundown.addCue')}</span>
          </button>
        </div>
      </div>

      {/* Sample Cue Banner with Clear to Blank option (PLAN 18.7b) */}
      {isDefaultSampleShow && (
        <div
          data-testid="sample-data-banner"
          data-overlay-zone="sample-data-banner"
          className="flex items-center justify-between px-3 py-1.5 bg-accent/10 border-b border-accent/30 text-xs text-content-1 flex-shrink-0"
        >
          <div className="flex items-center gap-1.5 text-accent font-semibold">
            <span className="rounded bg-accent/20 px-1.5 py-0.5 text-xs font-bold border border-accent/40">
              {t('rundown.sampleDataBadge')}
            </span>
            <span>{t('rundown.sampleDataNotice')}</span>
          </div>
          <button
            type="button"
            onClick={clearShow}
            data-testid="start-from-blank-btn"
            className="rounded bg-surface-2 hover:bg-surface-3 text-content-1 border border-border-default px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer"
          >
            {t('rundown.startFromBlank')}
          </button>
        </div>
      )}

      {/* Table Container */}
      <div
        className="flex-1 overflow-auto"
        data-testid="rundown-scroll-container"
        onWheel={markManualScroll}
        onTouchMove={markManualScroll}
        onPointerDown={(e) => {
          // Scrollbar drags target the scroller itself; row clicks must not pause auto-scroll.
          if (e.target === e.currentTarget) markManualScroll();
        }}
      >
        <table className="w-full border-collapse text-left text-xs min-w-[760px] sm:min-w-0">
          <thead className="sticky top-0 z-10 border-b border-border-default bg-surface-1 text-content-3 font-semibold">
            <tr>
              <th className="py-2.5 px-2.5 w-20 sm:w-24">{t('rundown.thStatus')}</th>
              <th className="py-2.5 px-2 w-12 sm:w-16">{t('rundown.thCueNumber')}</th>
              <th className="py-2.5 px-3 min-w-[150px]">{t('rundown.thTitleDescription')}</th>
              <th className="py-2.5 px-2.5 w-20 sm:w-24">{t('rundown.thDuration')}</th>

              {(roleFilter === 'ALL' || roleFilter === 'LX') && (
                <th className="py-2.5 px-2.5 min-w-[120px] text-dept-lx">
                  <div className="flex items-center gap-1">
                    <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('rundown.thLighting')}</span>
                  </div>
                </th>
              )}

              {(roleFilter === 'ALL' || roleFilter === 'VX') && (
                <th className="py-2.5 px-2.5 min-w-[110px] text-dept-vx">
                  <div className="flex items-center gap-1">
                    <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('rundown.thVisual')}</span>
                  </div>
                </th>
              )}

              {(roleFilter === 'ALL' || roleFilter === 'SQ') && (
                <th className="py-2.5 px-2.5 min-w-[100px] text-dept-sq">
                  <div className="flex items-center gap-1">
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('rundown.thSound')}</span>
                  </div>
                </th>
              )}

              {(roleFilter === 'ALL' || roleFilter === 'ST') && (
                <th className="py-2.5 px-2.5 min-w-[110px] text-dept-st">
                  <div className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('rundown.thStageAction')}</span>
                  </div>
                </th>
              )}

              <th className="py-2.5 px-2.5 text-right w-24">{t('rundown.thActions')}</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border-default/60 font-sans">
            {show.acts.map((act) => (
              <React.Fragment key={act.id}>
                {/* Act Header Banner */}
                <tr className="bg-surface-1 font-semibold text-content-2">
                  <td colSpan={10} className="py-2 px-4 text-xs">
                    <span className="text-content-1 mr-2 font-mono">{act.title}</span>
                    <span className="text-xs font-normal text-content-3">
                      {t('rundown.actCuesCount', { cueText: formatPlural(act.cues.length, 'cues') })}
                    </span>
                  </td>
                </tr>

                {/* Cue Rows */}
                {act.cues.map((cue) => {
                  const isActive = activeCueId === cue.id;
                  const isStandby = standbyCueId === cue.id;
                  const isSelected = selectedCueId === cue.id;
                  const isEditingThisCue = editingCell?.cueId === cue.id;

                  return (
                    <tr
                      key={cue.id}
                      ref={(el) => {
                        rowRefs.current[cue.id] = el;
                      }}
                      data-cue-id={cue.id}
                      data-cue-number={cue.cueNumber}
                      data-cue-status={cue.status}
                      data-cue-active={isActive || undefined}
                      data-cue-standby={isStandby || undefined}
                      onClick={() => {
                        selectCue(cue.id);
                        setInspectorOpen(true);
                      }}
                      className={`transition-colors group/row cursor-pointer min-h-[44px] h-11 ${getRowHighlight(
                        isActive,
                        isStandby,
                        isSelected,
                        cue.status === 'Hold'
                      )}`}
                    >
                      {/* Status Badge */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {renderStatusBadge(cue.status, isActive, isStandby)}
                      </td>

                      {/* Cue Number */}
                      <td className="py-2.5 px-3 font-mono font-bold text-content-1">
                        {cue.cueNumber}
                      </td>

                      {/* Title & Description Cell */}
                      <td
                        className="py-2.5 px-4 cursor-pointer"
                        onDoubleClick={(e) => startEdit(cue, 'title', e.currentTarget)}
                      >
                        {isEditingThisCue && editingCell.field === 'title' ? (
                          <div ref={editContainerRef} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              onKeyDown={(e) => handleInputKeyDown(e, 'duration')}
                              className="rounded border border-accent bg-surface-2 px-2 py-1 text-xs text-content-1 focus:outline-none w-full"
                              autoFocus
                            />
                            <button
                              aria-label={t('common.save')}
                              type="button"
                              onClick={commitCurrentEdit}
                              className="rounded bg-accent/20 px-2 py-1 text-xs font-medium text-accent hover:bg-accent/30"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div
                            onClick={(e) => startEdit(cue, 'title', e.currentTarget)}
                            className="group flex flex-col"
                            title={t('rundown.editTitleTooltip')}
                          >
                            <span className="font-medium text-content-1 group-hover:text-accent flex items-center gap-1.5">
                              <span>{cue.title}</span>
                              {isDefaultSampleShow && cue.title === 'Pre-Show / Walk-in' && (
                                <span className="rounded bg-accent/20 text-accent border border-accent/40 px-1.5 py-0.2 text-xs font-semibold select-none">
                                  {t('rundown.sampleDataBadge')}
                                </span>
                              )}
                            </span>
                            {cue.notes && (
                              <span className="text-xs text-content-3 italic">
                                {cue.notes}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Duration Cell */}
                      <td
                        className="py-2.5 px-3 font-mono whitespace-nowrap cursor-pointer"
                        onDoubleClick={(e) => startEdit(cue, 'duration', e.currentTarget)}
                      >
                        {isEditingThisCue && editingCell.field === 'duration' ? (
                          <div ref={editContainerRef} className="flex items-center gap-1">
                            <input
                              type="text"
                              value={draftDuration}
                              onChange={(e) => setDraftDuration(e.target.value)}
                              onKeyDown={(e) => handleInputKeyDown(e, 'lx')}
                              className="w-16 rounded border border-accent bg-surface-2 px-1.5 py-1 text-xs text-content-1 focus:outline-none"
                              placeholder="01:00"
                              autoFocus
                            />
                            <button
                              aria-label={t('common.save')}
                              type="button"
                              onClick={commitCurrentEdit}
                              className="rounded bg-accent/20 p-1 text-accent"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <div
                            onClick={(e) => startEdit(cue, 'duration', e.currentTarget)}
                            className="flex items-center gap-1.5 text-content-2 hover:text-accent"
                            title={t('rundown.editDurationTooltip')}
                          >
                            <Clock className="h-3 w-3 text-content-3" aria-hidden="true" />
                            <span>{formatDuration(cue.durationMs)}</span>
                          </div>
                        )}
                      </td>

                      {/* Lighting (LX) Cell & Popover Editor */}
                      {(roleFilter === 'ALL' || roleFilter === 'LX') && (
                        <td
                          className="py-2.5 px-3 relative"
                          onDoubleClick={(e) => startEdit(cue, 'lx', e.currentTarget)}
                        >
                          {isEditingThisCue && editingCell.field === 'lx' ? (
                            <ClampedPopover
                              anchor={editAnchor}
                              width={288}
                              popoverRef={editContainerRef}
                              className="rounded border border-border-default bg-surface-1 p-3 shadow-lg space-y-2.5 text-xs text-content-1 animate-in fade-in zoom-in-95"
                            >
                              <div className="flex items-center justify-between border-b border-border-default pb-1.5">
                                <span className="font-bold text-dept-lx flex items-center gap-1.5">
                                  <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.editLxTitle')}</span>
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    aria-label={t('common.save')}
                                    type="button"
                                    onClick={commitCurrentEdit}
                                    className="rounded p-1 text-status-go hover:bg-surface-2"
                                    title={`${t('common.save')} (Enter)`}
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    aria-label={t('common.cancel')}
                                    type="button"
                                    onClick={cancelEdit}
                                    className="rounded p-1 text-content-3 hover:bg-surface-2"
                                    title={`${t('common.cancel')} (Esc)`}
                                  >
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>

                              {/* Title / Scene Name */}
                              <div>
                                <label className="text-xs font-semibold text-content-3 block mb-0.5">
                                  {t('inspector.sceneNameLabel')}
                                </label>
                                <input
                                  type="text"
                                  value={draftLx.sceneName}
                                  onChange={(e) => setDraftLx({ ...draftLx, sceneName: e.target.value })}
                                  onKeyDown={(e) => handleInputKeyDown(e, 'vx')}
                                  className="w-full rounded border border-border-default bg-surface-0 px-2 py-1 text-xs text-content-1 focus:border-dept-lx focus:outline-none"
                                  placeholder={t('rundown.lxScenePlaceholder')}
                                  autoFocus
                                />
                              </div>

                              {/* Fixtures: quick entry + structured rows (single source of truth) */}
                              <div className="space-y-1.5">
                                <div>
                                  <label className="text-xs font-semibold text-content-3 block mb-0.5">
                                    {t('rundown.quickFixtureHelp')}
                                  </label>
                                  <input
                                    type="text"
                                    value={draftLx.fixtureSummary}
                                    onChange={(e) => {
                                      const text = e.target.value;
                                      const parsed = parseFixtureText(text);
                                      setDraftLx((prev) => ({
                                        ...prev,
                                        fixtureSummary: text,
                                        fixtures:
                                          text.trim() === ''
                                            ? []
                                            : parsed.length > 0
                                              ? parsed
                                              : prev.fixtures,
                                      }));
                                    }}
                                    onKeyDown={(e) => handleInputKeyDown(e, 'vx')}
                                    className="w-full rounded border border-border-default bg-surface-0 px-2 py-1 text-xs text-content-1 focus:border-dept-lx focus:outline-none"
                                    placeholder={t('rundown.quickFixtureEntryPlaceholder')}
                                  />
                                </div>

                                <div className="rounded border border-border-default bg-surface-0/60">
                                  <div className="flex items-center justify-between border-b border-border-subtle px-2 py-1">
                                    <span className="text-xs font-semibold text-content-3">
                                      {t('rundown.fixturesList')}
                                    </span>
                                    <span className="font-mono text-xs font-bold text-dept-lx">
                                      {t('rundown.fixturesTotalCount', { count: sumDeviceCounts(draftLx.fixtures) })}
                                    </span>
                                  </div>

                                  <div className="max-h-40 divide-y divide-border-subtle overflow-y-auto">
                                    {draftLx.fixtures.length === 0 && (
                                      <p className="px-2 py-2 text-xs text-content-3">
                                        {t('rundown.noFixturesHint')}
                                      </p>
                                    )}
                                    {draftLx.fixtures.map((fixture) => {
                                      const knownType = LIGHTING_FIXTURE_TYPES.includes(
                                        fixture.subType as never
                                      )
                                        ? fixture.subType
                                        : 'Other';
                                      return (
                                        <div
                                          key={fixture.id}
                                          className="grid grid-cols-[1fr_48px_1fr_22px] items-center gap-1 px-1.5 py-1"
                                        >
                                          <select
                                            value={knownType}
                                            onChange={(e) => {
                                              const subType = e.target.value;
                                              setDraftLx((prev) => {
                                                const fixtures = prev.fixtures.map((f) =>
                                                  f.id === fixture.id
                                                    ? {
                                                        ...f,
                                                        subType,
                                                        name: subType === 'Other' ? getUnclassifiedLabel() : subType,
                                                      }
                                                    : f
                                                );
                                                return {
                                                  ...prev,
                                                  fixtures,
                                                  fixtureSummary: formatFixtureSummary(fixtures),
                                                };
                                              });
                                            }}
                                            className="w-full rounded border border-border-default bg-surface-0 px-1 py-0.5 text-xs text-content-1 focus:border-dept-lx focus:outline-none"
                                            title={t('rundown.fixtureType')}
                                          >
                                            {LIGHTING_FIXTURE_TYPES.map((type) => (
                                              <option key={type} value={type}>
                                                {type === 'Other' ? getUnclassifiedLabel() : type}
                                              </option>
                                            ))}
                                          </select>
                                          <input
                                            type="number"
                                            min="1"
                                            value={fixture.count}
                                            onChange={(e) => {
                                              const count = Number(e.target.value);
                                              setDraftLx((prev) => {
                                                const fixtures = prev.fixtures.map((f) =>
                                                  f.id === fixture.id ? { ...f, count } : f
                                                );
                                                return {
                                                  ...prev,
                                                  fixtures,
                                                  fixtureSummary: formatFixtureSummary(fixtures),
                                                };
                                              });
                                            }}
                                            onKeyDown={(e) => handleInputKeyDown(e, 'vx')}
                                            className="w-full rounded border border-border-default bg-surface-0 px-1 py-0.5 text-center font-mono text-xs text-content-1 focus:border-dept-lx focus:outline-none"
                                            title={t('rundown.fixtureCount')}
                                          />
                                          <input
                                            type="text"
                                            list="lx-position-options"
                                            value={fixture.position || ''}
                                            onChange={(e) => {
                                              const position = e.target.value.trim() || undefined;
                                              setDraftLx((prev) => {
                                                const fixtures = prev.fixtures.map((f) =>
                                                  f.id === fixture.id ? { ...f, position } : f
                                                );
                                                return {
                                                  ...prev,
                                                  fixtures,
                                                  fixtureSummary: formatFixtureSummary(fixtures),
                                                };
                                              });
                                            }}
                                            onKeyDown={(e) => handleInputKeyDown(e, 'vx')}
                                            className="w-full rounded border border-border-default bg-surface-0 px-1 py-0.5 text-xs text-content-1 focus:border-dept-lx focus:outline-none"
                                            placeholder={t('rundown.fixturePosition')}
                                            title={t('rundown.fixturePositionHint')}
                                          />
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setDraftLx((prev) => {
                                                const fixtures = prev.fixtures.filter(
                                                  (f) => f.id !== fixture.id
                                                );
                                                return {
                                                  ...prev,
                                                  fixtures,
                                                  fixtureSummary: formatFixtureSummary(fixtures),
                                                };
                                              })
                                            }
                                            className="rounded p-0.5 text-content-3 hover:bg-surface-2 hover:text-status-hold"
                                            title={t('rundown.deleteFixture')}
                                          >
                                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  <div className="flex items-center justify-between border-t border-border-subtle px-1.5 py-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDraftLx((prev) => {
                                          const fixtures = [
                                            ...prev.fixtures,
                                            createDeviceSpec({
                                              name: 'Wash',
                                              subType: 'Wash',
                                              count: 1,
                                            }),
                                          ];
                                          return {
                                            ...prev,
                                            fixtures,
                                            fixtureSummary: formatFixtureSummary(fixtures),
                                          };
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold text-dept-lx hover:bg-surface-2"
                                    >
                                      <Plus className="h-3 w-3" aria-hidden="true" />
                                      <span>{t('rundown.addFixture')}</span>
                                    </button>
                                    {hasUnclassifiedFixtures(draftLx.fixtures) && (
                                      <span
                                        className="inline-flex items-center gap-1 text-xs text-status-standby"
                                        title={t('rundown.unrecognizedFixtureTitle')}
                                      >
                                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                        <span>{getUnclassifiedLabel()}</span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <datalist id="lx-position-options">
                                {[
                                  'FOH',
                                  'Truss',
                                  'Back',
                                  'Back-L',
                                  'Back-R',
                                  'Mid',
                                  'Floor',
                                  'SideBoom',
                                  'Ladder',
                                  'BoxBoom',
                                ].map((position) => (
                                  <option key={position} value={position} />
                                ))}
                              </datalist>

                              {/* Intensity Slider */}
                              <div>
                                <div className="flex justify-between items-center mb-0.5">
                                  <label className="text-xs font-semibold text-content-3">
                                    {t('rundown.intensityLabel')}
                                  </label>
                                  <span className="font-mono text-xs text-dept-lx font-bold">
                                    {draftLx.intensity}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min="0"
                                  max="100"
                                  value={draftLx.intensity}
                                  onChange={(e) => setDraftLx({ ...draftLx, intensity: Number(e.target.value) })}
                                  className="w-full h-1.5 rounded appearance-none bg-surface-2 accent-dept-lx cursor-pointer"
                                />
                              </div>

                              {/* Color Picker & Gamut */}
                              <div className="border-t border-border-subtle pt-2">
                                <div className="flex justify-between items-center mb-1.5">
                                  <label className="text-xs font-semibold text-content-3 flex items-center gap-1">
                                    <Palette className="h-3 w-3" aria-hidden="true" />
                                    <span>{t('rundown.colorLabel')}</span>
                                  </label>
                                  <div
                                    className="flex items-center gap-1.5 rounded px-1.5 py-0.5 bg-surface-0 border border-border-default cursor-pointer"
                                    onClick={() => setShowColorPopover(!showColorPopover)}
                                  >
                                    <span
                                      className="h-3 w-3 rounded-full border border-black/50"
                                      style={{ backgroundColor: draftLx.hex }}
                                    />
                                    <span className="font-mono text-xs text-content-2">
                                      {getLightingColorLabel(draftLx.color)}
                                    </span>
                                  </div>
                                </div>

                                {/* Preset Swatches */}
                                <div className="grid grid-cols-5 gap-1 mb-2">
                                  {[
                                    { label: '2700K', color: { mode: 'kelvin', kelvin: 2700 } as LightingColor, hex: '#ffb366' },
                                    { label: '3200K', color: { mode: 'kelvin', kelvin: 3200 } as LightingColor, hex: '#ffd199' },
                                    { label: '5600K', color: { mode: 'kelvin', kelvin: 5600 } as LightingColor, hex: '#fffaed' },
                                    { label: 'L201', color: { mode: 'gel', code: 'L201' } as LightingColor, hex: '#38bdf8' },
                                    { label: 'L204', color: { mode: 'gel', code: 'L204' } as LightingColor, hex: '#fb923c' },
                                    { label: t('rundown.colorRed'), color: { mode: 'name', name: t('rundown.colorRedName') } as LightingColor, hex: '#ef4444' },
                                    { label: t('rundown.colorGreen'), color: { mode: 'name', name: t('rundown.colorGreenName') } as LightingColor, hex: '#22c55e' },
                                    { label: t('rundown.colorBlue'), color: { mode: 'name', name: t('rundown.colorBlueName') } as LightingColor, hex: '#3b82f6' },
                                    { label: 'Amber', color: { mode: 'name', name: 'Amber' } as LightingColor, hex: '#f59e0b' },
                                    { label: 'Cyan', color: { mode: 'name', name: 'Cyan' } as LightingColor, hex: '#06b6d4' },
                                  ].map((p, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => {
                                        setDraftLx({
                                          ...draftLx,
                                          color: p.color,
                                          hex: p.hex,
                                        });
                                        if (p.color.mode === 'kelvin') {
                                          setKelvinSliderVal(p.color.kelvin);
                                        }
                                      }}
                                      className="flex flex-col items-center gap-0.5 rounded p-1 hover:bg-surface-2 transition-colors border border-border-subtle"
                                      title={p.label}
                                    >
                                      <span
                                        className="h-3 w-3 rounded-full border border-black/40"
                                        style={{ backgroundColor: p.hex }}
                                      />
                                      <span className="text-xs font-mono truncate w-full text-center">
                                        {p.label}
                                      </span>
                                    </button>
                                  ))}
                                </div>

                                {/* Kelvin Slider */}
                                <div>
                                  <div className="flex justify-between items-center text-xs text-content-3 mb-0.5">
                                    <span>{t('rundown.kelvinSliderLabel')}</span>
                                    <span className="font-mono font-bold text-dept-lx">{kelvinSliderVal}K</span>
                                  </div>
                                  <input
                                    type="range"
                                    min="1800"
                                    max="8000"
                                    step="100"
                                    value={kelvinSliderVal}
                                    onChange={(e) => {
                                      const k = Number(e.target.value);
                                      setKelvinSliderVal(k);
                                      const rgb = kelvinToRgb(k);
                                      const hex = rgbToHex(rgb);
                                      setDraftLx({
                                        ...draftLx,
                                        color: { mode: 'kelvin', kelvin: k },
                                        hex,
                                      });
                                    }}
                                    className="w-full h-1.5 rounded appearance-none bg-surface-2 accent-dept-lx cursor-pointer"
                                  />
                                </div>

                                {/* Hex Input & Gamut Warning */}
                                <div className="flex items-center gap-2 mt-2">
                                  <div className="flex items-center gap-1 w-full">
                                    <span className="text-xs text-content-3">{t('rundown.hexLabel')}</span>
                                    <input
                                      type="text"
                                      value={draftLx.hex}
                                      onChange={(e) => {
                                        const h = e.target.value;
                                        setDraftLx({
                                          ...draftLx,
                                          hex: h,
                                          color: { mode: 'rgb', hex: h },
                                        });
                                      }}
                                      className="w-24 rounded border border-border-default bg-surface-0 px-1.5 py-0.5 font-mono text-xs text-content-1 focus:border-dept-lx focus:outline-none"
                                    />
                                  </div>
                                  {isOutOfGamut(draftLx.hex) && (
                                    <div
                                      className="flex items-center gap-1 text-xs text-status-standby bg-status-standby/15 border border-status-standby/40 rounded px-1.5 py-0.5 whitespace-nowrap"
                                      title={t('rundown.outOfGamutWarningTitle')}
                                    >
                                      <AlertTriangle className="h-3 w-3 text-status-standby flex-shrink-0" aria-hidden="true" />
                                      <span>{t('rundown.gamutWarningLabel')}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </ClampedPopover>
                          ) : (
                            <div
                              onClick={(e) => startEdit(cue, 'lx', e.currentTarget)}
                              className="flex flex-col gap-1 cursor-pointer group"
                              title={t('rundown.editLxCellTitle')}
                            >
                              <span className="text-content-1 group-hover:text-dept-lx">
                                {cue.departments.lx?.sceneName || t('rundown.defaultLxScene')}
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center rounded bg-dept-lx/10 px-1.5 py-0.2 text-xs font-mono text-dept-lx border border-dept-lx/30">
                                  {formatPlural(getCueLightingCount(cue), 'fixtures')}
                                </span>
                                {cue.departments.lx && (
                                  <div className="inline-flex items-center gap-1 rounded bg-surface-2 border border-border-default px-1.5 py-0.5 text-xs font-mono group-hover:border-dept-lx transition-colors">
                                    <span
                                      className="h-2 w-2 rounded-full border border-black/40 flex-shrink-0"
                                      style={{
                                        backgroundColor: resolveLightingColorToHex(
                                          cue.departments.lx.color || cue.departments.lx.colorPreset
                                        ),
                                      }}
                                    />
                                    <span className="text-content-2">
                                      {getLightingColorLabel(
                                        cue.departments.lx.color || cue.departments.lx.colorPreset
                                      )}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </td>
                      )}

                      {/* Visual (VX) Cell & Inline Editor */}
                      {(roleFilter === 'ALL' || roleFilter === 'VX') && (
                        <td
                          className="py-2.5 px-3 relative"
                          onDoubleClick={(e) => startEdit(cue, 'vx', e.currentTarget)}
                        >
                          {isEditingThisCue && editingCell.field === 'vx' ? (
                            <ClampedPopover
                              anchor={editAnchor}
                              width={256}
                              popoverRef={editContainerRef}
                              className="rounded border border-border-default bg-surface-1 p-3 shadow-lg space-y-2 text-xs text-content-1 animate-in fade-in zoom-in-95"
                            >
                              <div className="flex items-center justify-between border-b border-border-default pb-1">
                                <span className="font-bold text-dept-vx flex items-center gap-1">
                                  <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.editVxTitle')}</span>
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    aria-label={t('common.save')}
                                    type="button"
                                    onClick={commitCurrentEdit}
                                    className="rounded p-1 text-status-go hover:bg-surface-2"
                                    title={`${t('common.save')} (Enter)`}
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    aria-label={t('common.cancel')}
                                    type="button"
                                    onClick={cancelEdit}
                                    className="rounded p-1 text-content-3 hover:bg-surface-2"
                                    title={`${t('common.cancel')} (Esc)`}
                                  >
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>

                              <div>
                                <label className="text-xs font-semibold text-content-3 block mb-0.5">
                                  {t('inspector.contentNameLabel')}
                                </label>
                                <input
                                  type="text"
                                  value={draftVx.contentName}
                                  onChange={(e) => setDraftVx({ ...draftVx, contentName: e.target.value })}
                                  onKeyDown={(e) => handleInputKeyDown(e, 'sq')}
                                  className="w-full rounded border border-border-default bg-surface-0 px-2 py-1 text-xs text-content-1 focus:border-dept-vx focus:outline-none"
                                  placeholder={t('rundown.vxContentPlaceholder')}
                                  autoFocus
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="text-xs font-semibold text-content-3 block mb-0.5">
                                    {t('rundown.screenCount')}
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    value={draftVx.screenCount}
                                    onChange={(e) => setDraftVx({ ...draftVx, screenCount: Number(e.target.value) })}
                                    onKeyDown={(e) => handleInputKeyDown(e, 'sq')}
                                    className="w-full rounded border border-border-default bg-surface-0 px-2 py-1 text-xs text-content-1 focus:border-dept-vx focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="text-xs font-semibold text-content-3 block mb-0.5">
                                    {t('rundown.screenTarget')}
                                  </label>
                                  <input
                                    type="text"
                                    value={draftVx.screenTarget}
                                    onChange={(e) => setDraftVx({ ...draftVx, screenTarget: e.target.value })}
                                    onKeyDown={(e) => handleInputKeyDown(e, 'sq')}
                                    className="w-full rounded border border-border-default bg-surface-0 px-2 py-1 text-xs text-content-1 focus:border-dept-vx focus:outline-none"
                                    placeholder={t('rundown.vxScreenTargetPlaceholder')}
                                  />
                                </div>
                              </div>
                            </ClampedPopover>
                          ) : (
                            <div
                              onClick={(e) => startEdit(cue, 'vx', e.currentTarget)}
                              className="flex flex-col gap-0.5 cursor-pointer group"
                              title={t('rundown.editVxCellTitle')}
                            >
                              <span className="text-content-1 group-hover:text-dept-vx">
                                {cue.departments.vx?.contentName || t('rundown.defaultVxContent')}
                              </span>
                              <span className="inline-flex w-fit items-center rounded bg-dept-vx/10 px-1.5 py-0.2 text-xs font-mono text-dept-vx border border-dept-vx/30">
                                {formatPlural(cue.totalScreens, 'screens')}
                              </span>
                            </div>
                          )}
                        </td>
                      )}

                      {/* Sound (SQ) Cell & Inline Editor */}
                      {(roleFilter === 'ALL' || roleFilter === 'SQ') && (
                        <td
                          className="py-2.5 px-3 relative"
                          onDoubleClick={(e) => startEdit(cue, 'sq', e.currentTarget)}
                        >
                          {isEditingThisCue && editingCell.field === 'sq' ? (
                            <ClampedPopover
                              anchor={editAnchor}
                              width={256}
                              popoverRef={editContainerRef}
                              className="rounded border border-border-default bg-surface-1 p-3 shadow-lg space-y-2 text-xs text-content-1 animate-in fade-in zoom-in-95"
                            >
                              <div className="flex items-center justify-between border-b border-border-default pb-1">
                                <span className="font-bold text-dept-sq flex items-center gap-1">
                                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.editSqTitle')}</span>
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    aria-label={t('common.save')}
                                    type="button"
                                    onClick={commitCurrentEdit}
                                    className="rounded p-1 text-status-go hover:bg-surface-2"
                                    title={`${t('common.save')} (Enter)`}
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    aria-label={t('common.cancel')}
                                    type="button"
                                    onClick={cancelEdit}
                                    className="rounded p-1 text-content-3 hover:bg-surface-2"
                                    title={`${t('common.cancel')} (Esc)`}
                                  >
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>

                              <div>
                                <label className="text-xs font-semibold text-content-3 block mb-0.5">
                                  {t('inspector.trackNameLabel')}
                                </label>
                                <input
                                  type="text"
                                  value={draftSq.trackName}
                                  onChange={(e) => setDraftSq({ ...draftSq, trackName: e.target.value })}
                                  onKeyDown={(e) => handleInputKeyDown(e, 'st')}
                                  className="w-full rounded border border-border-default bg-surface-0 px-2 py-1 text-xs text-content-1 focus:border-dept-sq focus:outline-none"
                                  placeholder={t('rundown.sqTrackPlaceholder')}
                                  autoFocus
                                />
                              </div>

                              <div>
                                <div className="flex justify-between items-center mb-0.5">
                                  <label className="text-xs font-semibold text-content-3">
                                    {t('rundown.volumeLabel')}
                                  </label>
                                  <span className="font-mono text-xs text-dept-sq font-bold">
                                    {draftSq.volume}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min="0"
                                  max="100"
                                  value={draftSq.volume}
                                  onChange={(e) => setDraftSq({ ...draftSq, volume: Number(e.target.value) })}
                                  className="w-full h-1.5 rounded appearance-none bg-surface-2 accent-dept-sq cursor-pointer"
                                />
                              </div>
                            </ClampedPopover>
                          ) : (
                            <div
                              onClick={(e) => startEdit(cue, 'sq', e.currentTarget)}
                              className="cursor-pointer group"
                              title={t('rundown.editSqCellTitle')}
                            >
                              <span className="text-content-1 group-hover:text-dept-sq">
                                {cue.departments.sq?.trackName || t('rundown.defaultSqTrack')}
                              </span>
                            </div>
                          )}
                        </td>
                      )}

                      {/* Stage Action (ST) Cell & Inline Editor */}
                      {(roleFilter === 'ALL' || roleFilter === 'ST') && (
                        <td
                          className="py-2.5 px-3 relative"
                          onDoubleClick={(e) => startEdit(cue, 'st', e.currentTarget)}
                        >
                          {isEditingThisCue && editingCell.field === 'st' ? (
                            <ClampedPopover
                              anchor={editAnchor}
                              width={288}
                              popoverRef={editContainerRef}
                              className="rounded border border-border-default bg-surface-1 p-3 shadow-lg space-y-2 text-xs text-content-1 animate-in fade-in zoom-in-95"
                            >
                              <div className="flex items-center justify-between border-b border-border-default pb-1">
                                <span className="font-bold text-dept-st flex items-center gap-1">
                                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.editStTitle')}</span>
                                </span>
                                <div className="flex items-center gap-1">
                                  <button
                                    aria-label={t('common.save')}
                                    type="button"
                                    onClick={commitCurrentEdit}
                                    className="rounded p-1 text-status-go hover:bg-surface-2"
                                    title={`${t('common.save')} (Enter)`}
                                  >
                                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    aria-label={t('common.cancel')}
                                    type="button"
                                    onClick={cancelEdit}
                                    className="rounded p-1 text-content-3 hover:bg-surface-2"
                                    title={`${t('common.cancel')} (Esc)`}
                                  >
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>

                              <div>
                                <label className="text-xs font-semibold text-content-3 block mb-0.5">
                                  {t('inspector.actionDescLabel')}
                                </label>
                                <textarea
                                  rows={2}
                                  value={draftSt.actionDescription}
                                  onChange={(e) => setDraftSt({ ...draftSt, actionDescription: e.target.value })}
                                  onKeyDown={(e) => handleInputKeyDown(e)}
                                  className="w-full rounded border border-border-default bg-surface-0 px-2 py-1 text-xs text-content-1 focus:border-dept-st focus:outline-none"
                                  placeholder={t('rundown.stageActionPlaceholder')}
                                  autoFocus
                                />
                              </div>
                            </ClampedPopover>
                          ) : (
                            <div
                              onClick={(e) => startEdit(cue, 'st', e.currentTarget)}
                              className="cursor-pointer group"
                              title={t('rundown.editStCellTitle')}
                            >
                              <span className="text-content-2 group-hover:text-dept-st">
                                {cue.departments.st?.actionDescription || '—'}
                              </span>
                            </div>
                          )}
                        </td>
                      )}

                      {/* Calling Actions & Row Actions: Subtle STBY Button & Minimal ··· Menu */}
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {/* Standby Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (isOperatorLocked) {
                                triggerOperatorLockFeedback(t('rundown.operatorLockAlert'));
                                return;
                              }
                              standbyCue(cue.id);
                            }}
                            disabled={isOperatorLocked}
                            aria-disabled={isOperatorLocked || undefined}
                            className={`rounded px-2.5 py-1 text-xs font-bold transition-colors ${
                              isOperatorLocked
                                ? 'opacity-40 cursor-not-allowed bg-surface-2 text-content-3 border border-border-default'
                                : isStandby
                                ? 'bg-status-standby text-surface-0 ring-2 ring-status-standby'
                                : 'bg-status-standby/20 text-status-standby hover:bg-status-standby/30 border border-status-standby/40'
                            }`}
                            title={isOperatorLocked ? t('rundown.lockedCueTitle') : isStandby ? t('rundown.isStandbyTitle') : t('rundown.setStandbyTitle')}
                          >
                            {t('rundown.stbyButton')}
                          </button>

                          {/* Secondary Operations Dropdown (···) */}
                          <div
                            className="relative inline-block text-left"
                            ref={activeRowMenuCueId === cue.id ? rowMenuRef : null}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveRowMenuCueId((prev) => (prev === cue.id ? null : cue.id));
                              }}
                              title={t('rundown.moreOptions')}
                              aria-label={t('rundown.moreOptions')}
                              className="rounded p-1 text-content-3 hover:text-content-1 hover:bg-surface-2 transition-colors"
                            >
                              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                            </button>

                            {activeRowMenuCueId === cue.id && (
                              <div
                                data-overlay-zone="popover"
                                className="absolute right-0 top-full mt-1 w-44 rounded border border-border-default bg-surface-1 shadow-lg z-30 py-1 text-xs text-content-1"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveRowMenuCueId(null);
                                    handleAddCueBelow(cue);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-surface-2 text-left text-content-2 hover:text-accent"
                                  title={t('rundown.addBelow')}
                                >
                                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.addBelow')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveRowMenuCueId(null);
                                    handleDuplicateCue(cue);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-surface-2 text-left text-content-2 hover:text-content-1"
                                  title={t('rundown.duplicateCue')}
                                >
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.duplicateCue')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveRowMenuCueId(null);
                                    if (isOperatorLocked) {
                                      triggerOperatorLockFeedback(t('rundown.operatorLockAlert'));
                                      return;
                                    }
                                    holdCue(cue.id);
                                  }}
                                  aria-disabled={isOperatorLocked || undefined}
                                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                                    isOperatorLocked
                                      ? 'opacity-40 cursor-not-allowed text-content-3'
                                      : 'hover:bg-surface-2 text-content-2 hover:text-status-hold'
                                  }`}
                                  title={isOperatorLocked ? t('rundown.lockedCueTitle') : t('rundown.holdCueTitle')}
                                >
                                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.holdCue')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveRowMenuCueId(null);
                                    if (isOperatorLocked) {
                                      triggerOperatorLockFeedback(t('rundown.operatorLockAlert'));
                                      return;
                                    }
                                    skipCue(cue.id);
                                  }}
                                  aria-disabled={isOperatorLocked || undefined}
                                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                                    isOperatorLocked
                                      ? 'opacity-40 cursor-not-allowed text-content-3'
                                      : 'hover:bg-surface-2 text-content-2 hover:text-content-1'
                                  }`}
                                  title={isOperatorLocked ? t('rundown.lockedCueTitle') : t('rundown.skipCueTitle')}
                                >
                                  <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.skipCue')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveRowMenuCueId(null);
                                    if (isOperatorLocked) {
                                      triggerOperatorLockFeedback(t('rundown.operatorLockAlert'));
                                      return;
                                    }
                                    resetCue(cue.id);
                                  }}
                                  aria-disabled={isOperatorLocked || undefined}
                                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                                    isOperatorLocked
                                      ? 'opacity-40 cursor-not-allowed text-content-3'
                                      : 'hover:bg-surface-2 text-content-2 hover:text-content-1'
                                  }`}
                                  title={isOperatorLocked ? t('rundown.lockedCueTitle') : t('rundown.resetCueTitle')}
                                >
                                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.resetCue')}</span>
                                </button>
                                <div className="my-1 border-t border-border-subtle" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveRowMenuCueId(null);
                                    handleDeleteCue(cue.id);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 hover:bg-status-danger/10 text-left text-status-danger"
                                  title={t('rundown.deleteCue')}
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{t('rundown.deleteCue')}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
