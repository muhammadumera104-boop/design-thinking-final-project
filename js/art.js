// Original drawings for the three steps. Flat shapes in the colours of the app; they carry no words.
import { raw } from './raw.js';

const svg = (inner) => raw(`<svg class="scene" viewBox="0 0 232 130" fill="none" aria-hidden="true" focusable="false">${inner}</svg>`);
const BOX = '<path d="M62 44h88v62H62z" fill="#19745A"/><path d="m62 44 14-14h88l-14 14z" fill="#2F8E72"/><path d="m150 44 14-14v62l-14 14z" fill="#125A45"/><path d="M74 58h42v7H74zm0 13h28v5H74z" fill="#E7F0E9"/><circle cx="128" cy="84" r="12" fill="#fff"/><path d="M116 84h24" stroke="#19745A" stroke-width="3"/>';
export const ART = {
  photo: () => svg(`<ellipse cx="116" cy="112" rx="92" ry="8" fill="#E7F0E9"/>${BOX}
    <rect x="128" y="14" width="62" height="102" rx="11" fill="#123D35"/><rect x="134" y="22" width="50" height="80" rx="5" fill="#F7F5EF"/>
    <g transform="translate(96 10) scale(.42)">${BOX}</g><circle cx="159" cy="109" r="4" fill="#DDA65A"/>
    <path d="M138 35v-8h8M180 35v-8h-8M138 76v8h8M180 76v8h-8" stroke="#DDA65A" stroke-width="3" stroke-linecap="round"/>`),
  copy: () => svg(`<ellipse cx="116" cy="116" rx="92" ry="8" fill="#E7F0E9"/>
    <path d="M36 14h70v96H36z" fill="#fff" stroke="#C9D4CB" stroke-width="2.5"/><path d="M46 28h26M46 42c6-5 9 5 15 0s9 5 15 0 9 4 14 0M46 56c5-5 8 5 13 0s8 5 13 0M46 70c6-5 9 5 15 0s9 5 15 0 9 4 14 0M46 84c5-5 8 5 13 0" stroke="#7F8F86" stroke-width="3" stroke-linecap="round"/>
    <path d="M112 62h16m-6-7 7 7-7 7" stroke="#19745A" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="138" y="14" width="62" height="21" rx="6" fill="#FFC93C"/><rect x="138" y="39" width="62" height="21" rx="6" fill="#FF8C2B"/><rect x="138" y="64" width="62" height="21" rx="6" fill="#B02E74"/><rect x="138" y="89" width="62" height="21" rx="6" fill="#1D2B64"/>
    <g fill="#fff"><circle cx="151" cy="24.500" r="5"/><circle cx="151" cy="49.500" r="5"/><circle cx="151" cy="74.500" r="5"/><circle cx="151" cy="99.500" r="5"/><rect x="163" y="22" width="26" height="5" rx="2.500"/><rect x="163" y="47" width="18" height="5" rx="2.500"/><rect x="163" y="72" width="26" height="5" rx="2.500"/><rect x="163" y="97" width="18" height="5" rx="2.500"/></g>`),
  give: () => svg(`<ellipse cx="116" cy="116" rx="92" ry="8" fill="#E7F0E9"/>
    <rect x="82" y="8" width="68" height="106" rx="13" fill="#123D35"/><rect x="89" y="16" width="54" height="86" rx="6" fill="#fff"/><path d="M89 22a6 6 0 0 1 6-6h42a6 6 0 0 1 6 6v10H89z" fill="#FFC93C"/>
    <rect x="101" y="40" width="30" height="15" rx="7.500" fill="#E7F0E9" stroke="#19745A" stroke-width="2.500"/><path d="M116 40v15" stroke="#19745A" stroke-width="2.500"/>
    <rect x="94" y="62" width="20" height="16" rx="5" fill="#19745A"/><path d="m99 70 4 4 7-8" stroke="#fff" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/><rect x="118" y="62" width="20" height="16" rx="5" fill="#E7F0E9"/><rect x="94" y="82" width="20" height="16" rx="5" fill="#123D35"/><rect x="118" y="82" width="20" height="16" rx="5" fill="#E7F0E9"/>
    <path d="M166 44c5 6 5 16 0 22M178 36c9 11 9 27 0 38" stroke="#DDA65A" stroke-width="4.500" stroke-linecap="round"/>
    <circle cx="44" cy="46" r="14" fill="#DDA65A"/><path d="M20 108c0-22 10-36 24-36s24 14 24 36z" fill="#19745A"/><path d="M58 82 80 74" stroke="#DDA65A" stroke-width="9" stroke-linecap="round"/>`),
};
