// Original line icons. Every icon is decorative (aria-hidden) unless a label is passed;
// buttons always carry visible words, so meaning never depends on the icon alone.
import { DIR } from './i18n.js';
import { raw } from './util.js';

const P = {
  // Time of day — the same four icons everywhere (card, form, print, stickers, wallpaper, test)
  sunrise: '<path d="M5 34h38"/><path d="M15 34a9 9 0 0 1 18 0"/><path d="M24 14v5M12.5 19l3 3M35.5 19l-3 3M6 27h4M38 27h4"/><path d="M24 44v-6M20.5 41.5 24 38l3.5 3.5"/>',
  sun: '<circle cx="24" cy="24" r="8" fill="currentColor" stroke="none"/><path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.6 10.6l3.5 3.5M33.9 33.9l3.5 3.5M37.4 10.6l-3.5 3.5M14.1 33.9l-3.5 3.5"/>',
  sunset: '<path d="M5 30h38"/><path d="M14 30a10 10 0 0 1 20 0" fill="currentColor" fill-opacity=".35"/><path d="M24 35v8M20.5 39.5 24 43l3.5-3.5"/><path d="M9 22l3 2M39 22l-3 2"/>',
  moon: '<path d="M30 7.5A16 16 0 1 0 40.5 34 13 13 0 0 1 30 7.5Z" fill="currentColor" stroke="none"/><path d="M38 9.5l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z" fill="currentColor" stroke="none"/>',
  asneeded: '<g transform="rotate(-40 20 26)"><rect x="6" y="19" width="28" height="14" rx="7"/><path d="M20 19v14"/></g><circle cx="37" cy="13" r="7"/><path d="M37 9.5v4.5"/><circle cx="37" cy="16.8" r=".9" fill="currentColor"/>',
  // Medicine types
  tablet: '<circle cx="24" cy="24" r="15"/><path d="M13.5 24h21"/>',
  capsule: '<g transform="rotate(-40 24 24)"><rect x="7" y="16" width="34" height="16" rx="8"/><path d="M24 16h-9a8 8 0 0 0 0 16h9z" fill="currentColor" fill-opacity=".35"/><path d="M24 16v16"/></g>',
  syrup: '<path d="M19 5h10v6l4 5v24a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3V16l4-5z"/><path d="M15 23h18M15 34h18"/>',
  drops: '<path d="M19 5h10v8H19z"/><path d="M21.5 13v11l2.5 4 2.5-4V13"/><path d="M24 32c-3.2 4.2-4.5 6.2-4.5 8a4.5 4.5 0 0 0 9 0c0-1.8-1.3-3.8-4.5-8z" fill="currentColor" stroke="none"/>',
  inhaler: '<rect x="21" y="4" width="10" height="20" rx="3"/><path d="M16 21h19v9h-9v8a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z"/>',
  ointment: '<path d="M8 17h24l7 4v6l-7 4H8a2 2 0 0 1-2-2V19a2 2 0 0 1 2-2z"/><path d="M39 21.5h4v5h-4M13 17v14"/>',
  injection: '<g transform="rotate(45 24 24)"><rect x="18" y="13" width="12" height="20" rx="2"/><path d="M24 33v10M19 8h10M24 8v5M18 20h5M18 26h5"/></g>',
  // Actions and objects
  speaker: '<path d="M7 19v10h7l9 8V11l-9 8z" fill="currentColor" stroke-width="2"/><path d="M30 18a8 8 0 0 1 0 12M35 13a15 15 0 0 1 0 22"/>',
  stop: '<rect x="13" y="13" width="22" height="22" rx="4" fill="currentColor" stroke="none"/>',
  play: '<path d="M15 10v28l22-14z" fill="currentColor"/>',
  mic: '<rect x="18" y="5" width="12" height="23" rx="6"/><path d="M11 23a13 13 0 0 0 26 0M24 36v6M17 42h14"/>',
  camera: '<path d="M6 16a3 3 0 0 1 3-3h6l3-4h12l3 4h6a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z"/><circle cx="24" cy="25" r="7"/>',
  photo: '<rect x="6" y="9" width="36" height="30" rx="4"/><circle cx="17" cy="19" r="4"/><path d="M6 33l11-10 9 8 6-5 10 8"/>',
  tick: '<path d="M10 25l9 9 19-20" stroke-width="4.5"/>',
  'tick-circle': '<circle cx="24" cy="24" r="20" fill="currentColor" stroke="none"/><path d="M14 25l7 7 13-14" stroke="#fff" stroke-width="4.5"/>',
  clock: '<circle cx="24" cy="24" r="17"/><path d="M24 14v10l7 5"/>',
  pause: '<circle cx="24" cy="24" r="17"/><path d="M20 17v14M28 17v14"/>',
  globe: '<circle cx="24" cy="24" r="18"/><path d="M6 24h36M24 6c5.5 5 8 11 8 18s-2.500 13-8 18c-5.500-5-8-11-8-18s2.500-13 8-18z"/>',
  help: '<circle cx="24" cy="24" r="18"/><path d="M19 19a5 5 0 1 1 7 4.6c-1.3.6-2 1.4-2 2.9V28"/><circle cx="24" cy="34" r="1.7" fill="currentColor"/>',
  phone: '<path d="M15 6l4.5 8.5-4 4.5c2.3 5.4 6.6 9.7 12 12l4.5-4L40.5 31v6a4 4 0 0 1-4 4C20 41 7 28 7 11.5a4 4 0 0 1 4-4z"/>',
  print: '<path d="M14 18V7h20v11"/><rect x="7" y="18" width="34" height="15" rx="3"/><path d="M14 28h20v13H14z"/>',
  share: '<circle cx="34" cy="11" r="5"/><circle cx="14" cy="24" r="5"/><circle cx="34" cy="37" r="5"/><path d="M18.5 21.5l11-7.5M18.5 26.5l11 7.5"/>',
  chat: '<path d="M24 6.5A17.5 17.5 0 0 0 9 33l-2.5 8.5 8.8-2.4A17.5 17.5 0 1 0 24 6.5z"/><path d="M17.5 19.5c0 6 5 11 11 11l2.8-2.8-4-2-1.8 1.4c-2-1-3.5-2.5-4.5-4.5l1.4-1.8-2-4z" fill="currentColor" stroke="none"/>',
  qr: '<rect x="7" y="7" width="13" height="13" rx="2"/><rect x="28" y="7" width="13" height="13" rx="2"/><rect x="7" y="28" width="13" height="13" rx="2"/><path d="M28 28h5v5h-5zM36 36h5v5h-5zM36 28h5M28 41h3"/>',
  calendar: '<rect x="7" y="10" width="34" height="31" rx="4"/><path d="M7 19h34M16 6v8M32 6v8"/>',
  shield: '<path d="M24 5l16 6v11c0 10-7 18-16 21C15 40 8 32 8 22V11z"/><path d="M17 24l5 5 9-10"/>',
  stethoscope: '<path d="M12 7v10a8 8 0 0 0 16 0V7"/><path d="M20 25v6a9 9 0 0 0 18 0v-5"/><circle cx="38" cy="22" r="4"/>',
  family: '<circle cx="16" cy="13" r="5"/><circle cx="32" cy="13" r="5"/><path d="M7 38v-6a9 9 0 0 1 18 0M23 38v-6a9 9 0 0 1 18 0"/>',
  user: '<circle cx="24" cy="15" r="7"/><path d="M10 41a14 14 0 0 1 28 0"/>',
  box: '<path d="M6 15l18-8 18 8-18 8z"/><path d="M6 15v18l18 8 18-8V15M24 23v18"/>',
  sliders: '<path d="M7 14h20M37 14h4M7 34h6M23 34h18"/><circle cx="32" cy="14" r="5"/><circle cx="18" cy="34" r="5"/>',
  back: '<path d="M10 24h28M28 13l11 11-11 11"/>',
  next: '<path d="M38 24H10M20 13L9 24l11 11"/>',
  close: '<path d="M13 13l22 22M35 13L13 35"/>',
  plus: '<path d="M24 9v30M9 24h30"/>',
  edit: '<path d="M30 9l9 9-21 21H9v-9z"/><path d="M26 13l9 9"/>',
  trash: '<path d="M9 13h30M19 13V8h10v5M13 13l2 27h18l2-27"/>',
  warning: '<path d="M24 6L3.5 41.5h41z"/><path d="M24 19v10"/><circle cx="24" cy="35" r="1.9" fill="currentColor"/>',
  home: '<path d="M7 22L24 8l17 14"/><path d="M12 19v21h24V19"/>',
  cards: '<rect x="8" y="14" width="32" height="25" rx="4"/><path d="M13 9h22"/><path d="M14 22h10M14 29h18"/>',
  grid: '<rect x="8" y="8" width="13" height="13" rx="3"/><rect x="27" y="8" width="13" height="13" rx="3"/><rect x="8" y="27" width="13" height="13" rx="3"/><rect x="27" y="27" width="13" height="13" rx="3"/>',
  bell: '<path d="M12 33V22a12 12 0 0 1 24 0v11l3 4H9z"/><path d="M20 41a4 4 0 0 0 8 0"/>',
  download: '<path d="M24 7v24M14 21l10 10 10-10M8 40h32"/>',
  down: '<path d="M24 8v31M12 28l12 12 12-12"/>',
  upload: '<path d="M24 31V7M14 17L24 7l10 10M8 40h32"/>',
  lock: '<rect x="10" y="21" width="28" height="20" rx="3"/><path d="M16 21v-6a8 8 0 0 1 16 0v6"/>',
  exit: '<path d="M22 7h16v34H22"/><path d="M8 24h21M15 17l-7 7 7 7"/>',
  barcode: '<path d="M8 10v28M12 10v28M17 10v28M21 10v28M27 10v28M31 10v28M36 10v28M40 10v28" stroke-width="2.6"/>',
  pin: '<path d="M24 43s13-12 13-23a13 13 0 0 0-26 0c0 11 13 23 13 23z"/><circle cx="24" cy="20" r="5"/>',
  glass: '<path d="M13 8h22l-3 32H16z"/><path d="M14.5 20h19"/>',
  undo: '<path d="M17 12L8 21l9 9"/><path d="M8 21h20a11 11 0 0 1 0 22h-5"/>',
  heart: '<path d="M24 40S7 29 7 17a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 12-17 23-17 23z"/><path d="M12 24h6l3-5 4 9 3-4h7"/>',
  drop: '<path d="M24 6c-8 11-12 17-12 23a12 12 0 0 0 24 0c0-6-4-12-12-23z"/>',
  note: '<path d="M11 6h19l8 8v28H11z"/><path d="M30 6v8h8M17 23h15M17 31h15"/>',
  wallpaper: '<rect x="13" y="4" width="22" height="40" rx="4"/><path d="M20 39h8M18 20h12M18 26h12M18 32h7"/>',
  tag: '<path d="M7 7h16l18 18-16 16L7 23z"/><circle cx="15" cy="15" r="3"/>',
  emergency: '<rect x="6" y="6" width="36" height="36" rx="9"/><path d="M24 14v20M14 24h20" stroke-width="5"/>',
  backup: '<path d="M8 19h32v19a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z"/><path d="M6 11h36v8H6zM24 25v10M19 30l5 5 5-5"/>',
  eye: '<path d="M3 24s8-14 21-14 21 14 21 14-8 14-21 14S3 24 3 24z"/><circle cx="24" cy="24" r="6"/>',
  lantern: '<path d="M24 3v5M18 8h12l3 6H15z"/><path d="M15 14h18l-2 22H17z"/><path d="M17 36h14l-2 6H19z"/><path d="M24 20v10"/>',
  list: '<path d="M18 12h23M18 24h23M18 36h23"/><circle cx="9" cy="12" r="2.4" fill="currentColor"/><circle cx="9" cy="24" r="2.4" fill="currentColor"/><circle cx="9" cy="36" r="2.4" fill="currentColor"/>',
  history: '<path d="M8 24a16 16 0 1 0 5-11.5"/><path d="M8 7v7h7M24 15v9l6 4"/>',
  refresh: '<path d="M38 10v9h-9"/><path d="M38 19a15 15 0 1 0 1.5 10"/>',
  logout: '<path d="M28 8H12v32h16"/><path d="M22 24h20M35 17l7 7-7 7"/>',
  copy: '<rect x="15" y="15" width="24" height="26" rx="3"/><path d="M10 33V10a3 3 0 0 1 3-3h20"/>',
  link: '<path d="M20 9H9v30h30V28"/><path d="M28 9h11v11M39 9L22 26"/>',
  rx: '<path d="M10 6h20l8 8v28H10z"/><path d="M16 18v16M16 18h6a4 4 0 0 1 0 8h-6M21 26l8 8M29 26l-8 8"/>',
  hand: '<path d="M16 25V12a3 3 0 0 1 6 0v10M22 22V9a3 3 0 0 1 6 0v13M28 22V11a3 3 0 0 1 6 0v15c0 9-5 16-13 16-5 0-8-3-11-8l-4-7a3 3 0 0 1 5-3l3 4"/>',
  scan: '<path d="M7 15V9a2 2 0 0 1 2-2h6M33 7h6a2 2 0 0 1 2 2v6M41 33v6a2 2 0 0 1-2 2h-6M15 41H9a2 2 0 0 1-2-2v-6M14 24h20"/>',
};

