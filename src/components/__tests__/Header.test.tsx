import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Header } from '../Header';
import { useShowStore } from '../../store/useShowStore';
import { createDefaultShow } from '../../types/stage';
import { useLocaleStore, t } from '../../i18n';

describe('Header Component — Unified Command Header (Đợt 14.3 / R3)', () => {
  beforeEach(() => {
    const show = createDefaultShow('Concert Arena Gala');
    useShowStore.getState().loadShow(show);
  });

  it('renders Command Bar (52px) and Workspace Strip (36px) with correct layout zones', () => {
    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
      />
    );

    // Strip 1: Command Bar exact 52px
    const commandBar = screen.getByTestId('header-command-bar');
    expect(commandBar).toBeInTheDocument();
    expect(commandBar.className).toContain('h-[52px]');

    // Strip 2: Workspace Strip exact 36px
    const workspaceStrip = screen.getByTestId('header-workspace-strip');
    expect(workspaceStrip).toBeInTheDocument();
    expect(workspaceStrip.className).toContain('h-[36px]');

    // Command Bar Left Zone: Brand, Title, Clocks, Hardware badges
    expect(screen.getByText('Light Stage')).toBeInTheDocument();
    expect(screen.getByText('Concert Arena Gala')).toBeInTheDocument();
    expect(screen.getByText('Giờ chương trình')).toBeInTheDocument();
    expect(screen.getByText('Thời gian cue còn lại')).toBeInTheDocument();
    expect(screen.getByTestId('header-lx-count')).toBeInTheDocument();
    expect(screen.getByTestId('header-vx-count')).toBeInTheDocument();

    // Workspace Strip Left Zone: View switchers
    expect(screen.getByTitle(t('header.tabRundownTitle'))).toBeInTheDocument();
    expect(screen.getByTitle(t('header.tabSplitTitle'))).toBeInTheDocument();
    expect(screen.getByTitle(t('header.tabTimelineTitle'))).toBeInTheDocument();
    expect(screen.getByTitle(t('header.tabStage3dTitle'))).toBeInTheDocument();

    // Operator Lock toggle
    expect(screen.getByTitle(t('header.operatorLockInactiveTitle'))).toBeInTheDocument();
  });

  it('renders central hero GO button with tactile styling and explicit Space chip', () => {
    const goCueSpy = vi.spyOn(useShowStore.getState(), 'goCue');

    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
      />
    );

    const heroGoBtn = screen.getByTestId('header-hero-go-button');
    expect(heroGoBtn).toBeInTheDocument();
    expect(heroGoBtn.className).toContain('bg-status-go');
    // 17.4: buttons use 4px corner radius (rounded), reserved 4px for controls
    expect(heroGoBtn.className).toContain('rounded');
    expect(heroGoBtn.className).toContain('font-black');

    // Explicit Space chip inside GO button
    expect(heroGoBtn).toHaveTextContent('GO');
    expect(heroGoBtn).toHaveTextContent('Space');

    // Click triggers goCue
    fireEvent.click(heroGoBtn);
    expect(goCueSpy).toHaveBeenCalled();
    goCueSpy.mockRestore();
  });

  it('renders Standby Callout, Standby Next (B), and Hold (Esc) buttons', () => {
    const nextCueSpy = vi.spyOn(useShowStore.getState(), 'nextCue');
    const holdCueSpy = vi.spyOn(useShowStore.getState(), 'holdCue');

    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
      />
    );

    // Standby Callout
    expect(screen.getByText('STBY:')).toBeInTheDocument();

    // Standby Next button
    const nextBtn = screen.getByTitle(t('header.nextStandbyTitle'));
    expect(nextBtn).toBeInTheDocument();
    expect(nextBtn).toHaveTextContent('B');
    fireEvent.click(nextBtn);
    expect(nextCueSpy).toHaveBeenCalled();

    // Hold button
    const holdBtn = screen.getByTitle(t('header.stopClock'));
    expect(holdBtn).toBeInTheDocument();
    expect(holdBtn).toHaveTextContent('Esc');
    fireEvent.click(holdBtn);
    expect(holdCueSpy).toHaveBeenCalled();

    nextCueSpy.mockRestore();
    holdCueSpy.mockRestore();
  });

  it('Admin Dropdown menu toggles and exposes all secondary administration actions', () => {
    const onOpenProject = vi.fn();
    const onImportClick = vi.fn();
    const onExportClick = vi.fn();
    const onHelpClick = vi.fn();

    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={onOpenProject}
        onImportClick={onImportClick}
        onExportClick={onExportClick}
        onHelpClick={onHelpClick}
        wallClock="19:30:00"
      />
    );

    const dropdownContainer = screen.getByTestId('header-admin-menu-dropdown');
    expect(dropdownContainer.className).toContain('hidden');

    // Click MoreHorizontal button to open menu
    const moreBtn = screen.getByTestId('header-admin-menu-button');
    fireEvent.click(moreBtn);
    expect(dropdownContainer.className).not.toContain('hidden');

    // Verify secondary tools exist inside the dropdown
    expect(screen.getByTitle(t('header.audioTitleMute'))).toBeInTheDocument();
    expect(screen.getByTitle(t('header.stageClockTitle'))).toBeInTheDocument();
    expect(screen.getByTitle(t('header.newShowTitle'))).toBeInTheDocument();

    const openProjectBtn = screen.getByTitle(t('header.openProjectTitle'));
    expect(openProjectBtn).toBeInTheDocument();
    fireEvent.click(openProjectBtn);
    expect(onOpenProject).toHaveBeenCalled();

    const importBtn = screen.getByTitle(t('header.importRundownTitle'));
    expect(importBtn).toBeInTheDocument();
    fireEvent.click(importBtn);
    expect(onImportClick).toHaveBeenCalled();

    const exportBtn = screen.getByTitle(t('header.exportReportTitle'));
    expect(exportBtn).toBeInTheDocument();
    fireEvent.click(exportBtn);
    expect(onExportClick).toHaveBeenCalled();

    const helpBtn = screen.getByTitle(t('header.helpTitle'));
    expect(helpBtn).toBeInTheDocument();
    fireEvent.click(helpBtn);
    expect(onHelpClick).toHaveBeenCalled();
  });

  it('allows inline editing of the show title', () => {
    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
      />
    );

    const titleBtn = screen.getByTitle('Bấm để đổi tên show');
    fireEvent.click(titleBtn);

    const input = screen.getByDisplayValue('Concert Arena Gala');
    fireEvent.change(input, { target: { value: 'Super Bowl Halftime Show' } });
    fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });

    expect(useShowStore.getState().show.metadata.title).toBe('Super Bowl Halftime Show');
  });

  it('toggles audio mute', () => {
    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
      />
    );

    const muteBtn = screen.getByTitle(t('header.audioTitleMute'));
    expect(muteBtn).toBeInTheDocument();
    fireEvent.click(muteBtn);

    expect(screen.getByTitle(t('header.audioTitleUnmute'))).toBeInTheDocument();
  });

  it('toggles Operator Lock when clicking lock button', () => {
    const setIsOperatorLocked = vi.fn();

    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={setIsOperatorLocked}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
      />
    );

    const lockBtn = screen.getByTitle(t('header.operatorLockInactiveTitle'));
    fireEvent.click(lockBtn);
    expect(setIsOperatorLocked).toHaveBeenCalledWith(true);
  });

  it('renders Workspace Strip contextual controls, role filters, and Inspector toggle', () => {
    const setViewMode = vi.fn();
    const onRoleFilterChange = vi.fn();
    const onToggleInspector = vi.fn();
    const onAddCue = vi.fn();

    render(
      <Header
        viewMode="split"
        setViewMode={setViewMode}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
        onRoleFilterChange={onRoleFilterChange}
        onToggleInspector={onToggleInspector}
        onAddCue={onAddCue}
      />
    );

    // View mode switcher interactions
    const stageBtn = screen.getByTitle(t('header.tabStage3dTitle'));
    fireEvent.click(stageBtn);
    expect(setViewMode).toHaveBeenCalledWith('stage');

    // Contextual role filters
    expect(screen.getByText(t('header.filter'))).toBeInTheDocument();
    const lxFilterBtn = screen.getByRole('button', { name: 'LX' });
    fireEvent.click(lxFilterBtn);
    expect(onRoleFilterChange).toHaveBeenCalledWith('LX');

    // Add cue button
    const addCueBtn = screen.getByTitle(t('header.addCueTitle'));
    fireEvent.click(addCueBtn);
    expect(onAddCue).toHaveBeenCalled();

    // Cue summary count
    expect(screen.getByText(/1 cue/i)).toBeInTheDocument();

    // Inspector Drawer toggle button with "I" chip
    const inspectorBtn = screen.getByTestId('header-inspector-toggle');
    expect(inspectorBtn).toBeInTheDocument();
    expect(inspectorBtn).toHaveTextContent(t('header.inspector'));
    expect(inspectorBtn).toHaveTextContent('I');
    fireEvent.click(inspectorBtn);
    expect(onToggleInspector).toHaveBeenCalled();
  });

  it('enforces responsive breakpoints to prevent horizontal overflow on <=1280px viewports', () => {
    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
      />
    );

    // 1. Standby Callout is hidden below 2xl (1536px) to prevent 1280px overflow
    const standbyCallout = screen.getByText('STBY:').closest('div');
    expect(standbyCallout?.className).toContain('hidden 2xl:flex');

    // 2. Live Hardware Badges container remains visible down to 960px (PLAN 18.6a: removed hidden xl:flex)
    const lxBadge = screen.getByTestId('header-lx-count');
    const badgesContainer = lxBadge.parentElement;
    expect(badgesContainer?.className).not.toContain('hidden xl:flex');
    expect(badgesContainer?.className).toContain('flex items-center');

    // 3. Status Dot Text ("Đã lưu") is hidden below lg (1024px)
    const statusText = screen.getByText('Đã lưu');
    expect(statusText.className).toContain('hidden lg:inline');

    // 4. Transport Button Labels ("STBY", "Hold") are hidden below lg (1024px)
    const stbyText = screen.getByText('STBY');
    expect(stbyText.className).toContain('hidden lg:inline');
    const holdText = screen.getByText('Hold');
    expect(holdText.className).toContain('hidden lg:inline');

    // 5. Operator Lock Label ("Khóa") is hidden below lg (1024px)
    const lockText = screen.getByText('Khóa');
    expect(lockText.className).toContain('hidden lg:inline');

    // 6. Delta Time block remains visible down to 960px (PLAN 18.6a: removed hidden xl:flex)
    const deltaLabel = screen.getByTestId('header-delta-label-compact');
    const deltaBlock = deltaLabel.closest('div');
    expect(deltaBlock?.className).not.toContain('hidden xl:flex');
    expect(deltaBlock?.className).toContain('flex flex-col');
    // Compact "Delta" below lg, full "(Sớm)/(Trễ)" label from lg up (PLAN 18.6a reopen)
    expect(deltaLabel.className).toContain('lg:hidden');
    expect(screen.getByTestId('header-delta-label-full').className).toContain('hidden lg:inline');

    // 7. Wall Clock block is hidden below 2xl (1536px) to prevent 1280px overflow
    const wallLabel = screen.getByText(t('header.wallClock'));
    const wallBlock = wallLabel.closest('div');
    expect(wallBlock?.className).toContain('hidden 2xl:flex');
  });

  it('keeps the 960px command bar compact so Lock + Tools stay inside the viewport (PLAN 18.6a reopen)', () => {
    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
      />
    );

    // 1. Brand wordmark collapses to the "LS" badge below lg (1024px)
    expect(screen.getByText('Light Stage').className).toContain('hidden lg:inline');

    // 2. Clock labels use short forms below lg, full labels from lg up
    expect(screen.getByText('Giờ').className).toContain('lg:hidden');
    expect(screen.getByText('Cue').className).toContain('lg:hidden');
    expect(screen.getByText('Giờ chương trình').className).toContain('hidden lg:inline');
    expect(screen.getByText('Thời gian cue còn lại').className).toContain('hidden lg:inline');
    expect(screen.getByTestId('header-delta-label-compact').className).toContain('lg:hidden');
    expect(screen.getByTestId('header-delta-label-full').className).toContain('hidden lg:inline');

    // 3. Shortcut kbd chips (B / Esc) collapse below lg; tooltips + aria-label keep them discoverable
    expect(screen.getByText('B').className).toContain('hidden lg:inline');
    expect(screen.getByText('Esc').className).toContain('hidden lg:inline');

    // 4. Hero GO tightens its horizontal padding below lg
    expect(screen.getByTestId('header-hero-go-button').className).toContain('px-4 lg:px-6');

    // 5. Lock and Tools buttons stay present with accessible names (measured 100% clickable at 960px)
    expect(screen.getByTestId('header-operator-lock-button')).toHaveAttribute('aria-label', 'Khóa vận hành');
    expect(screen.getByTestId('header-admin-menu-button')).toHaveAttribute('aria-label', 'Công cụ bổ sung');
  });

  it('dismisses Admin Dropdown menu on Escape key and stops event propagation', () => {
    const holdCueSpy = vi.spyOn(useShowStore.getState(), 'holdCue');

    render(
      <Header
        viewMode="split"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="19:30:00"
      />
    );

    const dropdownContainer = screen.getByTestId('header-admin-menu-dropdown');
    const moreBtn = screen.getByTestId('header-admin-menu-button');

    // Initially closed
    expect(dropdownContainer.className).toContain('hidden');

    // Open dropdown
    fireEvent.click(moreBtn);
    expect(dropdownContainer.className).not.toContain('hidden');

    // Press Escape inside dropdown container or trigger via fireEvent
    fireEvent.keyDown(moreBtn, { key: 'Escape', code: 'Escape' });

    // Dropdown must be closed
    expect(dropdownContainer.className).toContain('hidden');
    // Global cue hold must not have been triggered
    expect(holdCueSpy).not.toHaveBeenCalled();

    // Open dropdown again and press Escape on an item inside the menu
    fireEvent.click(moreBtn);
    expect(dropdownContainer.className).not.toContain('hidden');

    const newProjectBtn = screen.getByTitle(t('header.newShowTitle'));
    fireEvent.keyDown(newProjectBtn, { key: 'Escape', code: 'Escape' });
    expect(dropdownContainer.className).toContain('hidden');
    expect(holdCueSpy).not.toHaveBeenCalled();

    holdCueSpy.mockRestore();
  });

  it('allows switching interface language between Tiếng Việt and English in Tools menu', () => {
    useLocaleStore.setState({ locale: 'vi' });

    render(
      <Header
        viewMode="rundown"
        setViewMode={vi.fn()}
        isOperatorLocked={false}
        setIsOperatorLocked={vi.fn()}
        onOpenProject={vi.fn()}
        onImportClick={vi.fn()}
        onExportClick={vi.fn()}
        onHelpClick={vi.fn()}
        wallClock="12:00:00"
      />
    );

    const moreBtn = screen.getByTestId('header-admin-menu-button');
    fireEvent.click(moreBtn);

    const langSelector = screen.getByTestId('header-language-selector');
    expect(langSelector).toBeInTheDocument();

    const viRadio = screen.getByRole('radio', { name: 'Tiếng Việt' });
    const enRadio = screen.getByRole('radio', { name: 'English' });

    expect(viRadio).toHaveAttribute('aria-checked', 'true');
    expect(enRadio).toHaveAttribute('aria-checked', 'false');

    // Switch to English
    fireEvent.click(enRadio);
    expect(useLocaleStore.getState().locale).toBe('en');
    expect(enRadio).toHaveAttribute('aria-checked', 'true');
    expect(viRadio).toHaveAttribute('aria-checked', 'false');

    // Switch back to Tiếng Việt
    fireEvent.click(viRadio);
    expect(useLocaleStore.getState().locale).toBe('vi');
    expect(viRadio).toHaveAttribute('aria-checked', 'true');
  });
});
