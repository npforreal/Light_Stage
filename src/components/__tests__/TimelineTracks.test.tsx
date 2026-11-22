import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TimelineTracks } from '../timeline/TimelineTracks';
import { useShowStore } from '../../store/useShowStore';
import { createDefaultShow } from '../../types/stage';
import { t, useLocaleStore } from '../../i18n';

describe('TimelineTracks Component', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'vi' });
    const show = createDefaultShow('Timeline Test');
    useShowStore.getState().loadShow(show);
  });

  it('renders track lanes and cue block', () => {
    render(<TimelineTracks />);

    expect(screen.getByText(t('timeline.masterCue'))).toBeInTheDocument();
    expect(screen.getByText(t('timeline.lxLighting'))).toBeInTheDocument();
    expect(screen.getByText(t('timeline.vxVisuals'))).toBeInTheDocument();
    expect(screen.getByText(t('timeline.sqSound'))).toBeInTheDocument();

    // Cue title displayed in block
    expect(screen.getByText('Pre-Show / Walk-in')).toBeInTheDocument();
  });

  it('adjusts zoom level on zoom button clicks', () => {
    render(<TimelineTracks />);

    expect(screen.getByText('8 px/s')).toBeInTheDocument();

    const zoomInBtn = screen.getByTitle(t('timeline.zoomIn'));
    fireEvent.click(zoomInBtn);

    expect(screen.getByText('11 px/s')).toBeInTheDocument();

    const zoomOutBtn = screen.getByTitle(t('timeline.zoomOut'));
    fireEvent.click(zoomOutBtn);

    expect(screen.getByText('8 px/s')).toBeInTheDocument();
  });
});
