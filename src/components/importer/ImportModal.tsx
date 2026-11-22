import React, { useState } from 'react';
import { useT, useLocaleStore, formatPlural } from '../../i18n';
import {
  parseCsv,
  autoDetectColumnMapping,
  convertRowsToActs,
  formatImportIssueMessage,
  ColumnMapping,
} from '../../services/importer';
import { useShowStore } from '../../store/useShowStore';
import { Upload, FileSpreadsheet, X, Check, Download, Sparkles, AlertTriangle } from 'lucide-react';

export interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// i18n-exempt: user-facing demo data (Vietnamese sample rundown), not UI chrome.
export const SAMPLE_CSV_CONTENT = `STT,Tiết mục,Thời lượng,Ánh sáng,Màn LED,Âm thanh,Hoạt cảnh sân khấu
1.0,Pre-Show / Đón Khách,05:00,12 Wash 3200K + 4 Spot @FOH,Event Logo Loop (1 screen),BGM Lounge Playlist,Mở cửa đón khách vào khán phòng
1.1,Opening Video & Countdown,02:00,16 Beam 350W Strobing + Full Blue,Intro Motion Video (3 screens),Intro Stinger & Countdown 10s,Tắt đèn khán phòng
1.2,Tiết mục Trống Hội Khai Mạc,04:30,24 ParLED Red/Gold + 8 Beam,Visual Lửa Đỏ Cuộn Trào (Main LED),Trống hội live + BGM Hào Hùng,12 vũ công trống hội xuất hiện
1.3,MC Chào Mừng & Giới Thiệu,03:00,Warm Tungsten 3200K + 2 Follow Spot,Key Visual Gala Night (Main Screen),BGM Nhẹ Dưới Lời MC,MC bước ra vị trí Center
1.4,Phát biểu Khai mạc,05:00,Studio Halogen 5600K Key Light,Slide Trình Chiếu Khách Mời,Mic Chủ Tịch 1,Chủ tịch bước lên bục phát biểu
2.0,Văn Nghệ Chào Mừng,04:00,Chùm Beam Hồng/Tím + Haze 40%,Visual Hạt Bụi Vàng Lung Linh,Ca sĩ đơn ca + Mic 2,Ca sĩ bước ra từ cánh gà trái
2.1,Lễ Vinh Danh & Trao Giải,06:00,Spotlight Trao Giải + Pháo Kim Tuyến,Banner Vinh Danh 10 Tập Thể Xuất Sắc,Nhạc Trao Giải Chiến Thắng,Đại diện các đơn vị lên sân khấu`;

