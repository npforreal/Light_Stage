import { DeviceSpecification, LightingFixtureType, VisualScreenType, Act, LightingColor } from '../types/stage';
import { NAMED_STAGE_COLORS } from '../data/colors';
import { useLocaleStore, Locale } from '../i18n';

export interface HardwareItemStats {
  name: string;
  category: 'Lighting' | 'Visual';
  subType: string;
  totalInstances: number;
  peakConcurrent: number;
}

export interface ShowHardwareInventory {
  totalLighting: number;
  totalScreens: number;
  peakLighting: number;
  peakScreens: number;
  inventory: Record<string, HardwareItemStats>;
}

/**
 * Detects fixture or screen category & sub-type from a device description name
 */
export function classifyDevice(name: string, defaultCategory: 'Lighting' | 'Visual' = 'Lighting'): {
  category: 'Lighting' | 'Visual';
  subType: LightingFixtureType | VisualScreenType | string;
} {
  const lower = name.toLowerCase();

  // Exclude non-hardware phrases like "party mode", "spare cable"
  if (/\b(?:spare|party|parallel|particle)\b/i.test(lower) && !/\b(?:beam|spot|wash|blinder|follow|laser|strobe|smoke|haze)\b/i.test(lower)) {
    return { category: defaultCategory, subType: 'Other' };
  }

  // Visual / LED Screen / Loops detection with word boundary checks
  if (
    /(?:màn\s+led|led\s+screen|màn\s+hình|led\s+main|led\s+cánh|led\s+sàn|\bbanner\b|\bloop\b|\bvisual\b|\bvideo\b|\bclip\b|\blogo\b)/i.test(lower) ||
    (/\bled\b/i.test(lower) && !/\bpar\s+led\b/i.test(lower)) ||
    defaultCategory === 'Visual'
  ) {
    let subType: VisualScreenType = 'Other';
    if (/(?:main|chính|trung\s+tâm|logo|loop|video|visual|clip)/i.test(lower)) {
      subType = 'MainScreen';
    } else if (/(?:cánh|wing|trái|phải|left|right)/i.test(lower)) {
      subType = 'WingScreen';
    } else if (/(?:sàn|floor)/i.test(lower)) {
      subType = 'FloorScreen';
    } else if (/(?:banner|ribbon|dải)/i.test(lower)) {
      subType = 'Banner';
    }
    return { category: 'Visual', subType };
  }

  // Lighting detection with word boundaries
  if (/\bbeam\b/i.test(lower)) {
    return { category: 'Lighting', subType: 'Beam' };
  }
  if (/\bspot\b/i.test(lower)) {
    return { category: 'Lighting', subType: 'Spot' };
  }
  if (/\bwash\b/i.test(lower)) {
    return { category: 'Lighting', subType: 'Wash' };
  }
  if (/\b(?:parled|par\s+led|par)\b/i.test(lower) && !/\b(?:spare|party|separate)\b/i.test(lower)) {
    return { category: 'Lighting', subType: 'ParLED' };
  }
  if (/\bblinder\b|mặt\s+trời/i.test(lower)) {
    return { category: 'Lighting', subType: 'Blinder' };
  }
  if (/\bfollow\b|rọi/i.test(lower)) {
    return { category: 'Lighting', subType: 'Follow' };
  }
  if (/\blaser\b/i.test(lower)) {
    return { category: 'Lighting', subType: 'Laser' };
  }
  if (/\bstrobe\b|chớp/i.test(lower)) {
    return { category: 'Lighting', subType: 'Strobe' };
  }
  if (/\b(?:smoke|haze|fog)\b|khói/i.test(lower)) {
    return { category: 'Lighting', subType: 'Smoke' };
  }

  return { category: defaultCategory, subType: 'Other' };
}

/**
 * Returns a localized human-readable label for a hardware sub-type
 */
