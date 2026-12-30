import React, { useMemo, useState } from "react";
import { supabase } from "./supabase";
import { salva, elimina } from "./db";
import { C, Btn, Card, Field, Modal, Segment, LogoAz, euro, euroC, numero, oggi, giorniA } from "./ui";
import { mensile } from "./soldi";

// La mia vita › Soldi (30 dic. 2026): conti, movimenti, limiti di spesa, debiti. Tabelle in sql/2026-12-30_vita_soldi.sql
// Tipi di movimento: uscita, entrata, giro (da un conto a un altro), busta (messo da parte), debito (rata pagata)
const D = {
  casa: <path d="M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z" />, spesa: <><path d="M3.500 5H6l2 10.500h9.500L20 8H7" /><circle cx="9.500" cy="19.300" r="1.200" /><circle cx="16.500" cy="19.300" r="1.200" /></>,
  auto: <><path d="M4 16v-4l2-5.500h12l2 5.500v4z" /><path d="M4 12h16M6.500 16v2.500M17.500 16v2.500" /></>, cena: <path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1.500-2.500 4-2.500 7H17zM17 10v11" />,
  viaggio: <path d="M20.500 3.500L3.500 10l6.500 3.500L13.500 20z" />, salute: <path d="M12 5v14M5 12h14" />, famiglia: <path d="M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z" />,
  dono: <><rect x="4" y="9" width="16" height="11" rx="1.500" /><path d="M4 13h16M12 9v11M12 9C9 9 7.500 7.500 8 6s3-1 4 3c1-4 3.500-4.500 4-3s-1 3-4 3z" /></>, abb: <><path d="M19 12a7 7 0 1 1-2-4.900L19 9" /><path d="M19 4.500V9h-4.500" /></>,
  borsa: <path d="M5 8h14l-1 12H6zM9 10V7a3 3 0 0 1 6 0v3" />, altro: <><circle cx="6" cy="12" r="1.300" /><circle cx="12" cy="12" r="1.300" /><circle cx="18" cy="12" r="1.300" /></>,
  entra: <path d="M12 4v13M6.500 11.500L12 17l5.500-5.500M5 20.500h14" />, esce: <path d="M12 18V5M6.500 10.500L12 5l5.500 5.500M5 20.500h14" />, giro: <path d="M4 8.500h14L14.500 5M20 15.500H6L9.500 19" />, busta: <><rect x="3.500" y="6" width="17" height="12.500" rx="2" /><path d="M4 7.500l8 6 8-6" /></>, debito: <><path d="M6 3.500h12v17l-3-2-3 2-3-2-3 2z" /><path d="M9 8.500h6M9 12.500h6" /></>,
};
const Ico = ({ k, s = 20 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{D[k] || D.altro}</svg>;
export const CAT_SOLDI = [["Casa", "casa", "#5b9dff"], ["Spesa", "spesa", "#37c98b"], ["Auto e benzina", "auto", "#f5b544"], ["Bar e ristoranti", "cena", "#ff7d5c"], ["Viaggi", "viaggio", "#2fc4cf"], ["Famiglia", "famiglia", "#f276ac"], ["Salute", "salute", "#a487ff"], ["Chiesa e doni", "dono", "#c9a36a"], ["Abbonamenti", "abb", "#7f8cff"], ["Acquisti", "borsa", "#e05fd0"], ["Altro", "altro", "#96938f"]];
const catDi = (n) => CAT_SOLDI.find((c) => c[0] === n) || (n === "Debiti" ? ["Debiti", "debito", "#b5714a"] : CAT_SOLDI[CAT_SOLDI.length - 1]);
const FONTI = ["Stipendio", "Lavoro extra", "Rimborso", "Regalo", "Altro"];
const TIPO = { entrata: ["entra", "var(--green)", "Entrata"], giro: ["giro", "#96938f", "Spostamento"], busta: ["busta", "#c9a36a", "Busta"], debito: ["debito", "#c98055", "Debito"] };
const aspetto = (m) => { if (m.tipo !== "uscita") return TIPO[m.tipo]; const c = catDi(m.categoria); return [c[1], c[2], c[0]]; };

const mesePiu = (m, n) => { const [y, k] = m.split("-").map(Number), d = new Date(y, k - 1 + n, 15); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const nomeMese = (m, corto) => new Date(m + "-15T12:00:00").toLocaleDateString("it-IT", corto ? { month: "short" } : { month: "long", year: "numeric" }).replace(/^./, (x) => x.toUpperCase());
const ultimoGiorno = (m) => { const [y, k] = m.split("-").map(Number); return new Date(y, k, 0).getDate(); };
const somma = (l, f = (x) => x.importo) => l.reduce((t, x) => t + Number(f(x) || 0), 0);
const spesa = (m) => m.tipo === "uscita" || m.tipo === "debito";
const nomeGiorno = (g) => { const n = giorniA(g); return n === 0 ? "Oggi" : n === -1 ? "Ieri" : new Date(g + "T12:00:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (x) => x.toUpperCase()); };

export function saldoConto(c, mov) {
  return Number(c.saldo_iniziale || 0) + mov.reduce((t, m) => t + (m.conto_id === c.id ? (m.tipo === "entrata" ? 1 : -1) * Number(m.importo) : 0) + (m.tipo === "giro" && m.conto_a_id === c.id ? Number(m.importo) : 0), 0);
}
// Cosa resta da pagare questo mese: spese fisse mensili e rate dei debiti senza un movimento nel mese
function daPagare(d, mese) {
  const mov = d.vita_movimenti.filter((m) => m.data.slice(0, 7) === mese), gg = ultimoGiorno(mese), giorno = (n) => `${mese}-${String(Math.min(gg, n || gg)).padStart(2, "0")}`;
  const f = d.vita_fisse.filter((x) => x.attivo !== false && x.tipo === "uscita" && x.frequenza === "mese" && !mov.some((m) => m.fissa_id === x.id)).map((x) => ({ k: "f" + x.id, nome: x.nome, importo: Number(x.importo), data: giorno(x.giorno), fissa: x }));
  const r = d.vita_debiti.filter((x) => !x.chiuso && Number(x.rata) > 0 && residuo(x, d.vita_movimenti) > 0 && !mov.some((m) => m.debito_id === x.id)).map((x) => ({ k: "d" + x.id, nome: x.nome, importo: Math.min(Number(x.rata), residuo(x, d.vita_movimenti)), data: giorno(x.giorno), debito: x }));
  return [...f, ...r].sort((a, b) => a.data.localeCompare(b.data));
}
const residuo = (x, mov) => Math.max(0, Number(x.totale) - Number(x.gia_pagato || 0) - somma(mov.filter((m) => m.debito_id === x.id)));

const CSS = `
.pf{display:grid;gap:16px}.pf>*,.pf .gr>*{min-width:0}
.pf .gr{display:grid;gap:16px;align-items:start}
@media(min-width:1120px){.pf .gr{grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}.pf .g3{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:700px) and (max-width:1119px){.pf .g3{grid-template-columns:repeat(2,minmax(0,1fr))}}
.pf h2{margin:0;font-size:16px;font-weight:650;letter-spacing:-.2px}
.pf .capo{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;min-height:32px}
.pf .lk{border:0;background:none;padding:8px 0;font-size:13.5px;font-weight:600;color:var(--slate)}
.pf .mut{color:var(--grey);font-size:13px}
.pf .mv{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;padding:9px 0;text-align:left;min-height:58px}
.pf .mv+.mv{border-top:1px solid var(--bordo)}
.pf .ic{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;flex:none}
.pf .tx{flex:1;min-width:0}.pf .tx b{display:block;font-size:15px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pf .tx span{font-size:12.5px;color:var(--grey);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pf .az4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.pf .az4 button{border:0;border-radius:20px;background:var(--card);box-shadow:inset 0 0 0 1px var(--bordo);min-height:78px;display:grid;place-items:center;align-content:center;gap:7px;font-size:12.5px;font-weight:600}
.pf .az4 button:active{transform:scale(.97)}
/* portafoglio: la tasca copre le carte, che spuntano con nome e saldo */
.pf .porta{position:relative;isolation:isolate}
.pf .carta{position:absolute;border:0;border-radius:20px 20px 12px 12px;color:#fff;text-align:left;padding:13px 18px;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;font-size:14px;font-weight:600;height:96px;box-shadow:0 -6px 18px rgba(0,0,0,.22),inset 0 1px 0 rgba(255,255,255,.28);transition:transform .2s}
@media(hover:hover){.pf .carta:hover{transform:translateY(-7px)}}
.pf .tasca{position:absolute;left:0;right:0;bottom:0;border-radius:14px 14px 30px 30px;color:#fff;padding:26px 24px 22px;background:radial-gradient(120% 150% at 12% 0%,#a5262b,#7a1418 52%,#4c0b0f);box-shadow:0 18px 40px rgba(60,6,10,.34),inset 0 1px 0 rgba(255,255,255,.2)}
.pf .tasca::before{content:"";position:absolute;inset:9px;border:1.5px dashed rgba(255,205,190,.36);border-radius:9px 9px 23px 23px;pointer-events:none}
.pf .barre{display:flex;align-items:flex-end;gap:8px;height:150px;margin-top:14px}
.pf .barre button{flex:1;min-width:0;height:100%;border:0;background:none;padding:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:7px;font-size:11.5px;color:var(--grey)}
.pf .barre i{display:block;width:100%;max-width:38px;border-radius:9px;background:var(--soft);transition:height .3s,background .15s}.pf .barre .on i{background:var(--testo)}.pf .barre .on{color:var(--testo);font-weight:650}
.pf .chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -2px;padding:2px}.pf .chips::-webkit-scrollbar{display:none}
.chipS{border:0;border-radius:999px;min-height:40px;padding:0 14px;font-size:13.5px;font-weight:600;white-space:nowrap;background:var(--soft);color:var(--slate);display:inline-flex;align-items:center;gap:7px}.chipS.on{background:var(--testo);color:var(--su)}
.catS{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}@media(max-width:360px){.catS{grid-template-columns:repeat(3,minmax(0,1fr))}}
.catS button{border:0;border-radius:16px;background:var(--soft);min-height:72px;padding:9px 4px;display:grid;justify-items:center;align-content:center;gap:6px;font-size:11.5px;font-weight:550;line-height:1.15;color:var(--slate)}.catS button.on{background:var(--testo);color:var(--su)}
.impS{width:100%;border:0;background:none;outline:none;text-align:center;font-family:"Sora Variable",sans-serif;font-size:46px!important;font-weight:600;letter-spacing:-.04em;padding:6px 0 2px;color:var(--testo)}
.vuS{border:1.5px dashed var(--line);border-radius:22px;padding:22px;text-align:center}
`;
const Barra = ({ p, c = "var(--testo)", h = 6 }) => <div style={{ height: h, borderRadius: h, background: C.soft, overflow: "hidden" }}><div style={{ width: Math.min(100, Math.max(0, p)) + "%", height: "100%", borderRadius: h, background: c, transition: "width .3s" }} /></div>;
const tinta = (c) => `color-mix(in srgb, ${c} 18%, transparent)`;
const Capo = ({ t, children }) => <div className="capo"><h2>{t}</h2>{children}</div>;

export function Portafoglio({ ctx, bustePagina, fissePagina }) {
  const { d } = ctx;
  const [sez, setSez] = useState("riepilogo");
  const [mov, setMov] = useState(null), [conto, setConto] = useState(null), [lim, setLim] = useState(false);
  const conti = d.vita_conti.filter((c) => c.attivo !== false);
  const nuovo = (x) => setMov({ tipo: "uscita", data: oggi(), categoria: "Spesa", conto_id: conti[0]?.id ?? null, ...x });
  const paga = (x) => nuovo(x.fissa ? { tipo: "uscita", importo: x.importo, descrizione: x.nome, categoria: catDi(x.fissa.categoria)[0], fissa_id: x.fissa.id } : { tipo: "debito", importo: x.importo, descrizione: x.nome, debito_id: x.debito.id });
  const p = { ctx, d, conti, nuovo, paga, setMov, setConto, setLim, setSez };
  return <div className="pf"><style>{CSS}</style>
    <Segment items={[["riepilogo", "Riepilogo"], ["movimenti", "Movimenti"], ["buste", "Buste"], ["fisse", "Fisse"]]} value={sez} onChange={setSez} style={{ justifySelf: "start" }} />
    {sez === "riepilogo" && <Riepilogo {...p} />}
    {sez === "movimenti" && <Movimenti {...p} />}
    {sez === "buste" && <div>{bustePagina}</div>}
    {sez === "fisse" && <div>{fissePagina}</div>}
    {mov && <FinestraMovimento ctx={ctx} m={mov} conti={conti} onClose={() => setMov(null)} />}
    {conto && <FinestraConto ctx={ctx} c={conto} onClose={() => setConto(null)} />}
    {lim && <FinestraLimiti ctx={ctx} onClose={() => setLim(false)} />}
  </div>;
}

function Riepilogo({ ctx, d, conti, nuovo, paga, setMov, setConto, setLim, setSez }) {
  const T = oggi(), mese = T.slice(0, 7), movs = d.vita_movimenti;
  const [nascondi, setNascondi] = useState(() => { try { return localStorage.getItem("gs_saldi") === "no"; } catch { return false; } });
  const mostra = (n) => nascondi ? "€ ••••" : euroC(n);
  const cambia = () => { setNascondi(!nascondi); try { localStorage.setItem("gs_saldi", nascondi ? "si" : "no"); } catch {} };
  const saldi = conti.map((c) => ({ c, s: saldoConto(c, movs) })), tot = saldi.reduce((t, x) => t + x.s, 0);
  const attesi = daPagare(d, mese), attesiTot = somma(attesi), libero = tot - attesiTot, gg = ultimoGiorno(mese) - Number(T.slice(8)) + 1;
  const delMese = movs.filter((m) => m.data.slice(0, 7) === mese), entrate = somma(delMese.filter((m) => m.tipo === "entrata")), uscite = somma(delMese.filter(spesa));
  const ultimi = [...movs].sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id).slice(0, 5);
  const aziende = d.aziende.map((a) => [a, somma(delMese.filter((m) => m.tipo === "entrata" && m.azienda_id === a.id))]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const COLORI = ["linear-gradient(120deg,#3c3c43,#5f5f69)", "linear-gradient(120deg,#e8762c,#f7a861)", "linear-gradient(120deg,#ece4da,#c9bba9)"];
  const viste = saldi.slice(0, 3), H = 196, sporge = 48;
  return <>
    <div className="gr">
      <div style={{ display: "grid", gap: 16 }}>
        <div className="porta" style={{ height: H + Math.max(1, viste.length) * sporge - 6 }}>
          {viste.map(({ c, s }, i) => { const dietro = viste.length - 1 - i; return <button key={c.id} className="carta" onClick={() => setConto(c)} aria-label={`${c.nome}: ${euroC(s)}. Modifica`} style={{ left: 12 + dietro * 9, right: 12 + dietro * 9, top: i * sporge, zIndex: i, background: COLORI[i], color: i === 2 ? "#2a211a" : "#fff" }}><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.nome}</span><span className="num" style={{ fontWeight: 600 }}>{mostra(s)}</span></button>; })}
          {!viste.length && <button className="carta" onClick={() => setConto({ tipo: "conto", saldo_iniziale: "" })} style={{ left: 12, right: 12, top: 0, background: COLORI[0] }}>+ Aggiungi il primo conto</button>}
          <div className="tasca" style={{ height: H, zIndex: 5 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><span style={{ fontSize: 14, color: "rgba(255,255,255,.82)" }}>Saldo totale</span>
              <button onClick={cambia} aria-label={nascondi ? "Mostra i saldi" : "Nascondi i saldi"} style={{ border: 0, width: 44, height: 44, margin: "-10px -8px -10px 0", borderRadius: "50%", background: "rgba(255,255,255,.14)", color: "#fff", display: "grid", placeItems: "center" }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z" /><circle cx="12" cy="12" r="2.600" />{nascondi && <path d="M4 4l16 16" />}</svg></button></div>
            <div className="num" style={{ fontSize: ctx.mobile ? 36 : 42, fontWeight: 600, marginTop: 5, lineHeight: 1.1 }}>{mostra(tot)}</div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 20 }}>
              <span style={{ fontSize: 13, lineHeight: 1.35, color: "rgba(255,255,255,.82)" }}>{conti.length > 3 ? `Altri ${conti.length - 3} conti in elenco` : conti.length ? `${conti.length} ${conti.length === 1 ? "conto" : "conti"}` : "Scrivi quanto hai oggi"}</span>
              <button onClick={() => setConto({ tipo: "conto", saldo_iniziale: "" })} style={{ border: 0, borderRadius: 999, minHeight: 44, padding: "0 16px", background: "rgba(255,255,255,.16)", color: "#fff", fontWeight: 600 }}>+ Conto</button></div>
          </div>
        </div>
        <div className="az4">{[["uscita", "esce", "Spesa"], ["entrata", "entra", "Entrata"], ["busta", "busta", "Busta"], ["giro", "giro", "Sposta"]].map(([t, i, l]) => <button key={t} onClick={() => nuovo({ tipo: t, categoria: t === "entrata" ? "Stipendio" : t === "uscita" ? "Spesa" : null })}><Ico k={i} s={22} />{l}</button>)}</div>
        <Card>
          <div className="mut">Puoi spendere fino a fine mese</div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginTop: 4 }}><span className="num" style={{ fontSize: 32, fontWeight: 600, color: libero < 0 ? C.red : C.text }}>{mostra(libero)}</span>{libero > 0 && !nascondi && <span className="mut">{gg < 5 ? (gg === 1 ? "è l’ultimo giorno del mese" : `mancano ${gg} giorni`) : `${euro(libero / gg)} al giorno per ${gg} giorni`}</span>}</div>
          <div className="mut" style={{ marginTop: 8 }}>{attesiTot ? `Già tolti ${nascondi ? "gli importi" : euroC(attesiTot)} ancora da pagare a ${nomeMese(mese).split(" ")[0].toLowerCase()}.` : "Non ci sono altre spese fisse o rate da pagare questo mese."}</div>
        </Card>
        <RiassuntoDebiti ctx={ctx} mostra={mostra} />
      </div>
      <Analisi d={d} mese={mese} />
    </div>
    <div className="gr g3">
      <Card><Capo t="Da pagare questo mese"><span className="mut num">{attesiTot ? euro(attesiTot) : ""}</span></Capo>
        {attesi.slice(0, 5).map((x) => { const g = giorniA(x.data); return <div key={x.k} className="mv"><span className="ic" style={{ background: tinta(x.debito ? "#c98055" : catDi(x.fissa.categoria)[2]), color: x.debito ? "#c98055" : catDi(x.fissa.categoria)[2] }}><Ico k={x.debito ? "debito" : catDi(x.fissa.categoria)[1]} /></span><span className="tx"><b>{x.nome}</b><span style={g < 0 ? { color: C.red } : null}>{euroC(x.importo)} · {g < 0 ? `in ritardo di ${-g} ${g === -1 ? "giorno" : "giorni"}` : g === 0 ? "oggi" : `tra ${g} ${g === 1 ? "giorno" : "giorni"}`}</span></span><Btn small variant="soft" onClick={() => paga(x)} style={{ minHeight: 40 }}>Pagata</Btn></div>; })}
        {!attesi.length && <p className="mut" style={{ margin: 0 }}>Tutto pagato. Le spese fisse si aggiungono in “Fisse”, le rate in “Debiti”.</p>}</Card>
      <Limiti d={d} mese={mese} onApri={() => setLim(true)} />
      <Card><Capo t="Questo mese"><span className="mut">{nomeMese(mese, true)}</span></Capo>
        {[["Entrate", entrate, "var(--green)"], ["Uscite", uscite, "var(--red)"]].map(([l, v, c]) => <div key={l} style={{ marginBottom: 14 }}><div style={{ display: "flex", justifyContent: "space-between", marginBottom: 7, fontSize: 14 }}><span>{l}</span><b className="num">{mostra(v)}</b></div><Barra p={v / Math.max(entrate, uscite, 1) * 100} c={c} h={8} /></div>)}
        <div style={{ borderTop: `1px solid ${C.bordo}`, paddingTop: 10 }}><div className="mut" style={{ marginBottom: 4 }}>Cosa ti danno le aziende</div>
          {aziende.map(([a, v]) => <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 9, minHeight: 36, fontSize: 14 }}><LogoAz a={a} size={24} /><span style={{ flex: 1 }}>{a.nome}</span><b className="num">{mostra(v)}</b></div>)}
          {!aziende.length && <span className="mut">Quando segni un’entrata puoi scegliere l’azienda.</span>}</div></Card>
    </div>
    <Card><Capo t="Ultimi movimenti"><button className="lk" onClick={() => setSez("movimenti")}>Vedi tutti</button></Capo>
      {ultimi.map((m) => <RigaMov key={m.id} m={m} d={d} onClick={() => setMov(m)} conData nascondi={nascondi} />)}
      {!ultimi.length && <div className="vuS"><p style={{ margin: "0 0 12px" }}>Ancora nessun movimento.</p><Btn onClick={() => nuovo({})}>Segna la prima spesa</Btn></div>}</Card>
  </>;
}

function RigaMov({ m, d, onClick, conData, nascondi }) {
  const [ic, col, nome] = aspetto(m), conto = d.vita_conti.find((c) => c.id === m.conto_id)?.nome;
  const verso = m.tipo === "busta" ? d.vita_obiettivi.find((o) => o.id === m.busta_id)?.titolo : m.tipo === "debito" ? d.vita_debiti.find((x) => x.id === m.debito_id)?.nome : m.tipo === "giro" ? `verso ${d.vita_conti.find((c) => c.id === m.conto_a_id)?.nome || "altro conto"}` : m.azienda_id ? d.aziende.find((a) => a.id === m.azienda_id)?.nome : null;
  const segno = m.tipo === "entrata" ? "+" : m.tipo === "giro" ? "" : Number(m.importo) < 0 ? "+" : "−";
  return <button className="mv" onClick={onClick}><span className="ic" style={{ background: tinta(col), color: col }}><Ico k={ic} /></span>
    <span className="tx"><b>{m.descrizione || verso || nome}</b><span>{[conData && nomeGiorno(m.data), m.tipo === "entrata" ? m.categoria : nome, m.descrizione && verso, conto].filter(Boolean).join(" · ")}</span></span>
    <b className="num" style={{ fontSize: 15, fontWeight: 600, whiteSpace: "nowrap", color: m.tipo === "entrata" ? C.green : C.text }}>{nascondi ? "••••" : `${segno}${euroC(Math.abs(m.importo)).replace("€ ", "")} €`}</b></button>;
}

// Dove vanno i soldi: barre per settimana o per mese, ciambella per categoria
function Analisi({ d, mese }) {
  const [per, setPer] = useState("1M"), [sel, setSel] = useState(null);
  const n = { "1M": 1, "3M": 3, "6M": 6, "1A": 12 }[per], T = oggi();
  const mesi = Array.from({ length: n }, (_, i) => mesePiu(mese, i - n + 1));
  const usc = useMemo(() => d.vita_movimenti.filter(spesa), [d.vita_movimenti]);
  const gruppi = n === 1 ? [[1, 7], [8, 14], [15, 21], [22, ultimoGiorno(mese)]].map(([a, b]) => ({ k: `${a}-${b}`, l: `${a}–${b}`, lista: usc.filter((m) => m.data.slice(0, 7) === mese && +m.data.slice(8) >= a && +m.data.slice(8) <= b) }))
    : mesi.map((m) => ({ k: m, l: nomeMese(m, true), lista: usc.filter((x) => x.data.slice(0, 7) === m) }));
  const val = gruppi.map((g) => somma(g.lista)), max = Math.max(...val, 1), scelto = sel != null && gruppi[sel] ? sel : null;
  const lista = scelto != null ? gruppi[scelto].lista : gruppi.flatMap((g) => g.lista), tot = somma(lista);
  // confronto a parità di giorni con il periodo prima
  const tuttoPer = somma(gruppi.flatMap((g) => g.lista)), prima = Array.from({ length: n }, (_, i) => mesePiu(mese, i - 2 * n + 1)), ultimo = prima[n - 1];
  const totPrima = somma(usc.filter((m) => prima.includes(m.data.slice(0, 7)) && (m.data.slice(0, 7) !== ultimo || +m.data.slice(8) <= +T.slice(8)))), diff = totPrima ? Math.round((tuttoPer / totPrima - 1) * 100) : null;
  const cat = [...lista.reduce((m, x) => { const k = x.tipo === "debito" ? "Debiti" : catDi(x.categoria)[0]; return m.set(k, (m.get(k) || 0) + Number(x.importo)); }, new Map())].sort((a, b) => b[1] - a[1]);
  const righe = cat.length > 6 ? [...cat.slice(0, 5), ["Tutto il resto", somma(cat.slice(5), (x) => x[1])]] : cat;
  const col = (k) => k === "Tutto il resto" ? "#77757a" : catDi(k)[2], R = 52, giro = 2 * Math.PI * R; let da = 0;
  return <Card>
    <Capo t="Le mie spese"><div role="group" aria-label="Periodo" style={{ display: "flex", gap: 2, background: C.soft, borderRadius: 999, padding: 3 }}>{["1M", "3M", "6M", "1A"].map((k) => <button key={k} aria-pressed={per === k} onClick={() => { setPer(k); setSel(null); }} style={{ border: 0, borderRadius: 999, minWidth: 40, minHeight: 34, fontSize: 12.5, fontWeight: 650, background: per === k ? C.text : "none", color: per === k ? C.su : C.slate }}>{k}</button>)}</div></Capo>
    <div className="mut">{scelto != null ? (n === 1 ? `Speso dal ${gruppi[scelto].l.replace("–", " al ")}` : `Speso a ${nomeMese(gruppi[scelto].k).toLowerCase()}`) : n === 1 ? "Speso questo mese" : `Speso in ${n} mesi`}</div>
    <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}><span className="num" style={{ fontSize: 34, fontWeight: 600 }}>{euroC(tot)}</span>{diff != null && scelto == null && <span style={{ fontSize: 13, fontWeight: 600, color: diff > 0 ? C.red : C.green }}>{diff > 0 ? "+" : ""}{diff}% sul periodo prima</span>}</div>
    <div className="barre">{gruppi.map((g, i) => <button key={g.k} className={(scelto ?? val.indexOf(max)) === i && val[i] ? "on" : ""} aria-pressed={scelto === i} aria-label={`${g.l}: ${euroC(val[i])}`} onClick={() => setSel(scelto === i ? null : i)}><i style={{ height: Math.max(4, val[i] / max * 112) }} />{g.l}</button>)}</div>
    {tot > 0 ? <div style={{ display: "flex", alignItems: "center", gap: 20, marginTop: 20, flexWrap: "wrap" }}>
      <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label="Spese per categoria" style={{ flex: "none", margin: "0 auto" }}><g transform="rotate(-90 66 66)">{righe.map(([k, v]) => { const l = v / tot * giro, x = <circle key={k} cx="66" cy="66" r={R} fill="none" stroke={col(k)} strokeWidth="19" strokeDasharray={`${Math.max(.5, l - 2)} ${giro}`} strokeDashoffset={-da} />; da += l; return x; })}</g><text x="66" y="63" textAnchor="middle" fontSize="19" fontWeight="650" fill="var(--testo)">{Math.round(righe[0][1] / tot * 100)}%</text><text x="66" y="80" textAnchor="middle" fontSize="11" fill="var(--grey)">{righe[0][0].length > 13 ? righe[0][0].split(" ")[0] : righe[0][0]}</text></svg>
      <div style={{ flex: "1 1 190px" }}>{righe.map(([k, v]) => <div key={k} style={{ display: "flex", alignItems: "center", gap: 9, minHeight: 31, fontSize: 13.5 }}><span style={{ width: 9, height: 9, borderRadius: 3, background: col(k), flex: "none" }} /><span style={{ flex: 1, minWidth: 0 }}>{k}</span><span className="mut">{Math.round(v / tot * 100)}%</span><b className="num" style={{ minWidth: 62, textAlign: "right", fontWeight: 600 }}>{euro(v)}</b></div>)}</div>
    </div> : <p className="mut" style={{ margin: "14px 0 0" }}>Nessuna spesa segnata in questo periodo.</p>}
  </Card>;
}

