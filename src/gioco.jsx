import React, { useEffect, useRef, useState } from "react";
import { CAT, categoria, senzaEmoji, minuti, orario, durata, pad, piu, quanto, rigaGiorno, salvaGiorno, salvaAbitudine, mezzogiorno } from "./vitadati";

// Il gioco (26 dic. 2026): ogni abitudine è una missione con versione minima e versione intera.
// Giornata VINTA = tutte almeno al minimo. PERFETTA = tutte intere. Ogni giornata vinta posa una doga nel pavimento del mese.
// Le missioni di ogni giorno dipendono da Google Calendar: alcune ci sono solo se in programma, in viaggio restano solo quelle leggere.
const eViaggio = (e) => /✈|viaggio|corso /iu.test(e.x);
export function missioniDi(abitudini, eventi) {
  const viaggio = eventi.some((e) => e.t === "tutto il giorno" && eViaggio(e));
  const orari = eventi.filter((e) => e.t !== "tutto il giorno");
  return abitudini.map((a) => {
    let ev = null; if (a.cal) { const r = new RegExp(a.cal, "i"); ev = orari.find((e) => r.test(senzaEmoji(e.x))) || null; }
    return { a, ev, da: ev ? minuti(ev.t) : a.ora ? minuti(a.ora) : 1439, nome: a.solo_cal && ev ? senzaEmoji(ev.x) : a.nome };
  }).filter((m) => (viaggio ? m.a.in_viaggio : !m.a.solo_cal || m.ev)).sort((x, y) => x.da - y.da);
}
const indice = (d) => { const m = new Map(); d.vita_valori.forEach((v) => m.set(v.abitudine_id + "|" + v.giorno, v)); return m; };
const livello = (a, v) => { const q = quanto(a, v); return q >= 1 ? 2 : q > 0 ? 1 : 0; };
export function salvaLivello(ctx, a, g, l) {
  return salvaAbitudine(ctx, a, g, { fatto: l > 0, livello: l || null, ...(a.tipo === "numero" ? { valore: l === 2 ? Number(a.obiettivo || 1) : null } : {}) });
}
// esito di ogni giorno giocato: { e: 0 aperta | 1 vinta | 2 perfetta, p: punti }
export function partita(d, T) {
  const val = indice(d), ab = new Map(d.vita_abitudini.map((a) => [a.id, a])), g = new Map();
  let punti = 0;
  (d.vita_giorni || []).forEach((r) => {
    const l = (r.gioco?.ids || []).filter((i) => ab.has(i)).map((i) => livello(ab.get(i), val.get(i + "|" + r.giorno)));
    if (!l.length) return;
    const e = l.every((x) => x === 2) ? 2 : l.every((x) => x) ? 1 : 0, p = l.reduce((s, x) => s + x, 0) + e * 5;
    if (!e && r.giorno < "2026-12-27") return; // giorno di prova: conta solo se vinto
    g.set(r.giorno, { e, p, fatte: l.filter(Boolean).length, tot: l.length }); punti += p;
  });
  // serie: un giorno perso ogni 7 lo copre il jolly
  const primo = [...g.keys()].sort()[0] || T; let serie = 0, daUltimo = 99, jolly = true;
  for (let x = g.get(T)?.e ? T : piu(T, -1); x >= primo; x = piu(x, -1)) {
    if (g.get(x)?.e) { serie++; daUltimo++; } else if (daUltimo >= 7) { if (x > piu(T, -7)) jolly = false; daUltimo = 0; } else break;
  }
  return { g, punti, serie, jolly };
}
const LIVELLI = [[0, "Legno grezzo"], [150, "Prima posa"], [450, "Levigato"], [1000, "Verniciato"], [2000, "Spina italiana"], [3500, "Spina ungherese"], [5500, "Intarsio"], [8000, "Maestro parquettista"]];

