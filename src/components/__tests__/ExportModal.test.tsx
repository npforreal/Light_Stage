import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ExportModal } from '../export/ExportModal';
import { useShowStore } from '../../store/useShowStore';
import { createDefaultShow } from '../../types/stage';
import { t, useLocaleStore } from '../../i18n';

describe('ExportModal Component', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'vi' });
    const show = createDefaultShow('Export Test Show');
    useShowStore.getState().loadShow(show);
  });

  it('renders modal options when open', () => {
    const onClose = vi.fn();
    render(<ExportModal isOpen={true} onClose={onClose} />);

    expect(screen.getByText(t('exportModal.title'))).toBeInTheDocument();
    expect(screen.getByText(t('exportModal.printPdfCueSheet'))).toBeInTheDocument();
    expect(screen.getByText(t('exportModal.downloadCueSheetCsv'))).toBeInTheDocument();
    expect(screen.getByText(t('exportModal.downloadHardwareCsv'))).toBeInTheDocument();
    expect(screen.getByText(t('exportModal.printPdfLightPlot'))).toBeInTheDocument();
    expect(screen.getByText(t('exportModal.downloadProjectFile'))).toBeInTheDocument();
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(<ExportModal isOpen={false} onClose={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('switches role filter button including Stage (ST)', () => {
    render(<ExportModal isOpen={true} onClose={vi.fn()} />);

    const lxButton = screen.getByRole('button', { name: 'LX' });
    fireEvent.click(lxButton);
    expect(lxButton).toHaveClass('bg-accent');

    const stButton = screen.getByRole('button', { name: t('exportModal.roleStage') });
    expect(stButton).toBeInTheDocument();
    fireEvent.click(stButton);
    expect(stButton).toHaveClass('bg-accent');
  });

  it('uses accessible button elements for export cards', () => {
    render(<ExportModal isOpen={true} onClose={vi.fn()} />);

    const pdfButton = screen.getByRole('button', {
      name: (content) => content.includes(t('exportModal.printPdfCueSheet')),
    });
    expect(pdfButton).toBeInTheDocument();
    expect(pdfButton.tagName.toLowerCase()).toBe('button');

    const csvButton = screen.getByRole('button', {
      name: (content) => content.includes(t('exportModal.downloadCueSheetCsv')),
    });
    expect(csvButton).toBeInTheDocument();
    expect(csvButton.tagName.toLowerCase()).toBe('button');
  });

  it('calls onClose when close button clicked', () => {
    const onClose = vi.fn();
    render(<ExportModal isOpen={true} onClose={onClose} />);

    const closeBtn = screen.getByRole('button', { name: t('common.close') });
    fireEvent.click(closeBtn);

    expect(onClose).toHaveBeenCalled();
  });

  it('renders in English when locale is switched', () => {
    useLocaleStore.setState({ locale: 'en' });
    render(<ExportModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByText('Export & Print Reports')).toBeInTheDocument();
    expect(screen.getByText('Print / Save PDF Cue Sheet')).toBeInTheDocument();
  });
});
