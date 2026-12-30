import { supabase } from "./supabase";
import { salva } from "./db";

// Dati e utilità di "La mia vita": date, lettura delle frasi ("palestra lun mer 19"), salvataggi immediati.
export const GG = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
const RD = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
export const pad = (n) => String(n).padStart(2, "0");
export const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const mezzogiorno = (g) => new Date(g + "T12:00:00");
export const piu = (g, n) => { const d = mezzogiorno(g); d.setDate(d.getDate() + n); return ds(d); };
export const lunediDi = (g) => piu(g, -((mezzogiorno(g).getDay() + 6) % 7));
export const minuti = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };
export const orario = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const durata = (m) => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) : ""}`;
export const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- Abitudini che si ripetono (campo ripeti; vuoto = ogni giorno) ----------
export function vale(a, g) {
  const r = a.ripeti;
  if (!r) return true;
  if ((r.dal && g < r.dal) || (r.al && g > r.al) || r.salta?.includes(g)) return false;
  const d = mezzogiorno(g);
  if (r.ogni === "settimana") return r.giorni.includes(d.getDay()) && (!(r.passo > 1) || Math.round((mezzogiorno(lunediDi(g)) - mezzogiorno(lunediDi(r.dal || g))) / 604800000) % r.passo === 0);
  if (r.ogni === "mese") return d.getDate() === Math.min(r.giorno, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate());
  return true;
}
const breve = (g) => mezzogiorno(g).toLocaleDateString("it-IT", { day: "numeric", month: "long", ...(g.slice(0, 4) !== ds(new Date()).slice(0, 4) && { year: "numeric" }) });
export function testoRipeti(r) {
  if (!r) return "Ogni giorno";
  const nomi = r.ogni === "settimana" ? [...r.giorni].sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map((n) => GG[n]).join(", ") : "";
  const base = r.ogni === "mese" ? `Il ${r.giorno} di ogni mese` : r.ogni !== "settimana" || (r.giorni.length === 7 && !(r.passo > 1)) ? "Ogni giorno" : r.passo > 1 ? `Una settimana sì e una no: ${nomi}` : nomi === "lun, mar, mer, gio, ven" ? "Dal lunedì al venerdì" : `Ogni ${nomi}`;
  return base + (r.al ? `, fino al ${breve(r.al)}` : "");
}
const regolaGoogle = (r) => "RRULE:" + (r.ogni === "settimana" ? `FREQ=WEEKLY;${r.passo > 1 ? `INTERVAL=${r.passo};` : ""}BYDAY=${r.giorni.map((n) => RD[n]).join(",")}` : r.ogni === "mese" ? `FREQ=MONTHLY;BYMONTHDAY=${r.giorno === 31 ? -1 : r.giorno}` : "FREQ=DAILY") + (r.al ? `;UNTIL=${r.al.replace(/-/g, "")}T225959Z` : "");
const AREA = { dio: "Vita con Dio", corpo: "Corpo", famiglia: "Famiglia", lettura: "Crescita", lavoro: "Lavoro", intenso: "Lavoro", appuntamento: "Lavoro", viaggio: "Viaggi" };
// se la stessa cosa è anche su Google Calendar con lo stesso nome, conta una volta sola
const comeCal = (x) => "^" + x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$";
// v = { x, t, dur, cat, note }, a = abitudine da cambiare (se manca ne crea una)
export async function salvaRipetuta(ctx, v, ripeti, a) {
  const { scelti, ...r } = ripeti;
  const tutte = ctx.d.vita_abitudini;
  const riga = await salva("gs_vita_abitudini", {
    ...(a ? { id: a.id } : { area: AREA[v.cat] || "Altro", tipo: "check", ordine: Math.max(0, ...tutte.map((x) => x.ordine || 0)) + 1 }),
    nome: v.x, ora: v.t || null, dur: v.t ? v.dur || null : null, cat: v.cat || null, note: v.note || null, ripeti: r,
    ...((!a || a.cal === comeCal(a.nome)) && { cal: comeCal(v.x) }),
  });
  ctx.aggiorna("vita_abitudini", (l) => l.some((x) => x.id === riga.id) ? l.map((x) => x.id === riga.id ? riga : x) : [...l, riga]);
  return riga;
}
export async function cambiaRipeti(ctx, a, campi) {
  const riga = await salva("gs_vita_abitudini", { id: a.id, ripeti: { ogni: "giorno", ...a.ripeti, ...campi } });
  ctx.aggiorna("vita_abitudini", (l) => l.map((x) => x.id === a.id ? riga : x));
}

export function linkGoogle({ x, k, t, dur = 60, giorni, note, ripeti }) {
  const g = k.replace(/-/g, "");
  const fine = t ? Math.min(1439, minuti(t) + dur) : 0;
  const date = t ? `${g}T${t.replace(":", "")}00/${g}T${orario(fine).replace(":", "")}00` : `${g}/${piu(k, 1).replace(/-/g, "")}`;
  let u = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(x)}&dates=${date}&ctz=Europe/Rome`;
  if (note) u += "&details=" + encodeURIComponent(note);
  if (ripeti) u += "&recur=" + encodeURIComponent(regolaGoogle(ripeti));
  else if (giorni?.length > 1) u += "&recur=" + encodeURIComponent(`RRULE:FREQ=WEEKLY;BYDAY=${giorni.map((n) => RD[n]).join(",")}`);
  return u;
}

