import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ImportModal } from '../importer/ImportModal';
import { useShowStore } from '../../store/useShowStore';
import { createDefaultShow } from '../../types/stage';
import { t, useLocaleStore } from '../../i18n';

describe('ImportModal Component', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'vi' });
    const show = createDefaultShow('Import Show');
    useShowStore.getState().loadShow(show);
  });

  it('renders sample CSV download link and sample demo show button', () => {
    render(<ImportModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByText(t('importModal.downloadSampleBtn'))).toBeInTheDocument();
    expect(screen.getByText(t('importModal.loadDemoBtn'))).toBeInTheDocument();
  });

  it('populates and processes CSV when Load Demo Show is clicked in vi', () => {
    render(<ImportModal isOpen={true} onClose={vi.fn()} />);

    const loadDemoBtn = screen.getByText(t('importModal.loadDemoBtn'));
    fireEvent.click(loadDemoBtn);

    expect(screen.getByText(t('importModal.headersDetected'))).toBeInTheDocument();
    expect(screen.getByText(t('importModal.confirmImportBtn'))).toBeInTheDocument();
  });

  it('renders and operates correctly in English when locale is switched', () => {
    useLocaleStore.setState({ locale: 'en' });
    render(<ImportModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByText('Download Sample CSV')).toBeInTheDocument();
    const loadDemoBtn = screen.getByText('Load Sample Show');
    expect(loadDemoBtn).toBeInTheDocument();

    fireEvent.click(loadDemoBtn);
    expect(screen.getByText('Headers detected! Verify or adjust column mappings below:')).toBeInTheDocument();
    expect(screen.getByText('Confirm & Import Cues')).toBeInTheDocument();
  });
});