// Food instructions are sequences that read right to left (RTL): what comes first is on the right.
// On a page that reads from left to right they are mirrored, see drawing().
const FOODP = {
  'food-before': '<g transform="translate(40 4)"><rect x="2" y="7" width="20" height="10" rx="5"/><path d="M12 7v10"/></g><path d="M37 16H26M30 11.5 25.5 16 30 20.5"/><circle cx="12" cy="16" r="10"/><circle cx="12" cy="16" r="5"/>',
  'food-after': '<circle cx="52" cy="16" r="10"/><circle cx="52" cy="16" r="5"/><path d="M38 16H27M31 11.5 26.5 16 31 20.5"/><g transform="translate(0 4)"><rect x="2" y="7" width="20" height="10" rx="5"/><path d="M12 7v10"/></g>',
  'food-none': '<g transform="translate(36 4)"><rect x="2" y="7" width="20" height="10" rx="5"/><path d="M12 7v10"/></g><path d="M14 5h16l-2.5 22h-11z"/><path d="M15.3 13h13.4"/>',
};

const LOGO = '<rect width="100" height="100" rx="22" fill="#0B6B4F"/><rect x="16" y="22" width="68" height="56" rx="8.5" fill="#fff"/><circle cx="70.5" cy="37" r="5.8" fill="#FFC93C"/><circle cx="56.5" cy="37" r="5.8" fill="#FF8C2B"/><circle cx="42.5" cy="37" r="5.8" fill="#B02E74"/><circle cx="28.5" cy="37" r="5.8" fill="#1D2B64"/><line x1="47" y1="53.5" x2="70.5" y2="53.5" stroke="#14231C" stroke-width="4.8" stroke-linecap="round"/><line x1="55" y1="64" x2="70.5" y2="64" stroke="#8DA79A" stroke-width="4.8" stroke-linecap="round"/><circle cx="32.5" cy="60" r="8.5" fill="#0B6B4F"/><polyline points="28.5,60 31.5,63.2 37,56.8" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>';