// "gommista mar 16" → { x, giorni:["2027-01-05"], t:"16:00" } · "comprare fiori" → oggi, senza orario
// base = giorno che si sta guardando, T = oggi vero (per "oggi" e "domani")
export function leggiRiga(riga, base, T) {
  const w = riga.trim().split(/\s+/), lw = w.map((s) => s.toLowerCase().replace(/[,;]$/, ""));
  const eGiorno = (s) => /^(lun(ed[iì])?|mar(ted[iì])?|mer(coled[iì])?|gio(ved[iì])?|ven(erd[iì])?|sab(ato)?|dom(enica)?)$/.test(s || "");
  const dow = []; let ogni = false, t = "", rel = null, numG = null; const tit = [];
  lw.forEach((s, j) => {
    if (eGiorno(s) && !(s === "mar" && lw[j - 1] === "al")) dow.push(GG.indexOf(s.slice(0, 3)));
    else if (s === "oggi") rel = 0;
    else if (s === "domani") rel = 1;
    else if (s === "dopodomani") rel = 2;
    else if (s === "ogni" && eGiorno(lw[j + 1])) ogni = true;
    else if (s === "ogni" && lw[j + 1] === "giorno") ogni = true, dow.push(1, 2, 3, 4, 5, 6, 0);
    else if (s === "giorno" && lw[j - 1] === "ogni") return;
    else if (/^(alle|ore)$/.test(s) && /^\d{1,2}([:.]\d\d)?$/.test(lw[j + 1] || "")) return;
    else if (/^\d{1,2}[:.]\d\d$/.test(s) && +s.split(/[:.]/)[0] < 24 && +s.split(/[:.]/)[1] < 60) t = `${pad(+s.split(/[:.]/)[0])}:${s.split(/[:.]/)[1]}`;
    else if (/^\d{1,2}$/.test(s) && +s < 24 && !t && (j === lw.length - 1 || /^(alle|ore)$/.test(lw[j - 1]))) t = pad(+s) + ":00";
    else if (/^\d{1,2}$/.test(s) && +s >= 1 && +s <= 31 && dow.length === 1 && numG == null) numG = +s;
    else tit.push(w[j]);
  });
  const x = tit.join(" ") || riga.trim();
  const unici = [...new Set(dow)];
  let giorni = [base];
  if (rel != null) giorni = [piu(T, rel)];
  else if (numG) { const d = mezzogiorno(base); d.setDate(numG); if (ds(d) < base) d.setMonth(d.getMonth() + 1); giorni = [ds(d)]; }
  else if (unici.length) giorni = Array.from({ length: 7 }, (_, i) => piu(base, i)).filter((g) => unici.includes(mezzogiorno(g).getDay()));
  return { x: x.charAt(0).toUpperCase() + x.slice(1), giorni, t, dow: unici, ripeti: ogni && unici.length ? unici.length === 7 ? { ogni: "giorno" } : { ogni: "settimana", giorni: unici.sort() } : null };
}

