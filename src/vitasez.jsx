import React from "react";
// Sezioni di "La mia vita": nella barra in basso del telefono stanno quelle di BARRA_VITA
const I = (d) => (s) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
export const SEZ_VITA = [
  ["giornata", "Giornata", I(<><path d="M7 4v16" /><circle cx="7" cy="7" r="2.4" fill="currentColor" /><circle cx="7" cy="16" r="2.4" fill="currentColor" /><path d="M13 7h7M13 16h7" /></>)],
  ["soldi", "Soldi", I(<><path d="M4 8.500A2.500 2.500 0 0 1 6.500 6H17v3" /><path d="M4 8.500V17a2.500 2.500 0 0 0 2.500 2.500h11A2.500 2.500 0 0 0 20 17v-5.500A2.500 2.500 0 0 0 17.500 9h-13" /><circle cx="16" cy="14.200" r="1" fill="currentColor" /></>)],
  ["debiti", "Debiti", I(<><path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z" /><path d="M9 8.5h6M9 12.5h6" /></>)],
  ["quaderno", "Quaderno", I(<><path d="M6 4h11a2 2 0 0 1 2 2v14H8a2 2 0 0 1-2-2z" /><path d="M4 8h4M4 12h4M4 16h4M12 9h4M12 13h4" /></>)],
  ["obiettivi", "Obiettivi", I(<><path d="M5 21V4" /><path d="M5 5h12l-2.500 4 2.500 4H5" /></>)],
  ["salute", "Salute", I(<path d="M3 12h4l2.500-6 4 12 2.500-6H21" />)],
  ["bibbia", "Bibbia", I(<path d="M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13" />)],
];
export const BARRA_VITA = SEZ_VITA.filter(([k]) => ["giornata", "soldi", "quaderno", "obiettivi"].includes(k));
