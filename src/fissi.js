// Tutti i costi fissi di un'azienda, da una parte sola (22 dic. 2026). Quello che è in elenco è nel totale, senza eccezioni:
//  1. "fissa"     le spese fisse inserite
//  2. "scadenza"  le scadenze che si ripetono ma non ancora trasformate in spesa fissa (anche se l'ultima è già pagata)
//  3. "stima"     dall'organigramma: il netto di chi non ha ancora lo stipendio inserito, e i contributi se manca l'F24
const MESI = { mese: 1, bimestre: 2, trimestre: 3, semestre: 6, anno: 12 };
const ds = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
export function piuMesi(s, n) { const [y, m, g] = s.split("-").map(Number); const ult = new Date(y, m + n, 0).getDate(); return ds(new Date(y, m - 1 + n, Math.min(g, ult), 12)); }

// "RATA F24" = "Rate F24", "Stipendio Marius" = "STIPENDIO SULIC MARIUS", ma Fabio ≠ Marius
const parole = (t) => (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean).map((p) => (p.length > 3 ? p.replace(/[aeiou]$/, "") : p));
export function stessoNome(a, b) {
  const x = parole(a), y = parole(b); if (!x.length || !y.length) return false;
  if (x.includes("rat") !== y.includes("rat")) return false; // l'F24 e la rata dell'F24 sono due cose diverse
  return x.every((p) => y.includes(p)) || y.every((p) => x.includes(p));
}
export const indovinaCategoria = (t) => /stipend|stpend/i.test(t) ? "Stipendi" : /\brat[ae]\b/i.test(t) ? "Rate e finanziamenti" : /f24|cassa edile|inps|inail/i.test(t) ? "Contributi e F24" : /affitt/i.test(t) ? "Affitto" : /polizz|assicur/i.test(t) ? "Assicurazioni" : /commercialist/i.test(t) ? "Commercialista e consulenti" : "Altro";

// C'è già una spesa fissa per questa scadenza?
export const giaFissa = (d, s) => (d.costi_fissi || []).some((x) => x.azienda_id === s.azienda_id && stessoNome(x.nome, s.titolo));

export function vociFisse(d, oggiS) {
  const out = (d.costi_fissi || []).filter((x) => x.attivo && (!x.fine || x.fine >= oggiS)).map((x) => ({ origine: "fissa", chiave: "f" + x.id, azienda_id: x.azienda_id, nome: x.nome, categoria: x.categoria || "Altro", importo: Number(x.importo ?? x.importo_mensile), frequenza: x.frequenza, mensile: Number(x.importo_mensile || 0), costo: x }));
  const ric = (d.scadenze || []).filter((s) => s.ripeti && !s.costo_fisso_id && !s.spesa_id && Number(s.importo) > 0 && (!s.fatto || piuMesi(s.data, (MESI[s.ripeti] || 1) + 1) >= oggiS))
    .sort((a, b) => Number(!!a.fatto) - Number(!!b.fatto) || a.data.localeCompare(b.data));
  for (const s of ric) {
    if (giaFissa(d, s) || out.some((v) => v.azienda_id === s.azienda_id && stessoNome(v.nome, s.titolo))) continue;
    const n = MESI[s.ripeti] || 1;
    out.push({ origine: "scadenza", chiave: "s" + s.id, azienda_id: s.azienda_id, nome: s.titolo, categoria: indovinaCategoria(s.titolo), importo: Number(s.importo), frequenza: s.ripeti, mensile: Number(s.importo) / n, scadenza: s, prossima: s.fatto ? piuMesi(s.data, n) : s.data });
  }
  // personale dell'organigramma: solo quello che non è già inserito
  const stip = out.filter((v) => v.categoria === "Stipendi");
  const contributi = new Set(out.filter((v) => v.categoria === "Contributi e F24").map((v) => v.azienda_id));
  const stima = {};
  for (const p of (d.persone || []).filter((x) => (x.nome || "").trim() && Number(x.costo_mensile) > 0)) {
    const np = parole(p.nome), s = stip.find((v) => { const w = parole(v.nome); return np.every((q) => w.includes(q)); });
    const az = s ? s.azienda_id : p.azienda_id, costo = Number(p.costo_mensile), netto = Math.min(costo, Number(p.netto_mensile) || (contributi.has(az) ? costo / 1.95 : costo));
    if (!s) out.push({ origine: "stima", chiave: "p" + p.id, azienda_id: az, nome: `Stipendio ${p.nome}`, categoria: "Stipendi", importo: netto, frequenza: "mese", mensile: netto, persona: p });
    if (!contributi.has(az)) stima[az] = (stima[az] || 0) + costo - netto;
  }
  for (const [az, v] of Object.entries(stima)) if (v > 0.5) out.push({ origine: "stima", chiave: "c" + az, azienda_id: Number(az), nome: "Contributi del personale", categoria: "Contributi e F24", importo: v, frequenza: "mese", mensile: v });
  return out;
}
export const totaleMese = (voci) => voci.reduce((t, v) => t + v.mensile, 0);