function Limiti({ d, mese, onApri }) {
  const voci = d.vita_budget.map((b) => ({ ...b, speso: somma(d.vita_movimenti.filter((m) => m.tipo === "uscita" && m.data.slice(0, 7) === mese && catDi(m.categoria)[0] === b.categoria)) })).sort((a, b) => b.speso / b.limite - a.speso / a.limite);
  return <Card><Capo t="Limiti di spesa"><button className="lk" onClick={onApri}>{voci.length ? "Modifica" : "Imposta"}</button></Capo>
    {voci.slice(0, 5).map((v) => { const p = v.speso / Number(v.limite) * 100, resta = Number(v.limite) - v.speso; return <div key={v.categoria} style={{ marginBottom: 14 }}><div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14, marginBottom: 7 }}><span>{v.categoria}</span><span className="mut" style={resta < 0 ? { color: C.red, fontWeight: 600 } : null}>{resta < 0 ? `${euro(-resta)} oltre` : `restano ${euro(resta)}`}</span></div><Barra p={p} c={p > 100 ? "var(--red)" : p > 80 ? "var(--amber)" : "var(--green)"} h={8} /></div>; })}
    {!voci.length && <p className="mut" style={{ margin: 0 }}>Scegli quanto vuoi spendere al massimo ogni mese, per esempio 200 € per bar e ristoranti.</p>}</Card>;
}