export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose }) => {
  const t = useT();
  const locale = useLocaleStore((s) => s.locale);
  const loadShow = useShowStore((s) => s.loadShow);
  const appendActs = useShowStore((s) => s.appendActs);
  const currentShow = useShowStore((s) => s.show);
  const isDirty = useShowStore((s) => s.isDirty);

  const [rawText, setRawText] = useState('');
  const [parsedHeaders, setParsedHeaders] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({ title: '' });
  const [step, setStep] = useState<'input' | 'mapping' | 'preview'>('input');
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [skipMissingTitle, setSkipMissingTitle] = useState(true);

  if (!isOpen) return null;

  const handleProcessCsv = (text: string) => {
    const table = parseCsv(text);
    if (table.length < 2) return;

    const headers = table[0];
    const dataRows = table.slice(1).map((row) => {
      const record: Record<string, string> = {};
      headers.forEach((h, i) => {
        record[h] = row[i] || '';
      });
      return record;
    });

    const detected = autoDetectColumnMapping(headers);
    setParsedHeaders(headers);
    setParsedRows(dataRows);
    setMapping(detected);
    setStep('mapping');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setRawText(content);
        handleProcessCsv(content);
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadSampleCsv = () => {
    const blob = new Blob(['\uFEFF' + SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'LightStage_Sample_Rundown.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePasteFromClipboard = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim().length > 0) {
          setRawText(text);
          handleProcessCsv(text);
          return;
        }
      }
    } catch {
      // Fallback if clipboard permission denied
    }
    // If clipboard read failed or empty, focus textarea
    const textarea = document.querySelector('textarea');
    if (textarea) textarea.focus();
  };

  const handleLoadDemoShow = () => {
    setRawText(SAMPLE_CSV_CONTENT);
    handleProcessCsv(SAMPLE_CSV_CONTENT);
  };

  const handleConfirmImport = () => {
    const result = convertRowsToActs(parsedRows, mapping, 'Act 1', { skipMissingTitle, locale });
    if (result.acts.length === 0) return;

    if (importMode === 'replace') {
      if (isDirty && typeof window !== 'undefined' && window.confirm) {
        const confirmed = window.confirm(
          t('importModal.confirmReplaceUnsaved')
        );
        if (!confirmed) return;
      }
      loadShow({
        ...currentShow,
        acts: result.acts,
        metadata: {
          ...currentShow.metadata,
          updatedAt: new Date().toISOString(),
        },
      });
    } else {
      appendActs(result.acts);
    }

    onClose();
    setStep('input');
    setRawText('');
  };

  const previewResult =
    step === 'mapping' ? convertRowsToActs(parsedRows, mapping, 'Act 1', { skipMissingTitle, locale }) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      data-overlay-zone="modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-2xl rounded border border-border-default bg-surface-1 p-6 shadow-lg text-content-1 flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border-default pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-accent/20 text-accent">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 id="import-modal-title" className="font-bold text-content-1 text-base">
                {t('importModal.title')}
              </h3>
              <p className="text-xs text-content-3">{t('importModal.subtitle')}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('importModal.closeAria')}
            className="rounded p-1 text-content-3 hover:text-content-1 transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {step === 'input' && (
            <div className="space-y-4">
              {/* Grouped Grid (FreeShow Inspiration) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Card 1: Files */}
                <div className="border border-border-default hover:border-accent rounded p-4 bg-surface-0 relative flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-content-3">
                        {t('importModal.dataFileCardTitle')}
                      </span>
                      <span className="rounded bg-surface-2 px-1.5 py-0.5 text-xs font-mono text-accent">
                        {t('importModal.dataFileFormats')}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 my-2">
                      <Upload className="h-6 w-6 text-accent flex-shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-semibold text-content-1">{t('importModal.dragDropText')}</p>
                        <p className="text-xs text-content-3">{t('importModal.dragDropSubtext')}</p>
                      </div>
                    </div>
                  </div>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt"
                    onChange={handleFileUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>

                {/* Card 2: Clipboard (FreeShow Feature) */}
                <div className="border border-border-default hover:border-accent rounded p-4 bg-surface-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-content-3">
                      {t('importModal.clipboardCardTitle')}
                    </span>
                    <span className="rounded bg-status-go/20 text-status-go px-1.5 py-0.5 text-xs font-mono">
                      {t('importModal.clipboardCardBadge')}
                    </span>
                  </div>
                  <p className="text-xs text-content-3 mb-2">
                    {t('importModal.clipboardCardText')}
                  </p>
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-accent/20 hover:bg-accent/30 text-accent font-bold text-xs border border-accent/40 transition-colors"
                    title={t('importModal.pasteFromClipboardTitle')}
                  >
                    <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                    <span>{t('importModal.pasteFromClipboardBtn')}</span>
                  </button>
                </div>
              </div>

              {/* Sample Actions Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded bg-surface-0 border border-border-default text-xs">
                <span className="text-content-3 font-medium text-xs">{t('importModal.noFileNotice')}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSampleCsv}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-2 hover:bg-surface-3 text-content-2 hover:text-content-1 border border-border-default transition-colors text-xs"
                    title={t('importModal.downloadSampleTitle')}
                  >
                    <Download className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>{t('importModal.downloadSampleBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadDemoShow}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-accent/20 hover:bg-accent/30 text-accent font-semibold border border-accent/40 transition-colors text-xs"
                    title={t('importModal.loadDemoTitle')}
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('importModal.loadDemoBtn')}</span>
                  </button>
                </div>
              </div>

              {/* Text Area Manual Paste */}
              <div className="relative">
                <div className="text-xs text-content-3 font-semibold mb-1">
                  {t('importModal.manualPasteLabel')}
                </div>
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={t('importModal.csvPlaceholder')}
                  rows={4}
                  className="w-full rounded border border-border-default bg-surface-0 p-3 font-mono text-xs text-content-1 focus:border-accent focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={!rawText.trim()}
                onClick={() => handleProcessCsv(rawText)}
                className="w-full rounded bg-surface-3 hover:bg-surface-2 disabled:opacity-50 text-content-1 font-semibold py-2.5 text-xs transition-colors border border-border-default"
              >
                {t('importModal.analyzeBtn')}
              </button>
            </div>
          )}

          {step === 'mapping' && (
            <div className="space-y-4 text-xs">
              <div className="rounded bg-surface-2 border border-border-default p-3 text-content-2">
                {t('importModal.headersDetected')}
              </div>

              {previewResult && previewResult.issues.length > 0 && (
                <div data-testid="import-issues-alert" data-overlay-zone="import-warning-banner" className="rounded border border-status-standby/50 bg-status-standby/10 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-status-standby flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      <span>{t('importModal.issuesCount', { count: previewResult.issues.length })}</span>
                    </span>
                    <label className="flex items-center gap-1.5 text-xs text-content-2 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={skipMissingTitle}
                        onChange={(e) => setSkipMissingTitle(e.target.checked)}
                        className="rounded border-border-default text-accent"
                      />
                      <span>{t('importModal.skipMissingTitle')}</span>
                    </label>
                  </div>
                  <ul className="text-xs text-content-2 list-disc list-inside space-y-0.5 max-h-24 overflow-y-auto">
                    {previewResult.issues.map((issue, idx) => (
                      <li key={idx} className="font-mono">
                        {issue.code && issue.params
                          ? formatImportIssueMessage(issue.code, issue.params, locale)
                          : issue.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-content-3 font-semibold mb-1 block">{t('importModal.colTitle')}</label>
                  <select
                    value={mapping.title}
                    onChange={(e) => setMapping({ ...mapping, title: e.target.value })}
                    className="w-full rounded border border-border-default bg-surface-0 p-2 text-content-1"
                  >
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-content-3 font-semibold mb-1 block">{t('importModal.colCueNumber')}</label>
                  <select
                    value={mapping.cueNumber || ''}
                    onChange={(e) => setMapping({ ...mapping, cueNumber: e.target.value || undefined })}
                    className="w-full rounded border border-border-default bg-surface-0 p-2 text-content-1"
                  >
                    <option value="">{t('importModal.autoGenerated')}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-content-3 font-semibold mb-1 block">{t('importModal.colDuration')}</label>
                  <select
                    value={mapping.duration || ''}
                    onChange={(e) => setMapping({ ...mapping, duration: e.target.value || undefined })}
                    className="w-full rounded border border-border-default bg-surface-0 p-2 text-content-1"
                  >
                    <option value="">{t('importModal.defaultDuration')}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-content-3 font-semibold mb-1 block">{t('importModal.colLx')}</label>
                  <select
                    value={mapping.lx || ''}
                    onChange={(e) => setMapping({ ...mapping, lx: e.target.value || undefined })}
                    className="w-full rounded border border-border-default bg-surface-0 p-2 text-content-1"
                  >
                    <option value="">{t('importModal.notSelected')}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-content-3 font-semibold mb-1 block">{t('importModal.colVx')}</label>
                  <select
                    value={mapping.vx || ''}
                    onChange={(e) => setMapping({ ...mapping, vx: e.target.value || undefined })}
                    className="w-full rounded border border-border-default bg-surface-0 p-2 text-content-1"
                  >
                    <option value="">{t('importModal.notSelected')}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-content-3 font-semibold mb-1 block">{t('importModal.colSq')}</label>
                  <select
                    value={mapping.sq || ''}
                    onChange={(e) => setMapping({ ...mapping, sq: e.target.value || undefined })}
                    className="w-full rounded border border-border-default bg-surface-0 p-2 text-content-1"
                  >
                    <option value="">{t('importModal.notSelected')}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-content-3 font-semibold mb-1 block">{t('importModal.colStage')}</label>
                  <select
                    value={mapping.stage || ''}
                    onChange={(e) => setMapping({ ...mapping, stage: e.target.value || undefined })}
                    className="w-full rounded border border-border-default bg-surface-0 p-2 text-content-1"
                  >
                    <option value="">{t('importModal.notSelected')}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-content-3 font-semibold mb-1 block">{t('importModal.importModeLabel')}</label>
                  <div className="flex gap-2 mt-1">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={importMode === 'replace'}
                        onChange={() => setImportMode('replace')}
                        className="text-accent"
                      />
                      <span>{t('importModal.modeReplace')}</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        checked={importMode === 'append'}
                        onChange={() => setImportMode('append')}
                        className="text-accent"
                      />
                      <span>{t('importModal.modeAppend')}</span>
                    </label>
                  </div>
                </div>
              </div>

              {previewResult && (
                <div className="border border-border-default rounded p-3 bg-surface-0 mt-3">
                  <div data-testid="import-stats-summary" className="font-semibold text-content-1 mb-2">
                    {t('importModal.statsSummary', {
                      imported: previewResult.importedCount,
                      skipped: previewResult.skippedCount,
                      defaultDuration: previewResult.defaultDurationCount,
                      acts: previewResult.acts.length,
                    })}
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1">
                    {previewResult.acts.flatMap((a) => a.cues).slice(0, 5).map((c, i) => (
                      <div key={i} className="flex justify-between items-center text-xs py-1 border-b border-border-subtle/40">
                        <span className="font-mono text-accent">{c.cueNumber}</span>
                        <span className="font-medium text-content-1 truncate max-w-[200px]">{c.title}</span>
                        <span className="text-dept-lx">{formatPlural(c.totalLightingFixtures, 'fixtures')}</span>
                        <span className="text-dept-vx">{formatPlural(c.totalScreens, 'screens')}</span>
                      </div>
                    ))}
                    {previewResult.acts.flatMap((a) => a.cues).length > 5 && (
                      <div className="text-xs text-content-3 text-center pt-1">
                        {t('importModal.andMoreCues', {
                          count: previewResult.acts.flatMap((a) => a.cues).length - 5,
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-border-default pt-3 mt-4 flex items-center justify-between">
          {step === 'mapping' ? (
            <>
              <button
                type="button"
                onClick={() => setStep('input')}
                className="rounded bg-surface-2 px-3 py-1.5 text-xs font-semibold text-content-2 hover:bg-surface-3 transition-colors"
              >
                {t('common.back')}
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-1.5 rounded bg-accent hover:bg-accent/90 text-surface-0 px-4 py-1.5 text-xs font-bold transition-colors"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{t('importModal.confirmImportBtn')}</span>
              </button>
            </>
          ) : (
            <div className="flex justify-end w-full">
              <button
                type="button"
                onClick={onClose}
                className="rounded bg-surface-2 px-4 py-1.5 text-xs font-semibold text-content-2 hover:bg-surface-3 transition-colors border border-border-default"
              >
                {t('common.close')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
