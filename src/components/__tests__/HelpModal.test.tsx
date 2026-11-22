import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { HelpModal } from '../HelpModal';
import { t, useLocaleStore } from '../../i18n';

describe('HelpModal Component', () => {
  it('renders modal content when open in Vietnamese', () => {
    useLocaleStore.setState({ locale: 'vi' });
    const onClose = vi.fn();
    render(<HelpModal isOpen={true} onClose={onClose} />);

    expect(screen.getByText(t('help.title'))).toBeInTheDocument();
    expect(screen.getByText(t('help.goAction'))).toBeInTheDocument();
    expect(screen.getByText(t('help.standbyAction'))).toBeInTheDocument();
    expect(screen.getByText(t('help.holdAction'))).toBeInTheDocument();
    expect(screen.getByText(t('help.lockGuideTitle'))).toBeInTheDocument();
  });

  it('renders modal content dynamically in English when switched', () => {
    useLocaleStore.setState({ locale: 'en' });
    const onClose = vi.fn();
    render(<HelpModal isOpen={true} onClose={onClose} />);

    expect(screen.getByText(t('help.title'))).toBeInTheDocument();
    expect(screen.getByText(t('help.goAction'))).toBeInTheDocument();
    expect(screen.getByText(t('help.standbyAction'))).toBeInTheDocument();
    expect(screen.getByText(t('help.holdAction'))).toBeInTheDocument();
    expect(screen.getByText(t('help.lockGuideTitle'))).toBeInTheDocument();
  });

  it('does not render when isOpen is false', () => {
    const { container } = render(<HelpModal isOpen={false} onClose={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('calls onClose when close button is clicked', () => {
    const onClose = vi.fn();
    render(<HelpModal isOpen={true} onClose={onClose} />);

    const closeBtn = screen.getByRole('button', { name: t('common.close') });
    fireEvent.click(closeBtn);

    expect(onClose).toHaveBeenCalled();
  });

  it('calls onClose when Escape key is pressed', () => {
    const onClose = vi.fn();
    render(<HelpModal isOpen={true} onClose={onClose} />);

    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