export const CSS_GIOCO = `
.vt .gioco{grid-column:1/-1;background:var(--scura);color:#f6f5f3;border-radius:26px;padding:20px;box-shadow:inset 0 0 0 1px var(--bordo)}
.vt .gioco .sub{color:#b7b3ae;font-size:13.5px}
.vt .gioco .alto{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px;align-items:center}
@media(max-width:760px){.vt .gioco .alto{grid-template-columns:minmax(0,1fr);gap:16px}}
.vt .gioco .ora1{background:rgba(255,255,255,.07);color:#f6f5f3;border-radius:20px;padding:16px;margin-top:16px}
.vt .gioco .ora1 .sub{color:#b7b3ae}
.vt .gioco .scelte{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}
.vt .gioco .scelte button{border:0;border-radius:16px;padding:11px 14px;text-align:left;min-height:62px;font-size:13px;line-height:1.3}
.vt .gioco .scelte b{display:block;font-size:15.5px;font-weight:650;margin-bottom:1px}
.vt .gioco .pieno{background:var(--rosso);color:#fff}.vt .gioco .min{background:rgba(255,255,255,.12);color:#fff}
.vt .gioco .lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:0 28px;margin-top:8px}
.vt .gioco .mis{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;min-height:60px;padding:8px 0;border-top:1px solid rgba(255,240,220,.13)}
.vt .gioco .mis b{display:block;font-size:15.5px;font-weight:600;line-height:1.25}
.vt .gioco .due2{display:flex;gap:6px}.vt .gioco .due2 button{border:1.500px solid rgba(255,255,255,.22);background:none;border-radius:12px;min-width:52px;height:44px;font-size:13px;font-weight:600;padding:0 9px;color:#f7efe4}
.vt .gioco .due2 .m.on{background:#d9a566;border-color:#d9a566;color:#201a16}.vt .gioco .due2 .p.on{background:#f7efe4;border-color:#f7efe4;color:#201a16}
.vt .gioco .apri{border:0;background:none;padding:10px 0 0;min-height:44px;font-size:14px;font-weight:600;color:#f0c08a}
.vt .doga{animation:vtdoga .5s cubic-bezier(.2,1.300,.4,1)}@keyframes vtdoga{from{transform:translateY(-16px);opacity:0}to{transform:none;opacity:1}}
`;

// Il pavimento del mese: una doga a spina per ogni giorno
function Pavimento({ mese, partite, T, giorno, onGiorno }) {
  const [y, m] = mese.split("-").map(Number), n = new Date(y, m, 0).getDate(), w = 20, h = 34, s = 13;
  return <svg viewBox={`-1 -1 ${w * 16 + 2} ${h * 2 + s + 2}`} style={{ width: "100%", display: "block" }} role="img" aria-label="Pavimento del mese: una doga per ogni giornata vinta">
    {Array.from({ length: n }, (_, i) => {
      const g = `${mese}-${pad(i + 1)}`, e = partite.get(g)?.e || 0, c = i % 16, r = Math.floor(i / 16), x = c * w, yy = r * h, su = c % 2 === 0;
      const p = su ? [[x, yy + s], [x + w, yy], [x + w, yy + h], [x, yy + h + s]] : [[x, yy], [x + w, yy + s], [x + w, yy + h + s], [x, yy + h]];
      const vena = (k) => { const a = yy + h * k; return su ? `M${x + 2},${a + s - 1}L${x + w - 2},${a + 1}` : `M${x + 2},${a + 1}L${x + w - 2},${a + s - 1}`; };
      return <g key={g + e} className={e ? "doga" : ""} onClick={() => onGiorno(g)} style={{ cursor: "pointer" }}>
        <title>{`${i + 1}: ${e === 2 ? "perfetta" : e ? "vinta" : g > T ? "da giocare" : "non vinta"}`}</title>
        <polygon points={p.map((q) => q.join(",")).join(" ")} fill={e === 2 ? "#a5531f" : e ? "#d9a566" : "#2a2a2f"} stroke={g === giorno ? "#fff" : "#1b1b1f"} strokeWidth={g === giorno ? 1.6 : 1.200} />
        {e > 0 && <path d={vena(.35) + vena(.68)} stroke={e === 2 ? "#7f3c13" : "#bd8848"} strokeWidth=".9" fill="none" />}
        {!e && <text x={x + w / 2} y={yy + h / 2 + s / 2 + 3} textAnchor="middle" fontSize="8.500" fill={g === T ? "#f0c08a" : "#a09c97"} fontWeight={g === T ? 700 : 400}>{i + 1}</text>}
      </g>;
    })}
  </svg>;
}

