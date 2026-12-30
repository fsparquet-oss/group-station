import "@fontsource/patrick-hand/latin-400.css";
import "@fontsource/patrick-hand/latin-ext-400.css";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { oggi } from "./ui";
import { Faccia } from "./giornata";
import { partita, salvaLivello } from "./gioco";
import { AnnoPuntini } from "./tracker";
import { Rituale } from "./rituale";
import { vale, GG, pad, piu, mezzogiorno, quanto, rigaGiorno, salvaGiorno } from "./vitadati";

// Il quaderno del mese (26 dic. 2026, dal diario a quadretti mandato da Fabio): a sinistra una riga al giorno,
// a destra le crocette delle abitudini e le linee di stress, umore e pagine. Ogni riga è un quadretto.
const CSS = `
.qd{font-family:"Patrick Hand",cursive;color:#23211f;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:14px;filter:none}
.qd .pg{--q:22px;background-color:#fbf8f0;background-image:linear-gradient(#d9d5ca 1px,transparent 1px),linear-gradient(90deg,#d9d5ca 1px,transparent 1px);background-size:var(--q) var(--q);overflow:hidden;padding-bottom:var(--q)}
.qd .sx{border-radius:20px 4px 4px 20px;box-shadow:inset -22px 0 26px -20px rgba(60,40,20,.28)}.qd .dx{border-radius:4px 20px 20px 4px;box-shadow:inset 22px 0 26px -20px rgba(60,40,20,.28);overflow-x:auto}
@media(max-width:1080px){.qd{grid-template-columns:minmax(0,1fr);gap:14px}.qd .sx,.qd .dx{border-radius:18px;box-shadow:none}}
.qd button{font-family:inherit;color:inherit;border:0;background:none;padding:0}
.qd .testa{height:calc(var(--q)*8)}
.qd .r{display:flex;height:var(--q);align-items:center;position:relative}
.qd .n{width:calc(var(--q)*1.4);text-align:center;font-size:15px;flex:none;color:#6f6a62}
.qd .oggi{background:rgba(255,214,120,.38)}.qd .oggi .n{color:#8c0b0f}
.qd input{flex:1;min-width:0;height:100%;border:0;background:none;outline:none;font:16.500px/1 "Patrick Hand",cursive;color:inherit;padding:0 10px 0 4px}
.qd input:focus{background:rgba(255,255,255,.75)}.qd input::placeholder{color:#8b857b}
.qd .c{width:var(--q);height:var(--q);display:grid;place-items:center;flex:none}
.qd .et{position:absolute;bottom:6px;transform-origin:0 100%;transform:rotate(-90deg);white-space:nowrap;font-size:15px;line-height:1;max-width:calc(var(--q)*7.600);overflow:hidden;text-overflow:ellipsis}
`;
const G_INIZIO = 1; // quadretti prima delle abitudini (numero del giorno)

