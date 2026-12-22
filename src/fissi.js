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

const fineMese = (m) => { const [y, mm] = m.split("-").map(Number); return ds(new Date(y, mm, 0, 12)); };
const SEMPRE_FISSE = ["Stipendi", "Contributi e F24", "Affitto", "Assicurazioni", "Commercialista e consulenti"];

// I costi fissi di UN mese ("2026-12"): ogni importo sta solo nel mese in cui si paga, con l'importo di quel mese.
export function vociMese(d, mese, oggiS) {
  const da = mese + "-01", a = fineMese(mese), dentro = (x) => x >= da && x <= a, passato = a < oggiS.slice(0, 7) + "-01";
  const costi = d.costi_fissi || [], scad = d.scadenze || [], out = [];
  // 1. spese fisse: le scadenze già create, poi quelle future non ancora create
  for (const c of costi) {
    const base = { origine: "fissa", azienda_id: c.azienda_id, categoria: c.categoria || "Altro", frequenza: c.frequenza, costo: c };
    for (const s of scad) if (s.costo_fisso_id === c.id && dentro(s.data)) out.push({ ...base, chiave: "f" + s.id, nome: s.titolo, importo: Number(s.importo || 0), data: s.data, pagata: !!s.fatto });
    if (!c.attivo) continue;
    if (!c.prima_scadenza) { if (!passato && (!c.fine || c.fine >= da)) out.push({ ...base, chiave: "n" + c.id, nome: c.nome, importo: Number(c.importo_mensile || 0), data: null }); continue; }
    const n = MESI[c.frequenza] || 1;
    for (let k = 0, g = c.prima_scadenza; g <= a && k < 1200; k++, g = piuMesi(c.prima_scadenza, k * n)) if (dentro(g) && g > (c.generata_fino || "") && (!c.fine || g <= c.fine)) out.push({ ...base, chiave: "p" + c.id + g, nome: c.nome, importo: Number(c.importo ?? c.importo_mensile), data: g });
  }
  // 2. scadenze messe a mano: quelle che si ripetono e quelle che sono chiaramente costi fissi (stipendi, F24, affitti…)
  const libere = scad.filter((s) => !s.costo_fisso_id && !s.spesa_id && Number(s.importo) > 0);
  const simile = (s) => costi.find((c) => c.azienda_id === s.azienda_id && stessoNome(c.nome, s.titolo)); // la spesa fissa con lo stesso nome
  const voce = (s, data, extra) => ({ origine: "scadenza", azienda_id: s.azienda_id, nome: s.titolo, categoria: simile(s)?.categoria || indovinaCategoria(s.titolo), importo: Number(s.importo), frequenza: s.ripeti || null, data, scadenza: s, simile: simile(s), ...extra });
  for (const s of libere) {
    if (!dentro(s.data) || !(s.ripeti || SEMPRE_FISSE.includes(indovinaCategoria(s.titolo)) || giaFissa(d, s))) continue;
    // stesso nome e stesso importo nello stesso mese = doppione, si conta una volta
    if (out.some((v) => v.azienda_id === s.azienda_id && Math.abs(v.importo - Number(s.importo)) < 0.01 && stessoNome(v.nome, s.titolo))) continue;
    out.push(voce(s, s.data, { chiave: "s" + s.id, pagata: !!s.fatto }));
  }
  // …e la prossima di quelle che si ripetono, se nessuno l'ha ancora scritta
  const visti = [];
  for (const s of libere.filter((x) => x.ripeti).sort((x, y) => y.data.localeCompare(x.data))) {
    if (giaFissa(d, s) || visti.some((v) => v.azienda_id === s.azienda_id && stessoNome(v.titolo, s.titolo))) continue;
    visti.push(s);
    const n = MESI[s.ripeti] || 1;
    if (s.fatto && piuMesi(s.data, n + 1) < oggiS) continue; // vecchia: non si ripete più
    if (out.some((v) => v.azienda_id === s.azienda_id && stessoNome(v.nome, s.titolo))) continue;
    for (let k = 1, g = piuMesi(s.data, n); g <= a && k < 1200; g = piuMesi(s.data, ++k * n)) if (dentro(g)) out.push(voce(s, g, { chiave: "r" + s.id + g }));
  }
  // 3. personale dell'organigramma non ancora inserito (solo mese in corso e futuri)
  if (!passato) {
    const stip = out.filter((v) => v.categoria === "Stipendi");
    const contributi = new Set(out.filter((v) => v.categoria === "Contributi e F24").map((v) => v.azienda_id));
    const stima = {};
    for (const p of (d.persone || []).filter((x) => (x.nome || "").trim() && Number(x.costo_mensile) > 0 && !(x.data_assunzione > a))) {
      const np = parole(p.nome), s = stip.find((v) => { const w = parole(v.nome); return np.every((q) => w.includes(q)); });
      const az = s ? s.azienda_id : p.azienda_id, costo = Number(p.costo_mensile), netto = Math.min(costo, Number(p.netto_mensile) || (contributi.has(az) ? costo / 1.95 : costo));
      if (!s) out.push({ origine: "stima", chiave: "o" + p.id, azienda_id: az, nome: `Stipendio ${p.nome}`, categoria: "Stipendi", importo: netto, frequenza: "mese", persona: p });
      if (!contributi.has(az)) stima[az] = (stima[az] || 0) + costo - netto;
    }
    for (const [az, v] of Object.entries(stima)) if (v > 0.5) out.push({ origine: "stima", chiave: "c" + az, azienda_id: Number(az), nome: "Contributi del personale", categoria: "Contributi e F24", importo: v, frequenza: "mese" });
  }
  return out;
}
export const totale = (voci) => voci.reduce((t, v) => t + v.importo, 0);