export function getHardwareSubTypeLabel(subType: string, locale?: Locale): string {
  const activeLocale =
    locale || (typeof useLocaleStore !== 'undefined' ? useLocaleStore.getState().locale : 'vi');
  if (activeLocale === 'vi') {
    switch (subType) {
      case 'MainScreen':
        return 'Màn hình chính';
      case 'WingScreen':
        return 'Màn hình cánh';
      case 'FloorScreen':
        return 'Màn hình sàn';
      case 'Banner':
        return 'Banner LED';
      case 'Blinder':
        return 'Đèn Blinder';
      case 'Follow':
        return 'Đèn Follow';
      case 'Strobe':
        return 'Đèn Strobe';
      case 'Smoke':
        return 'Máy khói (Smoke/Haze)';
      case 'Other':
        return 'Khác';
      default:
        return subType;
    }
  }

  switch (subType) {
    case 'MainScreen':
      return 'Main Screen';
    case 'WingScreen':
      return 'Wing Screen';
    case 'FloorScreen':
      return 'Floor Screen';
    case 'Banner':
      return 'LED Banner';
    case 'Follow':
      return 'Followspot';
    case 'Smoke':
      return 'Smoke / Haze';
    default:
      return subType;
  }
}

/**
 * Returns a localized human-readable label for a rig position
 */
export function getPositionLabel(position?: string, locale?: Locale): string {
  if (!position) return '';
  const activeLocale =
    locale || (typeof useLocaleStore !== 'undefined' ? useLocaleStore.getState().locale : 'vi');
  if (activeLocale === 'vi') {
    switch (position) {
      case 'FOH':
        return 'FOH (Trước)';
      case 'Back':
        return 'Sau (Back)';
      case 'Back-L':
        return 'Sau trái (Back-L)';
      case 'Back-R':
        return 'Sau phải (Back-R)';
      case 'Mid':
        return 'Giữa (Mid)';
      case 'Floor':
        return 'Sàn (Floor)';
      case 'SideBoom':
        return 'Cánh gà (Side Boom)';
      case 'Ladder':
        return 'Giàn đứng (Ladder)';
      case 'BoxBoom':
        return 'Hộp cánh (Box Boom)';
      case 'Truss':
        return 'Khung Truss';
      default:
        return position;
    }
  }
  return position;
}

/**
 * Splits a freeform equipment description into individual clauses.
 * Exported so fixture-model parsing can apply the same clause boundaries.
 */
export function splitHardwareClauses(text: string): string[] {
  return text
    .split(/[,+;\n\r&•|]|\band\b|\bvới\b|\bcùng\b/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * True for non-equipment phrases such as "Spare cable 3", "Party mode" or
 * "Ghế MC + Bàn tròn" that must never become a fixture row.
 */
export function isNonHardwareNoise(text: string): boolean {
  const lower = text.toLowerCase();
  if (!/\b(?:spare|party|cable|dây\s+cáp|đạo\s+cụ|ghế|bàn|quạt)\b/i.test(lower)) {
    return false;
  }
  const stripped = lower.replace(/\b(?:spare|party|cable|dây\s+cáp|đạo\s+cụ|ghế|bàn|quạt)\b/gi, '');
  return !/\b(?:beam|spot|wash|par|blinder|follow|laser|strobe|smoke|haze|fog|led|screen|loop|video|visual|logo)\b/i.test(
    stripped
  );
}

/**
 * Checks whether text contains authentic lighting or visual hardware keywords with word boundary
 */
function containsHardwareKeyword(text: string, defaultCategory: 'Lighting' | 'Visual' = 'Lighting'): boolean {
  const lower = text.toLowerCase();
  // Filter out non-fixtures
  if (isNonHardwareNoise(text)) return false;

  if (defaultCategory === 'Visual' && lower.trim().length > 0) {
    return true;
  }

  return (
    /\b(?:beam|spot|wash|parled|par\s+led|par|blinder|follow|laser|strobe|smoke|haze|fog|led|screen|banner|loop|video|visual|logo|clip)\b/i.test(lower) ||
    /(?:màn\s+led|màn\s+hình|mặt\s+trời|rọi|chớp|khói|cây\s+follow)/i.test(lower)
  );
}

/**
 * Extracts an optional rig position from a clause: `@FOH`, `@Back-L`, `(FOH)`, `[Mid]`.
 * Returns the clause with the position marker removed plus a normalized position label.
 */
export function extractPosition(clause: string): { text: string; position?: string } {
  let text = clause;
  let position: string | undefined;

  const atMatch = text.match(/@\s*([\w-]+)/);
  if (atMatch) {
    position = normalizePositionToken(atMatch[1]) ?? atMatch[1];
    text = text.replace(atMatch[0], ' ');
  }

  if (!position) {
    const bracketMatch = text.match(/[\(\[]([^\)\]]+)[\)\]]/);
    if (bracketMatch) {
      const candidate = normalizePositionToken(bracketMatch[1]);
      if (candidate) {
        position = candidate;
        text = text.replace(bracketMatch[0], ' ');
      }
    }
  }

  return { text: text.replace(/\s+/g, ' ').trim(), position };
}