export function Quaderno({ ctx, abitudini: tutte }) {
  const { d, giorno, setGiorno, mobile } = ctx;
  const T = oggi(), mese = giorno.slice(0, 7), [y, m] = mese.split("-").map(Number);
  const nG = new Date(y, m, 0).getDate(), giorni = Array.from({ length: nG }, (_, i) => `${mese}-${pad(i + 1)}`);
  // solo le abitudini di questo mese
  const abitudini = tutte.filter((a) => giorni.some((g) => vale(a, g)) || d.vita_valori.some((v) => v.abitudine_id === a.id && v.giorno.startsWith(mese)));
  const sposta = (n) => { const x = new Date(y, m - 1 + n, 1, 12), k = `${x.getFullYear()}-${pad(x.getMonth() + 1)}`; setGiorno(k === T.slice(0, 7) ? T : k + "-01"); };
  const box = useRef(null), [q, setQ] = useState(20), qs = mobile ? 21 : q; // sul telefono le due pagine sono una sotto l'altra
  const nA = abitudini.length, largo = G_INIZIO + nA + 9; // stress 2 + umore 2 + pagine 3 + margini
  useLayoutEffect(() => { const f = () => box.current && setQ(Math.max(16.5, Math.min(25, Math.floor(box.current.clientWidth / largo * 10) / 10))); f(); const o = new ResizeObserver(f); o.observe(box.current); return () => o.disconnect(); }, [largo]);

  const mappa = new Map(); d.vita_valori.forEach((v) => mappa.set(v.abitudine_id + "|" + v.giorno, v));
  const val = (a, g) => mappa.get(a.id + "|" + g);
  const righe = giorni.map((g) => rigaGiorno(ctx, g));
  const xS = G_INIZIO + nA + .75, xU = xS + 2.75, xP = xU + 2.750, maxP = Math.max(50, ...righe.map((r) => r.pagine || 0));
  const px = { stress: (r) => r.stress ? xS + (r.stress - 1) : null, umore: (r) => r.umore ? xU + (r.umore - 1) : null, pagine: (r) => r.pagine != null ? xP + r.pagine / maxP * 2 : null };
  const linea = (f) => { const p = righe.map((r, i) => { const x = f(r); return x == null ? null : [x * q, (i + .5) * q, i]; });
    let s = ""; p.forEach((k, i) => { if (k) s += `${i && p[i - 1] ? "L" : "M"}${k[0]},${k[1]}`; });
    return <><path d={s} fill="none" stroke="#23211f" strokeWidth="1.400" strokeLinejoin="round" />{p.map((k) => k && <circle key={k[2]} cx={k[0]} cy={k[1]} r="2.600" fill="#23211f" />)}</>; };
  const etich = (x, testo, colore) => <span className="et" style={{ left: x * q + q / 2 + 6, color: colore }}>{testo}</span>;
  const scritti = righe.filter((r) => r.momento).length;

  // anno a puntini
  const P = partita(d, T);
  const colore = (g) => { const x = P.g.get(g); return g > T ? "var(--card2)" : !x ? "var(--soft)" : x.e === 2 ? "var(--red)" : x.e ? "#d9a566" : x.fatte ? "color-mix(in srgb, var(--red) 32%, transparent)" : "var(--soft)"; };
  const [anno, setAnno] = useState(y); useEffect(() => setAnno(y), [y]);
  const [altro, setAltro] = useState(false);

  return <>
    <style>{CSS}</style>
    <div className="qd">
      <section className="pg sx" style={{ "--q": qs + "px" }}>
        <div className="testa" style={{ padding: `${qs * .8}px ${qs}px 0`, position: "relative" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <h2 style={{ margin: 0, fontWeight: 400, fontSize: mobile ? 38 : 44, lineHeight: .95, textTransform: "uppercase", letterSpacing: 1 }}>{new Date(y, m - 1, 1).toLocaleDateString("it-IT", { month: "long" })}<br />{y}</h2>
            <div style={{ display: "flex" }}><button onClick={() => sposta(-1)} aria-label="Mese prima" style={{ width: 44, height: 44, fontSize: 30 }}>‹</button><button onClick={() => sposta(1)} aria-label="Mese dopo" style={{ width: 44, height: 44, fontSize: 30 }}>›</button></div>
          </div>
          <div style={{ position: "absolute", left: qs, right: qs, bottom: 4, fontSize: 17, borderBottom: "1.500px solid #23211f", paddingBottom: 2, display: "flex", justifyContent: "space-between" }}><span>Momenti da ricordare</span><span>{scritti ? `${scritti} su ${nG}` : ""}</span></div>
        </div>
        {giorni.map((g, i) => <Momento key={g} g={g} n={i + 1} oggi={g === T} futuro={g > T} testo={righe[i].momento || ""} salva={(t) => salvaGiorno(ctx, g, { momento: t || null })} />)}
      </section>

      <section className="pg dx" ref={box} style={{ "--q": q + "px" }}>
        <div style={{ width: largo * q, minWidth: "100%", position: "relative" }}>
          <div className="testa" style={{ position: "relative" }}>
            {abitudini.map((a, i) => <React.Fragment key={a.id}>{etich(G_INIZIO + i, a.nome.replace(/\s*\(.*\)$/, ""))}</React.Fragment>)}
            {["poco", "medio", "tanto"].map((t, i) => <React.Fragment key={t}>{etich(xS - .5 + i, t)}</React.Fragment>)}
            <span style={{ position: "absolute", left: xS * q - 8, top: q * 3.600, fontSize: 16, color: "#8c0b0f" }}>Stress</span>
            {[1, 2, 3].map((n) => <span key={n} style={{ position: "absolute", left: (xU + n - 1) * q - 8, bottom: 5, lineHeight: 0 }}><Faccia v={n} s={16} /></span>)}
            <span style={{ position: "absolute", left: xU * q - 4, top: q * 3.600, fontSize: 16, color: "#8c0b0f" }}>Umore</span>
            <span style={{ position: "absolute", left: xP * q - 3, top: q * 3.600, fontSize: 16, color: "#8c0b0f" }}>Pagine</span>
            {[0, maxP].map((n, i) => <span key={n} style={{ position: "absolute", left: (xP + i * 2) * q - (i ? 7 : 3), bottom: 4, fontSize: 14 }}>{n}</span>)}
          </div>
          <div style={{ position: "relative", borderTop: "1.500px solid #23211f" }}>
            {giorni.map((g, i) => <div key={g} className={"r" + (g === T ? " oggi" : "")}>
              <button className="n" style={{ width: q, height: q }} onClick={() => setGiorno(g)} aria-label={`Vai al ${i + 1}`}>{i + 1}</button>
              {abitudini.map((a) => { const v = quanto(a, val(a, g)); return <button key={a.id} className="c" disabled={g > T} aria-pressed={v >= 1} aria-label={`${a.nome}, giorno ${i + 1}`} style={{ opacity: 1 }}
                onClick={() => salvaLivello(ctx, a, g, v >= 1 ? 0 : 2)}>{v > 0 && <Croce piena={v >= 1} seme={i * 7 + a.id} s={q * .66} />}{!v && !vale(a, g) && <span aria-hidden style={{ width: q * .3, height: 1.5, background: "#b9b3a6" }} />}</button>; })}
              {["stress", "umore"].map((k, j) => <span key={k} style={{ position: "absolute", left: ((j ? xU : xS) - .5) * q, width: q * 3, display: "flex", zIndex: 1 }}>{[1, 2, 3].map((n) => <button key={n} className="c" disabled={g > T} style={{ opacity: 1 }} aria-label={`${k} ${n}, giorno ${i + 1}`} onClick={() => salvaGiorno(ctx, g, { [k]: righe[i][k] === n ? null : n })} />)}</span>)}
            </div>)}
            <svg width={largo * q} height={nG * q} style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }} aria-hidden>
              {[xS - .5, xU - .5, xP - .25].map((x) => <line key={x} x1={x * q} x2={x * q} y1="0" y2={nG * q} stroke="#23211f" strokeWidth="1.200" />)}
              {linea(px.stress)}{linea(px.umore)}{linea(px.pagine)}
            </svg>
          </div>
          <div className="r" style={{ borderTop: "1.500px solid #23211f", fontSize: 15, color: "#8c0b0f" }}><span style={{ width: q }} />{abitudini.map((a) => <span key={a.id} className="c">{giorni.filter((g) => quanto(a, val(a, g)) > 0).length}</span>)}</div>
        </div>
      </section>
    </div>
    <p className="mut" style={{ margin: "10px 4px 16px" }}>Croce: fatta intera. Una barra sola: il minimo. Trattino: quel giorno non è in programma. Quello che segni in Giornata arriva qui da solo.</p>
    <AnnoPuntini anno={anno} setAnno={setAnno} colore={colore} fila={P.serie} giorno={giorno} onGiorno={setGiorno} />
    <button className="link" style={{ marginTop: 10, minHeight: 44 }} onClick={() => setAltro(!altro)}>{altro ? "Nascondi serie e andamento" : "Vedi serie e andamento"}</button>
    {altro && <Rituale ctx={ctx} abitudini={tutte} />}
  </>;
}