/** The lines of an icon. Arrows for "back" and "next" and the food sequences follow the reading direction of the page. */
function drawing(name) {
  if (DIR === 'ltr') {
    if (name in FOODP) return `<g transform="matrix(-1 0 0 1 64 0)">${FOODP[name]}</g>`;
    if (name === 'back' || name === 'next') return P[name === 'back' ? 'next' : 'back'];
  }
  return P[name] || FOODP[name] || P.help;
}

function svgOpen(name, cls, label) {
  const isFood = name in FOODP;
  const vb = isFood ? '0 0 64 32' : '0 0 48 48';
  const a11y = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="ico ${isFood ? 'ico-food' : ''} ${cls || ''}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" ${a11y}>`;
}

/** Inline icon HTML (Raw). */
export function icon(name, { cls = '', label = '' } = {}) {
  if (name === 'logo') return raw(`<svg class="ico logo ${cls}" viewBox="0 0 100 100" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true" focusable="false"'}>${LOGO}</svg>`);
  return raw(`${svgOpen(name, cls, label)}${drawing(name)}</svg>`);
}

/** Standalone SVG text with a fixed colour, for canvas drawing. */
export function iconSvg(name, color = '#14231C', size = 96) {
  if (name === 'logo') return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${LOGO}</svg>`;
  const isFood = name in FOODP;
  const body = drawing(name).replace(/currentColor/g, color);
  const w = isFood ? size * 2 : size;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${size}" viewBox="${isFood ? '0 0 64 32' : '0 0 48 48'}" fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

export const ICON_NAMES = [...Object.keys(P), ...Object.keys(FOODP), 'logo'];