function normalizePositionToken(raw: string): string | undefined {
  const token = raw.trim();
  if (!token || token.length > 24) return undefined;
  if (!/^[A-Za-zÀ-ỹ0-9][\w\- ]*$/.test(token)) return undefined;
  if (!/(?:foh|front|trước|back|sau|mid|giữa|floor|sàn|side|boom|cánh|ladder|box|truss|house|khán)/i.test(token)) {
    return undefined;
  }
  const lower = token.toLowerCase();
  if (/(?:foh|front|trước)/.test(lower)) return 'FOH';
  if (/back\s*[- ]?l/.test(lower)) return 'Back-L';
  if (/back\s*[- ]?r/.test(lower)) return 'Back-R';
  if (/(?:back|sau)/.test(lower)) return 'Back';
  if (/(?:mid|giữa)/.test(lower)) return 'Mid';
  if (/(?:floor|sàn)/.test(lower)) return 'Floor';
  if (/(?:side|boom|cánh)/.test(lower)) return 'SideBoom';
  if (/ladder/.test(lower)) return 'Ladder';
  if (/box/.test(lower)) return 'BoxBoom';
  if (/truss/.test(lower)) return 'Truss';
  return token;
}

/**
 * Extracts individual device specifications and quantities from freeform text.
 * Examples:
 * - "4 Beam 350W + 2 Follow" -> Beam 350W (4), Follow (2)
 * - "Beam x 4 (FOH)" -> Beam (4) @FOH
 * - "Màn LED cánh x 2" -> Màn LED cánh (2)
 * - "Spot 1000W x 4, 12 Par LED" -> Spot 1000W (4), Par LED (12)
 * - "2 cây Follow, 8 cái Beam" -> Follow (2), Beam (8)
 */