// Categorie: colori scelti da Fabio per il calendario (lavoro celeste, appuntamenti pistacchio, lavoro intenso rosso)
export const CAT = {
  lavoro: { n: "Lavoro", c: "#4a9fd0" }, appuntamento: { n: "Appuntamento", c: "#8aa84c" }, intenso: { n: "Lavoro intenso", c: "#b3262b" },
  dio: { n: "Dio", c: "#c08a2b" }, corpo: { n: "Corpo", c: "#e8712a" }, lettura: { n: "Lettura", c: "#7d6bb0" },
  famiglia: { n: "Famiglia", c: "#cf6a8c" }, viaggio: { n: "Viaggio", c: "#2f9a94" }, riposo: { n: "Riposo", c: "#5d6d8c" }, altro: { n: "Altro", c: "#77706a" },
};
// Tinte chiare per le capsule della Giornata (icona scura sopra)
export const TINTA = { lavoro: "#a6c8ff", appuntamento: "#c3e08c", intenso: "#fb8f8a", dio: "#ffe1a3", corpo: "#ffb47d", lettura: "#cdbaff", famiglia: "#ffa9c6", viaggio: "#8fe2d6", riposo: "#b8c7ea", altro: "#f3f1ed" };
const REGOLE = [
  ["dio", /bibbia|preghier|pregare|medita|digiun|culto|chiesa|orchestra|tinaret/], ["corpo", /palestra|piscina|allena|corsa|nuoto|camminat/],
  ["riposo", /letto|dormi|pisolin|riposo|sveglia/], ["famiglia", /famiglia|moglie|cena|compleann|mamma|pap[aà]/], ["viaggio", /viagg|volo|austria|zurigo|giappone|azzorre|bigliett|aeroporto|treno/],
  ["lettura", /libro|legger|lettura|studio|studiar|inglese|corso/], ["appuntamento", /dentist|medic|comune|gommist|appuntament|chiamar|commercialist|banca|sopralluog|visita|riunione/],
  ["intenso", /program|scadenz|levigat/], ["lavoro", /lavor|magazzin|ufficio|posa|cantier|preventiv|parquet|squadra|pavimete|leviglam|livella|client|furgon/],
];
export const categoria = (x) => { const s = x.toLowerCase(); return (REGOLE.find(([, r]) => r.test(s)) || ["altro"])[0]; };
export const senzaEmoji = (x) => x.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "") || x;

// Un'abitudine è fatta se spuntata, o se il numero arriva all'obiettivo (senza obiettivo basta scriverlo). 0..1
export function quanto(a, v) {
  if (!v) return 0;
  if (v.livello) return v.livello === 2 ? 1 : .5; // 1 = versione minima, 2 = intera
  if (a.tipo === "check") return v.fatto ? 1 : 0;
  if (v.valore == null) return 0;
  return a.obiettivo ? Math.min(1, Number(v.valore) / Number(a.obiettivo)) : 1;
}

// Salvataggi: lo schermo cambia subito, il database segue in fila (così due tocchi veloci non si pestano)
let fila = Promise.resolve();
const accoda = (ctx, lavoro) => { fila = fila.then(async () => {
  try { const { error } = await lavoro(); if (error) throw error; }
  catch (e) { alert("Non salvato: " + (e.message || e)); ctx.ricarica(); }
}); return fila; };

export const rigaGiorno = (ctx, g) => (ctx.d.vita_giorni || []).find((x) => x.giorno === g) || {};
export function salvaGiorno(ctx, g, campi) {
  ctx.aggiorna("vita_giorni", (l) => l.some((x) => x.giorno === g) ? l.map((x) => x.giorno === g ? { ...x, ...campi } : x) : [...l, { giorno: g, ...campi }]);
  return accoda(ctx, () => supabase.from("gs_vita_giorni").upsert({ giorno: g, ...campi }, { onConflict: "persona,giorno" }));
}
export function salvaAbitudine(ctx, a, g, campi) {
  const mia = (x) => x.abitudine_id === a.id && x.giorno === g;
  ctx.aggiorna("vita_valori", (l) => l.some(mia) ? l.map((x) => mia(x) ? { ...x, ...campi } : x) : [...l, { abitudine_id: a.id, giorno: g, ...campi }]);
  return accoda(ctx, () => supabase.from("gs_vita_valori").upsert({ abitudine_id: a.id, giorno: g, ...campi }, { onConflict: "abitudine_id,giorno" }));
}
export function salvaImpostazioni(ctx, campi) {
  ctx.aggiorna("vita_impostazioni", (l) => l.length ? [{ ...l[0], ...campi }] : [campi]);
  return accoda(ctx, () => supabase.from("gs_vita_impostazioni").upsert({ ...campi, updated_at: new Date().toISOString() }, { onConflict: "persona" }));
}
