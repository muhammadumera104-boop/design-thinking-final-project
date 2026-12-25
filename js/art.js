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

// One person for each role. The same face stands on the first page, the login and the role's own home.
const face = (y, skin) => `<circle cx="60" cy="${y}" r="19" fill="${skin}"/><g fill="#202923"><circle cx="53" cy="${y + 1}" r="1.900"/><circle cx="67" cy="${y + 1}" r="1.900"/></g><path d="M54 ${y + 8}q6 5 12 0" stroke="#202923" stroke-width="2" stroke-linecap="round"/>`;
const COAT = '<path d="M14 122c2-28 20-40 46-40s44 12 46 40z" fill="#fff"/><path d="M47 83l13 20 13-20z" fill="#19745A"/><path d="M60 103v18" stroke="#C9D4CB" stroke-width="2"/>';
const PEOPLE = {
  helper: `<path d="M0 0h120v120H0z" fill="#CFE3D6"/><path d="M31 122V53a29 29 0 0 1 58 0v69z" fill="#19745A"/>${face(52, '#E3B287')}<path d="M41 48a19 19 0 0 1 38 0c-9-1-15-5-19-10-4 5-10 9-19 10z" fill="#3B2A22"/><path d="M12 122c2-26 22-37 48-37s46 11 48 37z" fill="#125A45"/><path d="M41 62c3 12 11 18 19 18s16-6 19-18l7 25c-9 9-43 9-52 0z" fill="#2F8E72"/><rect x="62" y="88" width="38" height="26" rx="5" fill="#fff"/><g><circle cx="70" cy="96" r="3" fill="#FFC93C"/><circle cx="78" cy="96" r="3" fill="#FF8C2B"/><circle cx="86" cy="96" r="3" fill="#B02E74"/><circle cx="94" cy="96" r="3" fill="#1D2B64"/></g><path d="M68 106h22" stroke="#7F8F86" stroke-width="3" stroke-linecap="round"/>`,
  patient: `<path d="M0 0h120v120H0z" fill="#F3E3C6"/><path d="M14 122c2-28 20-40 46-40s44 12 46 40z" fill="#DDA65A"/><path d="M60 84v30" stroke="#B9823A" stroke-width="2.500"/>${face(52, '#D9A273')}<path d="M41 57c0 27 38 27 38 0-3 5-7 6-11 5-5-2-11-2-16 0-4 1-8 0-11-5z" fill="#fff"/><path d="M54 66q6 4 12 0" stroke="#202923" stroke-width="2" stroke-linecap="round"/><path d="M41 43c1-19 37-19 38 0z" fill="#fff"/><path d="M41 43h38" stroke="#C9D4CB" stroke-width="3"/><g stroke="#202923" stroke-width="2"><circle cx="52.500" cy="53" r="6"/><circle cx="67.500" cy="53" r="6"/><path d="M58.500 53h3"/></g>`,
  doctor: `<path d="M0 0h120v120H0z" fill="#CBDDE4"/>${COAT}${face(52, '#E3B287')}<path d="M40 50c-2-26 42-26 40 0-3-8-8-11-12-11-7 3-20 1-28 11z" fill="#2A211C"/><path d="M42 85c-3 22 14 24 14 11M78 85c3 10 2 16-1 21" stroke="#123D35" stroke-width="3.500" stroke-linecap="round"/><circle cx="76" cy="109" r="5" fill="#DDA65A" stroke="#123D35" stroke-width="2.500"/>`,
  pharmacist: `<path d="M0 0h120v120H0z" fill="#E2E3C9"/><path d="M34 122V54a26 26 0 0 1 52 0v68z" fill="#2A211C"/>${COAT}${face(52, '#D9A273')}<path d="M41 49c1-20 37-20 38 0-8 0-15-3-19-8-4 5-11 8-19 8z" fill="#2A211C"/><rect x="60" y="88" width="38" height="28" rx="4" fill="#19745A"/><path d="M79 94v16M71 102h16" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
  admin: `<path d="M0 0h120v120H0z" fill="#123D35"/><path d="M60 22l32 12v22c0 22-14 36-32 43-18-7-32-21-32-43V34z" fill="#E7F0E9"/><path d="M46 60l10 10 19-20" stroke="#19745A" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
};
export const person = (role) => raw(`<svg class="person" viewBox="0 0 120 120" fill="none" aria-hidden="true" focusable="false">${PEOPLE[role]}</svg>`);