export function parseHardwareFromText(
  text: string,
  defaultCategory: 'Lighting' | 'Visual' = 'Lighting'
): DeviceSpecification[] {
  if (!text || typeof text !== 'string') return [];

  // Split into clauses by comma, plus, semicolon, newline, ampersand, or bullet
  const clauses = splitHardwareClauses(text);

  const results: DeviceSpecification[] = [];

  for (const rawClause of clauses) {
    const { text: clause, position } = extractPosition(rawClause);

    // Skip clauses that are false-positive noise
    if (!containsHardwareKeyword(clause || rawClause, defaultCategory)) {
      continue;
    }

    // Separate color/temperature from clause before matching quantity & device name
    const detectedColor = parseLightingColorFromText(clause);
    let clauseForCount = clause;
    if (detectedColor) {
      // Strip Kelvin, e.g. "3200k", "5600K"
      clauseForCount = clauseForCount.replace(/\b\d{4,5}\s*k\b/gi, ' ');
      // Strip Hex e.g. "#ff0000"
      clauseForCount = clauseForCount.replace(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi, ' ');
      // Strip Gel e.g. "L201", "R02"
      clauseForCount = clauseForCount.replace(/\b(?:L\d{2,3}|R\d{2,4})\b/gi, ' ');
      // Strip named colors e.g. "CTO", "Đỏ", "Xanh", "Vàng", "Cam", "Tím", etc.
      if (detectedColor.mode === 'name') {
        const colorNames = [
          'amber', 'hổ phách', 'cto', 'full cto', 'ctb', 'full ctb',
          'đỏ rực', 'đỏ', 'red', 'xanh lá', 'green', 'lục',
          'xanh dương', 'xanh biển', 'xanh lơ', 'xanh đậm', 'xanh', 'blue',
          'vàng tươi', 'vàng', 'yellow', 'màu cam', 'cam', 'orange',
          'tím huế', 'tím', 'purple', 'violet', 'trắng lạnh', 'trắng', 'white',
          'magenta', 'tím hồng', 'hồng', 'pink', 'cyan'
        ];
        const regex = new RegExp(`(^|\\b)(${colorNames.join('|')})(\\b|$)`, 'gi');
        clauseForCount = clauseForCount.replace(regex, ' ');
      }
      clauseForCount = clauseForCount.replace(/\s+/g, ' ').trim();
    }

    let count: number | null = null;
    let cleanName = clauseForCount;

    // Transition pattern: "Blinder 2 -> 0" or "Beam 4 -> 8"
    const transitionMatch = clauseForCount.match(/^(.+?)\s+(\d+)\s*(?:->|→)\s*(\d+)/i);
    if (transitionMatch) {
      cleanName = transitionMatch[1].trim();
      const primaryCount = parseInt(transitionMatch[2], 10);
      count = primaryCount > 0 ? primaryCount : parseInt(transitionMatch[3], 10);
    } else {
      // Pattern 1: Suffix multiplier with optional notes: "Beam x 4 (FOH)", "Spot: 4", "Par LED * 6"
      const suffixMatch = clauseForCount.match(
        /^(.+?)\s*(?:[xX*:]|\bx\b)\s*(\d+)\s*(?:cây|cái|chiếc|bộ|màn|tấm)?(?:\s*(\([^)]+\)|\[[^\]]+\]))?$/i
      );
      if (suffixMatch) {
        cleanName = suffixMatch[3] ? `${suffixMatch[1].trim()} ${suffixMatch[3].trim()}` : suffixMatch[1].trim();
        count = parseInt(suffixMatch[2], 10);
      } else {
        // Pattern 2: Prefix multiplier: "4 Beam 350W", "12x Par LED", "2 cây Follow"
        const prefixMatch = clauseForCount.match(/^(\d+)\s*(?:x|X|\*|cây|cái|chiếc|bộ|màn|tấm)?\s*(.+)$/i);
        if (prefixMatch) {
          count = parseInt(prefixMatch[1], 10);
          cleanName = prefixMatch[2].trim();
        } else {
          // Pattern 3: Vietnamese unit pattern: "Beam 4 cây", "Follow 2 chiếc", "Wash 12 cây"
          const unitSuffixMatch = clauseForCount.match(/^(.+?)\s+(\d+)\s+(?:cây|cái|chiếc|bộ|màn|tấm)(?:\s*(\([^)]+\)))?$/i);
          if (unitSuffixMatch) {
            cleanName = unitSuffixMatch[3]
              ? `${unitSuffixMatch[1].trim()} ${unitSuffixMatch[3].trim()}`
              : unitSuffixMatch[1].trim();
            count = parseInt(unitSuffixMatch[2], 10);
          }
        }
      }
    }

    // Limit check: 1 to 9999. If quantity exceeds reasonable limit (e.g. 4000000000) or is negative/zero, reject
    if (count !== null && (count <= 0 || count > 9999)) {
      console.warn(`[LightStage] Quantity ${count} out of reasonable range (1-9999) in clause: "${clause}".`);
      continue;
    }

    // Fallback: If no explicit quantity detected but contains a known keyword, default count to 1
    if (count === null || isNaN(count) || count <= 0) {
      if (containsHardwareKeyword(clause, defaultCategory)) {
        count = 1;
        cleanName = clauseForCount || clause;
      } else {
        continue; // Not recognized as hardware
      }
    }

    // Clean up trailing punctuation & spaces (escaping literal hyphen)
    cleanName = cleanName.replace(/^[ \-:]+|[ \-:]+$/g, '').trim();
    if (!cleanName) {
      cleanName = clause.replace(/\b\d+\b/g, '').trim();
    }
    if (!cleanName) continue;

    const { category, subType } = classifyDevice(cleanName, defaultCategory);

    results.push({
      id: `dev-${results.length + 1}-${Math.random().toString(36).substring(2, 6)}`,
      name: cleanName,
      category,
      subType,
      count,
      position,
      color: detectedColor,
    });
  }

  return results;
}

/**
 * Calculates show-wide hardware statistics: total equipment inventory and peak concurrent usage
 */
