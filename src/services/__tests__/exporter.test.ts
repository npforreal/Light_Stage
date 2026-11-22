import { describe, it, expect } from 'vitest';
import {
  generateCueSheetCsv,
  generateHardwareInventoryCsv,
  generateLightPlotHtml,
  generatePrintableCueSheetHtml,
  escapeHtml,
  escapeCsvCell,
} from '../exporter';
import { createDefaultShow } from '../../types/stage';
import { STAGE_PRESETS } from '../../types/virtualStage';

describe('Exporter Service', () => {
  const show = createDefaultShow('Summer Gala 2026');

  describe('generateCueSheetCsv', () => {
    it('generates CSV with UTF-8 BOM and correct headers', () => {
      const csvVi = generateCueSheetCsv(show, 'ALL', 'vi');

      expect(csvVi.startsWith('\uFEFF')).toBe(true);
      expect(csvVi).toContain('STT');
      expect(csvVi).toContain('Pre-Show / Walk-in');
      expect(csvVi).toContain('Summer Gala 2026');

      const csvEn = generateCueSheetCsv(show, 'ALL', 'en');
      expect(csvEn.startsWith('\uFEFF')).toBe(true);
      expect(csvEn).toContain('Cue #');
      expect(csvEn).toContain('Act');
      expect(csvEn).toContain('Title');
      expect(csvEn).toContain('Duration');
    });

    it('filters department columns when a specific role is selected', () => {
      const lxCsv = generateCueSheetCsv(show, 'LX');
      expect(lxCsv).toContain('Ánh sáng (LX)');
      expect(lxCsv).not.toContain('Màn LED (VX)');
      expect(lxCsv).not.toContain('Âm thanh (SQ)');

      const vxCsv = generateCueSheetCsv(show, 'VX');
      expect(vxCsv).toContain('Màn LED (VX)');
      expect(vxCsv).not.toContain('Ánh sáng (LX)');
    });

    it('sanitizes CSV injection vectors starting with =, +, -, @, \\t, \\r', () => {
      expect(escapeCsvCell('=cmd|/C calc')).toBe("'=cmd|/C calc");
      expect(escapeCsvCell('+12345')).toBe("'+12345");
      expect(escapeCsvCell('-SUM(A1:A10)')).toBe("'-SUM(A1:A10)");
      expect(escapeCsvCell('@SUM(A1:A10)')).toBe("'@SUM(A1:A10)");
      expect(escapeCsvCell('Normal text')).toBe('Normal text');
    });
  });

  describe('generateHardwareInventoryCsv', () => {
    it('generates summary and equipment listing in vi and en', () => {
      const csvVi = generateHardwareInventoryCsv(show.acts, 'vi');

      expect(csvVi.startsWith('\uFEFF')).toBe(true);
      expect(csvVi).toContain('TỔNG KẾT THIẾT BỊ SÂN KHẤU');
      expect(csvVi).toContain('Tổng số lượt đèn: 12');
      expect(csvVi).toContain('Tổng số lượt màn LED: 1');

      const csvEn = generateHardwareInventoryCsv(show.acts, 'en');
      expect(csvEn.startsWith('\uFEFF')).toBe(true);
      expect(csvEn).toContain('SHOW HARDWARE SUMMARY');
      expect(csvEn).toContain('Total Lighting Fixtures: 12');
      expect(csvEn).toContain('Total Screens: 1');
    });
  });

  describe('generatePrintableCueSheetHtml', () => {
    it('generates valid printable HTML document with @media print CSS in vi and en', () => {
      const htmlVi = generatePrintableCueSheetHtml(show, 'ALL', 'vi');

      expect(htmlVi).toContain('<!DOCTYPE html>');
      expect(htmlVi).toContain('Summer Gala 2026 — Kịch bản điều phối');
      expect(htmlVi).toContain('@media print');
      expect(htmlVi).toContain('window.print()');
      expect(htmlVi).toContain('Pre-Show / Walk-in');

      const htmlEn = generatePrintableCueSheetHtml(show, 'ALL', 'en');
      expect(htmlEn).toContain('Summer Gala 2026 — Cue Sheet');
      expect(htmlEn).toContain('<html lang="en">');
    });

    it('localizes department headings, units and report label per locale (20.8)', () => {
      const htmlVi = generatePrintableCueSheetHtml(show, 'ALL', 'vi');
      expect(htmlVi).not.toMatch(/Lighting \(LX\)|Visual LED \(VX\)|Sound \(SQ\)/);
      expect(htmlVi).toMatch(/\d+ đèn\)/);

      const htmlEn = generatePrintableCueSheetHtml(show, 'ALL', 'en');
      expect(htmlEn).toMatch(/\(\d+ fixtures?\)/);
      expect(htmlEn).not.toMatch(/\d+ (fix|scr)\)/);

      const csvVi = generateCueSheetCsv(show, 'ALL', 'vi');
      expect(csvVi.split('\n')[0]).not.toContain(': ALL');
      const csvEn = generateCueSheetCsv(show, 'ALL', 'en');
      expect(csvEn.split('\n')[0]).not.toContain(': ALL');
    });

    it('escapes user strings to prevent HTML injection and XSS', () => {
      const xssShow = createDefaultShow('<script>alert("PWNED")</script>');
      xssShow.acts[0].cues[0].title = '<img src=x onerror=alert(1)>';
      xssShow.acts[0].cues[0].notes = 'Danger & "quotes" \'apostrophe\' <tags>';

      const html = generatePrintableCueSheetHtml(xssShow, 'ALL');
      expect(html).not.toContain('<script>alert("PWNED")</script>');
      expect(html).toContain('&lt;script&gt;alert(&quot;PWNED&quot;)&lt;/script&gt;');
      expect(html).not.toContain('<img src=x onerror=alert(1)>');
      expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(html).toContain('Danger &amp; &quot;quotes&quot; &#39;apostrophe&#39; &lt;tags&gt;');
    });

    it('pure escapeHtml works on diverse values', () => {
      expect(escapeHtml(null)).toBe('');
      expect(escapeHtml(undefined)).toBe('');
      expect(escapeHtml('Normal')).toBe('Normal');
      expect(escapeHtml('A & B < C > D "E" \'F\'')).toBe('A &amp; B &lt; C &gt; D &quot;E&quot; &#39;F&#39;');
    });
  });

  describe('generateLightPlotHtml', () => {
    const config = JSON.parse(JSON.stringify(STAGE_PRESETS.EndStage));

    it('renders a printable top-down plot with a numbered fixture schedule in vi and en', () => {
      const htmlVi = generateLightPlotHtml(show, config, 'vi');

      expect(htmlVi).toContain('<!DOCTYPE html>');
      expect(htmlVi).toContain('Sơ đồ Bố trí Đèn');
      expect(htmlVi).toContain('@media print');
      expect(htmlVi).toContain('window.print()');
      expect(htmlVi).toContain('<svg');
      expect(htmlVi).toContain('PLASTER LINE / DOWNSTAGE');
      expect(htmlVi).toContain('AUDIENCE / FOH');
      expect(htmlVi).toContain('<th>Loại</th>');
      expect(htmlVi).toContain('W');
      expect(htmlVi).toContain('Sơ đồ tham khảo');

      const htmlEn = generateLightPlotHtml(show, config, 'en');
      expect(htmlEn).toContain('Light Plot');
      expect(htmlEn).toContain('<th>Type</th>');
    });

    it('lists every enabled fixture and hides disabled ones', () => {
      const rig = JSON.parse(JSON.stringify(STAGE_PRESETS.EndStage));
      rig.fixtures = [
        { id: 'a', type: 'Beam', position: 'Truss', slot: 1, x: -2, y: 3, z: 7, beamAngle: 20, loadWatts: 350, role: 'back', aim: {}, enabled: true },
        { id: 'b', type: 'Wash', position: 'FOH', slot: 2, x: 0, y: -2, z: 6, beamAngle: 30, loadWatts: 500, role: 'front', aim: {}, enabled: false },
      ];

      const html = generateLightPlotHtml(show, rig, 'en');
      expect(html).toContain('Rig: 1 fixtures');
      expect(html).toContain('350 W');
      expect(html).not.toContain('500 W');
    });

    it('handles an empty rig without throwing', () => {
      const html = generateLightPlotHtml(show, { ...config, fixtures: [] }, 'vi');
      expect(html).toContain('Rig chưa khai báo đèn.');
      expect(html).toContain('Giàn: 0 đèn');
    });

    it('escapes show metadata to prevent HTML injection', () => {
      const xssShow = createDefaultShow('<script>alert("PLOT")</script>');
      const html = generateLightPlotHtml(xssShow, config);
      expect(html).not.toContain('<script>alert("PLOT")</script>');
      expect(html).toContain('&lt;script&gt;alert(&quot;PLOT&quot;)&lt;/script&gt;');
    });
  });
});