function Momento({ g, n, oggi, futuro, testo, salva }) {
  const [t, setT] = useState(testo);
  useEffect(() => setT(testo), [testo]);
  return <label className={"r" + (oggi ? " oggi" : "")}><span className="n" title={GG[mezzogiorno(g).getDay()]}>{n}</span>
    <input value={t} onChange={(e) => setT(e.target.value)} onBlur={() => t.trim() !== testo && salva(t.trim())} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} placeholder={oggi ? "Cosa ricordi di oggi?" : ""} disabled={futuro} aria-label={`Momento del giorno ${n}`} /></label>;
}
// crocetta a penna, ogni volta un po' diversa; metà obiettivo = una sola barra
function Croce({ piena, seme, s }) {
  const k = (n) => ((Math.sin(seme * 12.9 + n * 78.2) * 43758.5) % 1) * 1.600;
  return <svg width={s} height={s} viewBox="0 0 16 16" fill="none" stroke="#23211f" strokeWidth="1.700" strokeLinecap="round" aria-hidden><path d={`M${13 + k(1)} ${2.500 + k(2)}Q${8 + k(3)} ${8 + k(4)} ${3 + k(5)} ${13.500 + k(6)}`} />{piena && <path d={`M${2.500 + k(7)} ${2.500 + k(8)}Q${8 + k(9)} ${7 + k(1)} ${13.500 + k(2)} ${13 + k(3)}`} />}</svg>;
}