export function calculateShowHardwareInventory(acts: Act[]): ShowHardwareInventory {
  const inventory: Record<string, HardwareItemStats> = {};
  let totalLighting = 0;
  let totalScreens = 0;
  let peakLighting = 0;
  let peakScreens = 0;

  for (const act of acts) {
    for (const cue of act.cues) {
      let cueLighting = 0;
      let cueScreens = 0;

      // Collect from LX department
      const lxDevices = cue.departments.lx?.fixtures ?? [];
      const lxCount = cue.departments.lx?.fixtureCount ?? 0;
      cueLighting +=
        lxDevices.length > 0 ? lxDevices.reduce((sum, d) => sum + d.count, 0) : lxCount;

      for (const dev of lxDevices) {
        const key = dev.name.toLowerCase().trim();
        if (!inventory[key]) {
          inventory[key] = {
            name: dev.name,
            category: dev.category,
            subType: dev.subType,
            totalInstances: 0,
            peakConcurrent: 0,
          };
        }
        inventory[key].totalInstances += dev.count;
        if (dev.count > inventory[key].peakConcurrent) {
          inventory[key].peakConcurrent = dev.count;
        }
      }

      // Collect from VX department
      const vxDevices = cue.departments.vx?.screens ?? [];
      const vxCount = cue.departments.vx?.screenCount ?? 0;
      cueScreens +=
        vxDevices.length > 0 ? vxDevices.reduce((sum, d) => sum + d.count, 0) : vxCount;

      for (const dev of vxDevices) {
        const key = dev.name.toLowerCase().trim();
        if (!inventory[key]) {
          inventory[key] = {
            name: dev.name,
            category: dev.category,
            subType: dev.subType,
            totalInstances: 0,
            peakConcurrent: 0,
          };
        }
        inventory[key].totalInstances += dev.count;
        if (dev.count > inventory[key].peakConcurrent) {
          inventory[key].peakConcurrent = dev.count;
        }
      }

      // Track show totals & peaks
      totalLighting += cueLighting;
      totalScreens += cueScreens;
      if (cueLighting > peakLighting) peakLighting = cueLighting;
      if (cueScreens > peakScreens) peakScreens = cueScreens;
    }
  }

  return {
    totalLighting,
    totalScreens,
    peakLighting,
    peakScreens,
    inventory,
  };
}

/**
 * Parses lighting color specifications from freeform description or importer text.
 * Examples: "3200K", "R255 G0 B0", "Amber", "L201", "#38bdf8", "Full CTO"
 */
export function parseLightingColorFromText(text: string): LightingColor | undefined {
  if (!text || typeof text !== 'string') return undefined;
  const str = text.trim();

  // 1. Kelvin pattern: e.g. "3200K", "5600 K", "2700k"
  const kelvinMatch = str.match(/(?:^|\b)(\d{4,5})\s*k\b/i);
  if (kelvinMatch) {
    const k = parseInt(kelvinMatch[1], 10);
    if (k >= 1000 && k <= 40000) {
      return { mode: 'kelvin', kelvin: k };
    }
  }

  // 2. Hex color: e.g. "#ff0000", "#38bdf8"
  const hexMatch = str.match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if (hexMatch) {
    return { mode: 'rgb', hex: hexMatch[0] };
  }

  // 3. RGB component pattern: "R255 G0 B0" or "RGB(255, 0, 0)"
  const rgbMatch =
    str.match(/rgb\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i) ||
    str.match(/r\s*(\d+)\s*g\s*(\d+)\s*b\s*(\d+)/i);
  if (rgbMatch) {
    const r = Math.min(255, parseInt(rgbMatch[1], 10));
    const g = Math.min(255, parseInt(rgbMatch[2], 10));
    const b = Math.min(255, parseInt(rgbMatch[3], 10));
    const toHex = (n: number) => n.toString(16).padStart(2, '0');
    return { mode: 'rgb', r, g, b, hex: `#${toHex(r)}${toHex(g)}${toHex(b)}` };
  }

  // 4. Gel filter code: e.g. "L201", "L204", "R02", "R26", "R80"
  const gelMatch = str.match(/\b(L\d{2,3}|R\d{2,4})\b/i);
  if (gelMatch) {
    return { mode: 'gel', code: gelMatch[1].toUpperCase() };
  }

  // 5. Named presets / Vietnamese names (including all presets in NAMED_STAGE_COLORS)
  const lower = str.toLowerCase();
  for (const entry of NAMED_STAGE_COLORS) {
    const primaryName = entry.name.includes('(') ? entry.name.split(' (')[0].trim() : entry.name;
    if (lower === entry.name.toLowerCase() || lower === primaryName.toLowerCase()) {
      return { mode: 'name', name: primaryName };
    }
    for (const alias of entry.aliases) {
      const aliasRe = new RegExp(`(^|\\b|\\s)${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\b|\\s|$)`, 'i');
      if (aliasRe.test(lower)) {
        return { mode: 'name', name: primaryName };
      }
    }
  }

  return undefined;
}