function Movimenti({ d, nuovo, setMov }) {
  const [mese, setMese] = useState(oggi().slice(0, 7)), [filtro, setFiltro] = useState("tutti"), [q, setQ] = useState("");
  const lista = d.vita_movimenti.filter((m) => m.data.slice(0, 7) === mese && (filtro === "tutti" || (filtro === "uscita" ? spesa(m) : m.tipo === filtro)) && (!q || `${m.descrizione || ""} ${m.categoria || ""}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  const giorni = [...new Set(lista.map((m) => m.data))], ent = somma(lista.filter((m) => m.tipo === "entrata")), usc = somma(lista.filter(spesa)), fr = { border: 0, width: 44, height: 44, borderRadius: "50%", background: C.soft, fontSize: 20 };
  return <>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}><button style={fr} onClick={() => setMese(mesePiu(mese, -1))} aria-label="Mese prima">‹</button><b style={{ minWidth: 132, textAlign: "center", fontSize: 15 }}>{nomeMese(mese)}</b><button style={fr} onClick={() => setMese(mesePiu(mese, 1))} aria-label="Mese dopo">›</button></div>
      <Btn onClick={() => nuovo({})} style={{ minHeight: 44 }}>+ Movimento</Btn></div>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>{[["Entrate", ent, C.green], ["Uscite", usc, C.text]].map(([l, v, c]) => <Card key={l} style={{ padding: 16 }}><div className="mut">{l}</div><div className="num" style={{ fontSize: 22, fontWeight: 600, color: c, marginTop: 3 }}>{euroC(v)}</div></Card>)}</div>
    <div className="chips">{[["tutti", "Tutti"], ["uscita", "Uscite"], ["entrata", "Entrate"], ["busta", "Buste"], ["giro", "Spostamenti"]].map(([k, l]) => <button key={k} className={"chipS" + (filtro === k ? " on" : "")} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{l}</button>)}</div>
    <Field value={q} onChange={setQ} placeholder="Cerca tra i movimenti" />
    <Card>{giorni.map((g, i) => <div key={g}><div className="mut" style={{ display: "flex", justifyContent: "space-between", padding: i ? "16px 0 4px" : "0 0 4px" }}><span>{nomeGiorno(g)}</span><span className="num">{(() => { const u = somma(lista.filter((m) => m.data === g && spesa(m))); return u ? `−${euroC(u).replace("€ ", "")} €` : ""; })()}</span></div>{lista.filter((m) => m.data === g).map((m) => <RigaMov key={m.id} m={m} d={d} onClick={() => setMov(m)} />)}</div>)}
      {!lista.length && <p className="mut" style={{ textAlign: "center", margin: "18px 0" }}>Nessun movimento qui.</p>}</Card>
  </>;
}

// ─────────────────────────────────────────── DEBITI (pagina a sé in La mia vita)
// Per ogni debito: quanto resta, se la rata di questo mese è pagata, in che mese finisce
function contiDebiti(d) {
  const mese = oggi().slice(0, 7);
  const l = d.vita_debiti.map((x) => {
    const mov = d.vita_movimenti.filter((m) => m.debito_id === x.id), r = residuo(x, d.vita_movimenti), rata = Number(x.rata) || 0;
    const pagata = mov.some((m) => m.data.slice(0, 7) === mese), n = rata && r ? Math.ceil(r / rata) : 0;
    const f = new Date(mese + "-15T12:00:00"); f.setMonth(f.getMonth() + n - (pagata ? 0 : 1));
    const g = rata && r && !pagata ? giorniA(`${mese}-${String(Math.min(Number(x.giorno) || ultimoGiorno(mese), ultimoGiorno(mese))).padStart(2, "0")}`) : null;
    return { x, r, rata, pagata, fine: n ? f : null, g };
  }).sort((a, b) => (a.r === 0) - (b.r === 0) || a.r - b.r);
  const vivi = l.filter((y) => y.r > 0), fini = vivi.map((y) => y.fine).filter(Boolean);
  return { l, vivi, resta: somma(vivi, (y) => y.r), totale: somma(l, (y) => y.x.totale), rate: somma(vivi, (y) => y.rata), senza: vivi.filter((y) => !y.rata).length, libero: fini.length ? new Date(Math.max(...fini)) : null };
}
const meseAnno = (f) => f.toLocaleDateString("it-IT", { month: "long", year: "numeric" });

function RiassuntoDebiti({ ctx, mostra }) {
  const c = contiDebiti(ctx.d);
  return <button onClick={() => ctx.vai({ tipo: "vita", tab: "debiti" })} style={{ border: 0, padding: 20, borderRadius: 26, background: C.card, boxShadow: `inset 0 0 0 1px ${C.bordo}`, textAlign: "left", width: "100%" }}>
    <span style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}><span className="mut">Debiti ancora da restituire</span><span style={{ fontSize: 13.5, fontWeight: 600, color: C.slate }}>Apri</span></span>
    <span style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", margin: "4px 0 12px" }}><span className="num" style={{ fontSize: 28, fontWeight: 600 }}>{mostra(c.resta)}</span><span className="mut">{!c.l.length ? "Aggiungi il primo" : !c.resta ? "Tutti chiusi" : c.libero && !c.senza ? `finisci a ${meseAnno(c.libero)}` : ""}</span></span>
    <Barra p={c.totale ? (1 - c.resta / c.totale) * 100 : 0} c="var(--green)" h={8} /></button>;
}

export function PaginaDebiti({ ctx }) {
  const { d } = ctx, [mov, setMov] = useState(null), [deb, setDeb] = useState(null);
  const conti = d.vita_conti.filter((c) => c.attivo !== false), c = contiDebiti(d), reso = c.totale - c.resta, pct = c.totale ? reso / c.totale * 100 : 0;
  const aggiungi = () => setDeb({ totale: "", gia_pagato: "" });
  const paga = ({ x, r, rata }) => setMov({ tipo: "debito", data: oggi(), conto_id: conti[0]?.id ?? null, debito_id: x.id, importo: Math.min(r, rata || r), descrizione: x.nome });
  const pagati = d.vita_movimenti.filter((m) => m.tipo === "debito").sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id).slice(0, 8);
  return <div className="pf"><style>{CSS}</style>
    {!c.l.length ? <Card><div className="vuS"><p style={{ margin: "0 0 14px", fontSize: 15, lineHeight: 1.5 }}>Scrivi a chi devi soldi, quanto e la rata.<br />Vedi quanto manca e in che mese finisci.</p><Btn onClick={aggiungi} style={{ minHeight: 46 }}>+ Aggiungi il primo debito</Btn></div></Card> : <>
      <Card style={{ padding: ctx.mobile ? 20 : 26 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}><span className="mut" style={{ fontSize: 14 }}>{c.resta ? "Ti restano da restituire" : "Hai finito tutti i debiti"}</span><Btn small onClick={aggiungi} style={{ minHeight: 40 }}>+ Debito</Btn></div>
        <div className="num" style={{ fontSize: ctx.mobile ? 40 : 50, fontWeight: 600, lineHeight: 1.1, margin: "6px 0 16px" }}>{euroC(c.resta)}</div>
        <Barra p={pct} c="var(--green)" h={12} />
        <div className="mut" style={{ marginTop: 8 }}>Hai già restituito {euroC(reso)} su {euroC(c.totale)}, il {Math.floor(pct)}%</div>
        {c.resta > 0 && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>{[["Rate ogni mese", euroC(c.rate)], ["Finisci tutto a", c.senza || !c.libero ? "–" : meseAnno(c.libero)]].map(([t, v]) => <div key={t} style={{ background: C.soft, borderRadius: 18, padding: "12px 16px" }}><div className="mut">{t}</div><div style={{ fontSize: 17, fontWeight: 650, marginTop: 3 }}>{v}</div></div>)}</div>}
        {c.senza > 0 && <div className="mut" style={{ marginTop: 10 }}>{c.senza === 1 ? "Un debito non ha" : `${c.senza} debiti non hanno`} la rata: scrivila e ti dico quando finisci.</div>}
      </Card>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,340px),1fr))" }}>{c.l.map((y) => { const { x, r, rata, pagata, fine, g } = y, p = Number(x.totale) ? (1 - r / Number(x.totale)) * 100 : 100; return <Card key={x.id} style={{ opacity: r ? 1 : .65 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}><b style={{ fontSize: 17, fontWeight: 650, lineHeight: 1.25, overflowWrap: "anywhere" }}>{x.nome}</b><button className="lk" style={{ margin: "-8px 0", minHeight: 44 }} onClick={() => setDeb(x)} aria-label={`Modifica ${x.nome}`}>Modifica</button></div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap", margin: "8px 0 10px" }}><span className="num" style={{ fontSize: 26, fontWeight: 600 }}>{euroC(r)}</span><span className="mut">{r ? `da dare su ${euroC(x.totale)}` : "Chiuso"}</span></div>
        <Barra p={p} c="var(--green)" h={8} />
        {r > 0 && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 14 }}><span style={{ fontSize: 13, lineHeight: 1.45, color: C.grey }}>{rata ? <><span style={{ color: pagata ? "var(--green)" : g < 0 ? C.red : C.text, fontWeight: 600 }}>{pagata ? "Rata del mese pagata" : g < 0 ? `Rata in ritardo di ${-g} ${g === -1 ? "giorno" : "giorni"}` : g === 0 ? "Rata oggi" : `Rata tra ${g} ${g === 1 ? "giorno" : "giorni"}`}</span><br />{euroC(rata)} al mese · finisci a {meseAnno(fine)}</> : "Senza rata"}</span><Btn small variant={pagata ? "soft" : undefined} style={{ minHeight: 44, flex: "none" }} onClick={() => paga(y)}>Paga</Btn></div>}
        {x.note && <div className="mut" style={{ marginTop: 10, whiteSpace: "pre-wrap" }}>{x.note}</div>}</Card>; })}</div>
      {pagati.length > 0 && <Card><Capo t="Ultimi pagamenti" />{pagati.map((m) => <button key={m.id} className="mv" onClick={() => setMov(m)}><span className="ic" style={{ background: tinta("#c98055"), color: "#c98055" }}><Ico k="debito" /></span><span className="tx"><b>{d.vita_debiti.find((x) => x.id === m.debito_id)?.nome || m.descrizione || "Debito"}</b><span>{new Date(m.data + "T12:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })}</span></span><b className="num" style={{ fontSize: 14.5, whiteSpace: "nowrap" }}>{euroC(m.importo)}</b></button>)}</Card>}
    </>}
    {mov && <FinestraMovimento ctx={ctx} m={mov} conti={conti} onClose={() => setMov(null)} />}
    {deb && <FinestraDebito ctx={ctx} x={deb} onClose={() => setDeb(null)} />}
  </div>;
}

// ─────────────────────────────────────────── FINESTRE
function Piede({ onElimina, onSalva, salvo }) { return <div style={{ display: "flex", gap: 8, marginTop: 20, alignItems: "center" }}>{onElimina && <Btn variant="link" onClick={onElimina} style={{ minHeight: 48, padding: "0 10px" }}>Elimina</Btn>}<Btn onClick={onSalva} disabled={salvo} style={{ flex: 1, minHeight: 50, fontSize: 15.5 }}>{salvo ? "Salvo…" : "Salva"}</Btn></div>; }
const scrivi = (n) => n == null || n === "" ? "" : String(n).replace(".", ",");
// aggiorna una tabella sullo schermo senza riscaricare tutto
const metti = (ctx, t, r) => ctx.aggiorna(t, (l) => l.some((x) => x.id === r.id) ? l.map((x) => x.id === r.id ? r : x) : [...l, r]);
const togli = (ctx, t, id) => ctx.aggiorna(t, (l) => l.filter((x) => x.id !== id));
const bustaPiu = (ctx, id, n) => id && ctx.aggiorna("vita_obiettivi", (l) => l.map((o) => o.id === id ? { ...o, valore_attuale: Number(o.valore_attuale || 0) + n } : o));

export function FinestraMovimento({ ctx, m, conti, onClose }) {
  const { d } = ctx, [f, setF] = useState({ ...m, importo: scrivi(m.importo) }), [salvo, setSalvo] = useState(false);
  const s = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const tipo = (t) => setF((x) => ({ ...x, tipo: t, categoria: t === "uscita" ? "Spesa" : t === "entrata" ? "Stipendio" : null, fissa_id: null }));
  const buste = d.vita_obiettivi.filter((o) => o.tipo === "soldi"), debiti = d.vita_debiti.filter((x) => !x.chiuso);
  const ok = async () => {
    const n = numero(f.importo);
    if (!n || isNaN(n) || (n < 0 && f.tipo !== "busta")) return alert("Scrivi l'importo");
    if (f.tipo === "busta" && !f.busta_id) return alert("Scegli la busta");
    if (f.tipo === "debito" && !f.debito_id) return alert("Scegli il debito");
    if (f.tipo === "giro" && (!f.conto_id || !f.conto_a_id || f.conto_id === f.conto_a_id)) return alert("Scegli due conti diversi");
    setSalvo(true);
    try {
      const r = await salva("gs_vita_movimenti", { id: f.id, data: f.data || oggi(), tipo: f.tipo, importo: n, categoria: ["uscita", "entrata"].includes(f.tipo) ? f.categoria : null, descrizione: f.descrizione?.trim() || null, conto_id: f.conto_id || null, conto_a_id: f.tipo === "giro" ? f.conto_a_id : null, busta_id: f.tipo === "busta" ? f.busta_id : null, debito_id: f.tipo === "debito" ? f.debito_id : null, fissa_id: f.tipo === "uscita" ? f.fissa_id || null : null, azienda_id: f.tipo === "entrata" ? f.azienda_id || null : null });
      if (m.id && m.tipo === "busta") bustaPiu(ctx, m.busta_id, -Number(m.importo));
      if (r.tipo === "busta") bustaPiu(ctx, r.busta_id, Number(r.importo));
      metti(ctx, "vita_movimenti", r); onClose();
    } catch { setSalvo(false); }
  };
  const via = async () => { if (!confirm("Eliminare questo movimento?")) return; await elimina("gs_vita_movimenti", m.id); if (m.tipo === "busta") bustaPiu(ctx, m.busta_id, -Number(m.importo)); togli(ctx, "vita_movimenti", m.id); onClose(); };
  const Et = ({ children }) => <div style={{ fontSize: 13, color: C.grey, margin: "18px 0 8px" }}>{children}</div>;
  const Chips = ({ voci, v, on }) => <div className="chips" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{voci.map(([k, l, ic]) => <button key={k} className={"chipS" + (v === k ? " on" : "")} aria-pressed={v === k} onClick={() => on(v === k ? null : k)}>{ic}{l}</button>)}</div>;
  return <Modal title={m.id ? "Movimento" : "Nuovo movimento"} onClose={onClose}>
    <Segment items={[["uscita", "Spesa"], ["entrata", "Entrata"], ["busta", "Busta"], ["debito", "Debito"], ["giro", "Sposta"]]} value={f.tipo} onChange={tipo} />
    <div style={{ position: "relative", marginTop: 12 }}><input className="impS" autoFocus={!m.importo} inputMode="decimal" value={f.importo} onChange={(e) => s("importo", e.target.value.replace(/[^\d.,-]/g, ""))} placeholder="0" aria-label="Importo in euro" onKeyDown={(e) => e.key === "Enter" && ok()} /><div style={{ textAlign: "center", fontSize: 13, color: C.grey }}>euro</div></div>
    {f.tipo === "uscita" && <><Et>Categoria</Et><div className="catS">{CAT_SOLDI.map(([n, ic, c]) => <button key={n} className={f.categoria === n ? "on" : ""} aria-pressed={f.categoria === n} onClick={() => s("categoria", n)}><span style={{ color: f.categoria === n ? "inherit" : c, display: "flex" }}><Ico k={ic} s={22} /></span>{n}</button>)}</div></>}
    {f.tipo === "entrata" && <><Et>Che entrata è</Et><Chips voci={FONTI.map((x) => [x, x])} v={f.categoria} on={(v) => s("categoria", v || "Altro")} /><Et>Da quale azienda, se c’è</Et><Chips voci={d.aziende.filter((a) => a.stato !== "in pausa").map((a) => [a.id, a.nome, <LogoAz key="l" a={a} size={20} />])} v={f.azienda_id} on={(v) => s("azienda_id", v)} /></>}
    {f.tipo === "busta" && <><Et>In quale busta</Et>{buste.length ? <Chips voci={buste.map((o) => [o.id, o.titolo])} v={f.busta_id} on={(v) => s("busta_id", v)} /> : <span style={{ color: C.grey, fontSize: 14 }}>Prima crea una busta nella scheda Buste.</span>}<div style={{ fontSize: 13, color: C.grey, marginTop: 8 }}>Per togliere soldi dalla busta scrivi il numero col meno.</div></>}
    {f.tipo === "debito" && <><Et>Quale debito</Et>{debiti.length ? <Chips voci={debiti.map((x) => [x.id, x.nome])} v={f.debito_id} on={(v) => s("debito_id", v)} /> : <span style={{ color: C.grey, fontSize: 14 }}>Prima aggiungilo nella pagina “Debiti”.</span>}</>}
    {conti.length > 0 && <><Et>{f.tipo === "entrata" ? "Arriva su" : f.tipo === "giro" ? "Da" : "Pagato con"}</Et><Chips voci={conti.map((c) => [c.id, c.nome])} v={f.conto_id} on={(v) => s("conto_id", v)} /></>}
    {f.tipo === "giro" && <><Et>A</Et><Chips voci={conti.filter((c) => c.id !== f.conto_id).map((c) => [c.id, c.nome])} v={f.conto_a_id} on={(v) => s("conto_a_id", v)} /></>}
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 150px", gap: 8, marginTop: 18 }}><Field value={f.descrizione} onChange={(v) => s("descrizione", v)} placeholder="Nota, se serve" /><Field type="date" value={f.data} onChange={(v) => s("data", v)} /></div>
    <Piede onSalva={ok} salvo={salvo} onElimina={m.id ? via : null} />
  </Modal>;
}

function FinestraConto({ ctx, c, onClose }) {
  const movs = ctx.d.vita_movimenti, usati = c.id ? movs.some((m) => m.conto_id === c.id || m.conto_a_id === c.id) : false;
  const [f, setF] = useState({ nome: c.nome || "", tipo: c.tipo || "conto", saldo: c.id ? scrivi(Math.round(saldoConto(c, movs) * 100) / 100) : "" }), [salvo, setSalvo] = useState(false);
  const s = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const ok = async () => {
    const n = f.saldo === "" ? 0 : numero(f.saldo); if (!f.nome.trim()) return alert("Scrivi il nome del conto"); if (isNaN(n)) return alert("Il saldo non è un numero");
    setSalvo(true);
    // il saldo che scrivi è quello di adesso: si sposta la partenza, i movimenti restano
    const mosso = c.id ? saldoConto({ ...c, saldo_iniziale: 0 }, movs) : 0;
    try { metti(ctx, "vita_conti", await salva("gs_vita_conti", { id: c.id, nome: f.nome.trim(), tipo: f.tipo, saldo_iniziale: Math.round((n - mosso) * 100) / 100, ordine: c.ordine ?? ctx.d.vita_conti.length + 1 })); onClose(); } catch { setSalvo(false); }
  };
  const via = async () => {
    if (!confirm(usati ? "Questo conto ha dei movimenti: lo tolgo dall'elenco ma i movimenti restano. Va bene?" : "Eliminare questo conto?")) return;
    if (usati) metti(ctx, "vita_conti", await salva("gs_vita_conti", { id: c.id, attivo: false })); else { await elimina("gs_vita_conti", c.id); togli(ctx, "vita_conti", c.id); } onClose();
  };
  return <Modal title={c.id ? c.nome : "Nuovo conto"} onClose={onClose}><div style={{ display: "grid", gap: 14 }}>
    <Segment items={[["conto", "Conto"], ["carta", "Carta"], ["contanti", "Contanti"]]} value={f.tipo} onChange={s("tipo")} style={{ justifySelf: "start" }} />
    <Field label="Nome" value={f.nome} onChange={s("nome")} placeholder="Es. Conto personale" hint="Solo un nome: non scrivere numeri di carta o IBAN." />
    <Field label={c.id ? "Saldo di adesso (€)" : "Quanto c'è adesso (€)"} value={f.saldo} onChange={(v) => s("saldo")(v.replace(/[^\d.,-]/g, ""))} placeholder="0" /></div>
    <Piede onSalva={ok} salvo={salvo} onElimina={c.id ? via : null} /></Modal>;
}

function FinestraDebito({ ctx, x, onClose }) {
  const [f, setF] = useState({ ...x, totale: scrivi(x.totale), gia_pagato: scrivi(x.gia_pagato), rata: scrivi(x.rata) }), [salvo, setSalvo] = useState(false);
  const s = (k) => (v) => setF((o) => ({ ...o, [k]: v })), n = (v) => v === "" || v == null ? null : numero(v);
  const ok = async () => {
    if (!f.nome?.trim() || !(n(f.totale) > 0)) return alert("Scrivi a chi e quanto");
    const g = n(f.giorno); if (g != null && !(g >= 1 && g <= 31)) return alert("Il giorno della rata va da 1 a 31");
    setSalvo(true); try { metti(ctx, "vita_debiti", await salva("gs_vita_debiti", { id: x.id, nome: f.nome.trim(), totale: n(f.totale), gia_pagato: n(f.gia_pagato) || 0, rata: n(f.rata), giorno: g, note: f.note || null })); onClose(); } catch { setSalvo(false); }
  };
  const via = async () => { if (!confirm("Eliminare questo debito? I pagamenti già segnati restano nei movimenti.")) return; await elimina("gs_vita_debiti", x.id); togli(ctx, "vita_debiti", x.id); onClose(); };
  return <Modal title={x.id ? x.nome : "Nuovo debito"} onClose={onClose}><div style={{ display: "grid", gap: 14 }}>
    <Field label="A chi, per cosa" value={f.nome} onChange={s("nome")} placeholder="Es. Rata macchina" />
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}><Field label="Totale (€)" value={f.totale} onChange={s("totale")} /><Field label="Già pagato prima (€)" value={f.gia_pagato} onChange={s("gia_pagato")} /><Field label="Rata al mese (€)" value={f.rata} onChange={s("rata")} /><Field label="Giorno della rata" type="number" value={f.giorno} onChange={s("giorno")} /></div>
    <Field label="Note" area={2} value={f.note} onChange={s("note")} /></div>
    <Piede onSalva={ok} salvo={salvo} onElimina={x.id ? via : null} /></Modal>;
}

function FinestraLimiti({ ctx, onClose }) {
  const [v, setV] = useState(() => Object.fromEntries(ctx.d.vita_budget.map((b) => [b.categoria, scrivi(b.limite)]))), [salvo, setSalvo] = useState(false);
  const ok = async () => {
    const righe = CAT_SOLDI.map(([n]) => [n, v[n] ? numero(v[n]) : 0]); if (righe.some(([, x]) => isNaN(x) || x < 0)) return alert("Controlla i numeri");
    setSalvo(true);
    const si = righe.filter(([, x]) => x > 0).map(([categoria, limite]) => ({ categoria, limite })), no = righe.filter(([n, x]) => !x && ctx.d.vita_budget.some((b) => b.categoria === n)).map(([n]) => n);
    const e1 = si.length ? (await supabase.from("gs_vita_budget").upsert(si, { onConflict: "persona,categoria" })).error : null;
    const e2 = no.length ? (await supabase.from("gs_vita_budget").delete().in("categoria", no)).error : null;
    if (e1 || e2) { setSalvo(false); return alert("Non salvato: " + (e1 || e2).message); }
    ctx.aggiorna("vita_budget", () => si); onClose();
  };
  return <Modal title="Limiti di spesa al mese" onClose={onClose}><div style={{ fontSize: 13.5, color: C.grey, marginBottom: 10 }}>Lascia vuoto dove non vuoi un limite.</div>
    {CAT_SOLDI.map(([n, ic, c]) => <label key={n} style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 56, borderTop: `1px solid ${C.bordo}` }}><span style={{ color: c, display: "flex" }}><Ico k={ic} s={22} /></span><span style={{ flex: 1, fontSize: 15 }}>{n}</span><input inputMode="decimal" value={v[n] || ""} onChange={(e) => setV((x) => ({ ...x, [n]: e.target.value }))} placeholder="nessuno" style={{ width: 110, border: 0, borderRadius: 12, background: C.soft, padding: "10px 12px", textAlign: "right", outline: "none" }} /></label>)}
    <Piede onSalva={ok} salvo={salvo} /></Modal>;
}