export function Gioco({ ctx, missioni, giorno, setGiorno, T, adesso, pronto, segna, avvisa }) {
  const { d, mobile } = ctx;
  const val = indice(d), liv = (m) => livello(m.a, val.get(m.a.id + "|" + giorno));
  const [tutte, setTutte] = useState(!mobile);
  const ids = missioni.map((m) => m.a.id), chiave = ids.join(",");
  const salvati = rigaGiorno(ctx, giorno).gioco?.ids?.join(",");
  // il giorno entra in partita: si ricorda quali missioni aveva
  useEffect(() => { if (pronto && giorno <= T && ids.length && chiave !== salvati && (giorno === T || missioni.some(liv))) salvaGiorno(ctx, giorno, { gioco: { ids } }); }, [pronto, giorno, chiave, salvati, d.vita_valori]);

  const P = partita(d, T), fatte = missioni.filter(liv).length, intere = missioni.filter((m) => liv(m) === 2).length, tot = missioni.length;
  const esito = !tot ? 0 : intere === tot ? 2 : fatte === tot ? 1 : 0;
  const prima = useRef({ giorno, esito });
  useEffect(() => {
    if (prima.current.giorno === giorno && esito > prima.current.esito) avvisa(esito === 2 ? "Giornata perfetta. Doga di noce posata." : "Giornata vinta. Doga posata.");
    prima.current = { giorno, esito };
  }, [giorno, esito]);

  const L = LIVELLI.filter(([p]) => P.punti >= p).length, dopo = LIVELLI[L];
  const ora = adesso.getHours() * 60 + adesso.getMinutes();
  const aperte = missioni.filter((m) => !liv(m));
  const attuale = giorno !== T ? aperte[0] : [...aperte].reverse().find((m) => m.da <= ora && m.da > ora - 150) || aperte.find((m) => m.da > ora) || aperte[0];
  const ieri = piu(T, -1), pi = P.g.get(ieri), sospeso = giorno === T && pi && !pi.e;
  const titolo = giorno === T ? "Le missioni di oggi" : `Le missioni di ${mezzogiorno(giorno).toLocaleDateString("it-IT", { weekday: "long", day: "numeric" })}`;

  return <section className="gioco">
    <div className="alto">
      <div>
        <div style={{ fontSize: 17, fontWeight: 650 }}>{titolo}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 4 }}><span style={{ fontSize: 46, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.1 }}>{fatte}<span style={{ color: "#8f8c88" }}>/{tot}</span></span>
          <span className="sub">{esito === 2 ? "Perfetta" : esito ? "Vinta. Portale tutte a intere per la perfetta" : aperte.length ? `${aperte.length === 1 ? "ne manca una" : `ne mancano ${aperte.length}`} per vincere` : ""}</span></div>
        <div className="sub" style={{ marginTop: 6 }}>{P.serie === 1 ? "1 giornata vinta di fila" : `${P.serie} giornate vinte di fila`} · jolly {P.jolly ? "pronto" : "usato"}</div>
        <div style={{ height: 6, borderRadius: 6, background: "rgba(255,255,255,.12)", marginTop: 12, overflow: "hidden" }}><div style={{ height: "100%", borderRadius: 6, background: "#d9a566", width: (dopo ? (P.punti - LIVELLI[L - 1][0]) / (dopo[0] - LIVELLI[L - 1][0]) * 100 : 100) + "%" }} /></div>
        <div className="sub" style={{ marginTop: 6 }}>Livello {L}, {LIVELLI[L - 1][1]}{dopo ? ` · ${dopo[0] - P.punti} punti a ${dopo[1]}` : ""}</div>
      </div>
      <Pavimento mese={giorno.slice(0, 7)} partite={P.g} T={T} giorno={giorno} onGiorno={setGiorno} />
    </div>

    {sospeso && <button className="apri" onClick={() => setGiorno(ieri)}>Ieri {pi.fatte} su {pi.tot}: segna quello che hai fatto</button>}

    {attuale && giorno <= T && <div className="ora1">
      <div className="sub">{giorno !== T ? "Da segnare" : attuale.da > ora ? `Prossima, tra ${durata(attuale.da - ora)}` : attuale.da > ora - 150 ? "Adesso" : "Da recuperare: il minimo vale ancora"}</div>
      <div style={{ fontSize: 21, fontWeight: 680, letterSpacing: -.4, lineHeight: 1.2, marginTop: 3 }}>{attuale.nome}</div>
      <div className="scelte"><button className="pieno" onClick={() => segna(attuale, 2)}><b>Fatta intera</b>{attuale.a.pieno || "Come da programma"}</button><button className="min" onClick={() => segna(attuale, 1)}><b>Il minimo</b>{attuale.a.minimo || "Almeno 5 minuti"}</button></div>
    </div>}

    <button className="apri" aria-expanded={tutte} onClick={() => setTutte(!tutte)}>{tutte ? "Chiudi l’elenco" : `Vedi tutte le ${tot} missioni`}</button>
    {tutte && <div className="lista">{missioni.map((m) => { const l = liv(m); return <div key={m.a.id} className="mis">
      <span className="sub" style={{ fontVariantNumeric: "tabular-nums" }}>{m.da < 1439 ? orario(m.da) : ""}</span>
      <span><b style={l ? { color: "#c3b3a1" } : null}>{m.nome}</b><span className="sub">{l === 2 ? "Fatta intera" : l ? "Fatto il minimo" : `Minimo: ${(m.a.minimo || "5 minuti").replace(/^./, (c) => c.toLowerCase())}`}</span></span>
      <span className="due2"><button className={"m" + (l === 1 ? " on" : "")} disabled={giorno > T} aria-pressed={l === 1} aria-label={`${m.nome}: minimo`} onClick={() => segna(m, l === 1 ? 0 : 1)}>Min</button><button className={"p" + (l === 2 ? " on" : "")} disabled={giorno > T} aria-pressed={l === 2} aria-label={`${m.nome}: intera`} onClick={() => segna(m, l === 2 ? 0 : 2)}>Tutta</button></span>
    </div>; })}</div>}
  </section>;
}
