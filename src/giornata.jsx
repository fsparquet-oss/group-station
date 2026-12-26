import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabase";
import { C, Btn, Field, Modal, oggi } from "./ui";
import { PassoScomodo } from "./rituale";
import { GG, CAT, categoria, senzaEmoji, ds, piu, lunediDi, mezzogiorno, minuti, orario, durata, nuovoId, pad, leggiRiga, linkGoogle, quanto, rigaGiorno, salvaGiorno, salvaAbitudine, salvaImpostazioni } from "./vitadati";

// La giornata (26 dic. 2026): una linea del tempo come l'app Structured, con Google Calendar, cose da fare e abitudini da spuntare.
export const CSS = `
.vt{--carta:#fffdfa;--riga:#ece5dc;--ink:#151515;--mut:#79716a;--red:#8c0b0f;color:var(--ink)}
.vt *{box-sizing:border-box}.vt .foglio *,.vt .col,.vt .col>*{min-width:0}
.vt button{font-family:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
.vt button:focus-visible,.vt a:focus-visible{outline:2px solid var(--red);outline-offset:2px}
.vt .foglio{background:var(--carta);border-radius:26px;padding:20px;box-shadow:0 12px 34px rgba(90,60,30,.08)}
.vt .tit{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:17px;font-weight:650;letter-spacing:-.2px;margin:0 0 10px}
.vt .tit small{font-size:13px;font-weight:450;color:var(--mut)}
.vt .mut{color:var(--mut);font-size:13.5px}
.vt .link{border:0;background:none;padding:6px 0;font-size:13.5px;font-weight:600;color:var(--red);text-decoration:none}
.vt .due{display:grid;gap:16px;align-items:start;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}
.vt .col{display:grid;gap:16px}
@media(max-width:1080px){.vt .due{grid-template-columns:minmax(0,1fr)}}
.vt .sett{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-top:14px}
.vt .g{border:0;background:none;padding:6px 0 7px;border-radius:16px;display:grid;justify-items:center;gap:4px;font-size:12px;color:var(--mut)}
.vt .g b{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-size:17px;font-weight:600;color:var(--ink)}
.vt .g.t b{color:var(--red)}.vt .g.on b{background:var(--ink);color:#fff}.vt .g.t.on b{background:var(--red)}
.vt .g.fuori{opacity:.35}
.vt .pt{display:flex;gap:3px;height:5px}.vt .pt i{width:5px;height:5px;border-radius:50%}
.vt .fr{width:44px;height:44px;border-radius:50%;border:0;background:#f4eee6;font-size:20px;line-height:1}
.vt .linea{position:relative;display:grid;grid-template-columns:44px 48px minmax(0,1fr) 44px;column-gap:10px;align-items:center}
.vt .ora{font-size:12.5px;color:var(--mut);text-align:right;font-variant-numeric:tabular-nums}
.vt .pill{position:relative;width:48px;border-radius:24px;display:grid;place-items:center;overflow:hidden;color:#fff;z-index:1;border:0;padding:0}
.vt .vuoto{position:relative;display:grid;grid-template-columns:44px 48px minmax(0,1fr);column-gap:10px;align-items:center;min-height:38px}
.vt .vuoto::before{content:"";justify-self:center;grid-column:2;height:100%;min-height:38px;border-left:2px dashed #d8cec2}
.vt .testo{border:0;background:none;text-align:left;padding:8px 0}
.vt .testo b{display:block;font-size:16.5px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}.vt .testo span{font-size:13px;color:var(--mut)}
.vt .fatto b{text-decoration:line-through;text-decoration-thickness:1.5px;color:var(--mut);font-weight:500}
.vt .ck{width:44px;height:44px;border:0;background:none;padding:0;display:grid;place-items:center}
.vt .ck i{width:27px;height:27px;border-radius:50%;border:2.5px solid var(--c,#b8ada1);display:grid;place-items:center;transition:background .15s}
.vt .ck.on i{background:var(--c,#151515)}.vt .ck.on svg{animation:vtck .28s cubic-bezier(.3,1.6,.6,1)}
@keyframes vtck{from{transform:scale(.2)}to{transform:none}}
@media(prefers-reduced-motion:reduce){.vt *{animation:none!important;transition:none!important}}
.vt .riga{display:flex;align-items:center;gap:8px;border-top:1px solid var(--riga);min-height:50px}.vt .riga:first-of-type{border-top:0}
.vt .scrivi{display:flex;gap:8px;margin-top:12px}
.vt .in{width:100%;font:16px/1.4 inherit;font-family:inherit;font-size:16px;color:var(--ink);background:#f6f1ea;border:1.5px solid transparent;border-radius:16px;padding:12px 14px;outline:none}
.vt .in:focus{border-color:var(--ink)}.vt .in::placeholder{color:#8b8279}
.vt .tondo{flex:none;width:48px;height:48px;border-radius:50%;border:0;background:var(--ink);color:#fff;font-size:24px;line-height:1}
.vt .sc{flex:1;min-height:46px;border-radius:14px;border:0;background:#f6f1ea;font-size:13.5px;font-weight:550;display:flex;align-items:center;justify-content:center;gap:6px}
.vt .sc.on{background:var(--ink);color:#fff}
.vt .passo{display:grid;grid-template-columns:minmax(0,1fr) 44px 74px 44px;align-items:center;border-top:1px solid var(--riga);min-height:54px;text-align:center}
.vt .passo>span{text-align:left;font-size:15px}.vt .passo b{font-size:17px;font-weight:650;font-variant-numeric:tabular-nums}.vt .passo b small{font-size:12.5px;font-weight:450;color:var(--mut)}
.vt .pm{width:40px;height:40px;border-radius:50%;border:0;background:#f4eee6;font-size:19px;line-height:1;justify-self:center}
.vt .avviso{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(104px + env(safe-area-inset-bottom));z-index:45;background:#151515;color:#fff;border-radius:18px;padding:12px 18px;font-size:14px;width:max-content;max-width:calc(100vw - 32px);box-shadow:0 12px 30px rgba(0,0,0,.25)}
.vt .avviso a{color:#ffb48a;font-weight:600;white-space:nowrap}
`;

const DIS = {
  lavoro: <path d="M4 20V10l8-6 8 6v10M9 20v-6h6v6" />, appuntamento: <><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M8 3.5v4M16 3.5v4M4 10.5h16" /></>,
  intenso: <path d="M13 3L5 13.5h6L10 21l9-11.5h-6.500z" />, dio: <path d="M12 6.500C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500v13" />,
  corpo: <path d="M7 7v10M4 9.500v5M17 7v10M20 9.500v5M7 12h10" />, lettura: <path d="M6 4h11a1 1 0 0 1 1 1v15H7.500A2.500 2.500 0 0 1 5 17.500V5a1 1 0 0 1 1-1zM5 17.500A2.500 2.500 0 0 1 7.500 15H18" />,
  famiglia: <path d="M12 20s-7-4.400-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z" />, viaggio: <path d="M20.500 3.500L3.500 10l6.500 3.500L13.500 20z M10 13.500l4-4" />,
  riposo: <path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z" />, altro: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4.500l3 1.500" /></>,
};
const Ico = ({ k, s = 22 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={{ position: "relative" }} aria-hidden>{DIS[k] || DIS.altro}</svg>;

export function Spunta({ on, colore, onClick, nome }) {
  return <button className={"ck" + (on ? " on" : "")} style={{ "--c": colore }} onClick={onClick} aria-pressed={!!on} aria-label={`${on ? "Fatto" : "Segna fatto"}: ${nome}`}>
    <i>{on && <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.500l3.500 3.500L13 4.500" /></svg>}</i></button>;
}
export const Faccia = ({ v, s = 22 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M9 9.500v.6M15 9.500v.6" /><path d={v === 1 ? "M8.500 16.200c1.800-2.200 5.200-2.200 7 0" : v === 2 ? "M8.500 15h7" : "M8.500 14.200c1.800 2.400 5.200 2.400 7 0"} /></svg>;

// ---------- Google Calendar: scarica il mese che si sta guardando ----------
function useCalendario(giorno, link) {
  const mese = giorno.slice(0, 7);
  const [cal, setCal] = useState({ stato: "carico", eventi: [], mese: "" });
  const giro = useRef(0);
  const carica = async () => {
    const mio = ++giro.current;
    if (!link) return setCal({ stato: "manca_link", eventi: [], mese });
    setCal((c) => ({ ...c, stato: "carico" }));
    const { data, error } = await supabase.functions.invoke("gs-calendario", { body: { da: piu(mese + "-01", -7), a: piu(mese + "-01", 38) } });
    if (mio !== giro.current) return;
    if (error || data?.errore) return setCal((c) => ({ stato: data?.errore || "errore", eventi: c.eventi, mese }));
    setCal({ stato: "ok", eventi: data.eventi || [], mese, ora: new Date() });
  };
  useEffect(() => { carica(); }, [mese, link]);
  return [cal, carica];
}

export function Giornata({ ctx, abitudini, onAbitudini }) {
  const { d, giorno, setGiorno } = ctx;
  const imp = (d.vita_impostazioni || [])[0] || {};
  const [adesso, setAdesso] = useState(new Date());
  const T = ds(adesso);
  const ultimoT = useRef(T);
  useEffect(() => {
    const f = () => setAdesso(new Date());
    const i = setInterval(f, 30000); document.addEventListener("visibilitychange", f);
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", f); };
  }, []);
  // app lasciata aperta fino al giorno dopo: passa da sola al nuovo oggi
  useEffect(() => { if (T !== ultimoT.current) { if (giorno === ultimoT.current) setGiorno(T); ultimoT.current = T; } }, [T]);

  const [cal, caricaCal] = useCalendario(giorno, imp.ical_url);
  const R = rigaGiorno(ctx, giorno);
  const piano = (R.piano || []).map((p, i) => ({ ...p, id: p.id || "v" + i }));
  const calFatti = R.cal_fatti || {};
  const [mese, setMese] = useState(false);
  const [apri, setApri] = useState(null);
  const [avviso, setAvviso] = useState(null);
  useEffect(() => { if (!avviso) return; const t = setTimeout(() => setAvviso(null), 5000); return () => clearTimeout(t); }, [avviso]);

  const evGiorno = cal.eventi.filter((e) => e.k === giorno);
  const tutto = evGiorno.filter((e) => e.t === "tutto il giorno");
  const voci = useMemo(() => evGiorno.filter((e) => e.t !== "tutto il giorno").map((e) => {
    const da = minuti(e.t); let a = e.fine ? minuti(e.fine) : da + 30; if (a < da) a = 1440;
    return { id: e.id, cal: true, x: senzaEmoji(e.x), da, a, d: !!calFatti[e.id], cat: categoria(e.x), luogo: e.luogo, note: e.note };
  }).concat(piano.filter((p) => p.t).map((p) => ({ ...p, da: minuti(p.t), a: Math.min(1440, minuti(p.t) + (p.dur || 30)), cat: p.cat || categoria(p.x) })))
    .sort((a, b) => a.da - b.da || a.a - b.a), [cal.eventi, R.piano, R.cal_fatti, giorno]);
  const liberi = piano.filter((p) => !p.t);

  const val = (a, g = giorno) => d.vita_valori.find((v) => v.abitudine_id === a.id && v.giorno === g);
  const fatta = (a, g = giorno) => quanto(a, val(a, g)) >= 1;
  const tot = voci.length + liberi.length + abitudini.length;
  const fatte = voci.filter((v) => v.d).length + liberi.filter((v) => v.d).length + abitudini.filter((a) => fatta(a)).length;

  const spunta = (v) => v.cal ? salvaGiorno(ctx, giorno, { cal_fatti: { ...calFatti, [v.id]: !v.d } })
    : salvaGiorno(ctx, giorno, { piano: piano.map((p) => p.id === v.id ? { ...p, d: !p.d } : p) });
  function metti(voce, giorni) {
    giorni.forEach((g) => salvaGiorno(ctx, g, { piano: [...(rigaGiorno(ctx, g).piano || []), { id: nuovoId(), d: false, ...voce }] }));
  }
  function aggiungiRighe(righe) {
    // più righe sullo stesso giorno: si sommano prima di salvare
    const per = {}; const lette = righe.map((r) => leggiRiga(r, giorno, T));
    lette.forEach((l) => l.giorni.forEach((g) => { (per[g] = per[g] || [...(rigaGiorno(ctx, g).piano || [])]).push({ id: nuovoId(), x: l.x, t: l.t, dur: 30, cat: categoria(l.x), d: false }); }));
    Object.entries(per).forEach(([g, p]) => salvaGiorno(ctx, g, { piano: p }));
    const u = lette[0], altrove = Object.keys(per).filter((g) => g !== giorno).sort();
    const nomi = (l) => l.map((g) => `${GG[mezzogiorno(g).getDay()]} ${mezzogiorno(g).getDate()}`).join(", ");
    if (lette.length > 1) setAvviso({ t: `${lette.length} cose messe in ordine` });
    else if (u.giorni.length > 1) setAvviso({ t: `Messo per ${nomi(u.giorni)}.`, url: linkGoogle({ x: u.x, k: u.giorni[0], t: u.t, giorni: u.dow }), l: "Ripeti ogni settimana" });
    else if (altrove.length) setAvviso({ t: `Messo ${nomi(altrove)}` });
  }
  function salvaVoce(v, g0, g1) {
    const { nuova, ...voce } = v;
    if (g0 === g1 || nuova) {
      const base = (rigaGiorno(ctx, g1).piano || []).map((p, i) => ({ ...p, id: p.id || "v" + i }));
      salvaGiorno(ctx, g1, { piano: nuova ? [...base, voce] : base.map((p) => p.id === voce.id ? voce : p) });
    } else { metti({ ...voce, id: nuovoId() }, [g1]); salvaGiorno(ctx, g0, { piano: piano.filter((p) => p.id !== voce.id) }); }
  }

  // rimaste indietro ieri
  const ieri = piu(T, -1), rimaste = giorno === T ? (rigaGiorno(ctx, ieri).piano || []).filter((p) => !p.d) : [];
  const riporta = () => {
    salvaGiorno(ctx, T, { piano: [...piano, ...rimaste.map((p) => ({ ...p, id: nuovoId() }))] });
    salvaGiorno(ctx, ieri, { piano: (rigaGiorno(ctx, ieri).piano || []).filter((p) => p.d) });
  };

  const ora = adesso.getHours() * 60 + adesso.getMinutes();
  const nG = mezzogiorno(giorno);
  const nuovaAlle = (m) => setApri({ nuova: true, id: nuovoId(), x: "", t: orario(m), dur: 30, d: false });
  const puntini = (g) => {
    const cats = cal.eventi.filter((e) => e.k === g).map((e) => categoria(e.x)).concat((rigaGiorno(ctx, g).piano || []).map((p) => p.cat || categoria(p.x)));
    return [...new Set(cats)].slice(0, 4);
  };
  const Giorno = ({ g, corto, fuori }) => (
    <button className={`g${g === T ? " t" : ""}${g === giorno ? " on" : ""}${fuori ? " fuori" : ""}`} onClick={() => setGiorno(g)} aria-current={g === giorno ? "date" : undefined} aria-label={mezzogiorno(g).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" })}>
      {!corto && <span>{GG[mezzogiorno(g).getDay()]}</span>}<b>{Number(g.slice(8))}</b><span className="pt">{puntini(g).map((c) => <i key={c} style={{ background: CAT[c].c }} />)}</span>
    </button>);
  const primo = giorno.slice(0, 8) + "01", inizioM = lunediDi(primo);
  const spostaMese = (n) => { const x = mezzogiorno(primo); x.setMonth(x.getMonth() + n); setGiorno(ds(x)); };
  const lun = lunediDi(giorno);
  const problema = cal.stato !== "ok" && cal.stato !== "carico";

  return (
    <div className="due" style={{ marginTop: 14 }}>
      <div className="col">
        <section className="foglio">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={() => setMese(!mese)} aria-expanded={mese} style={{ flex: 1, border: 0, background: "none", textAlign: "left", padding: 0 }}>
              <div style={{ fontSize: 27, fontWeight: 700, letterSpacing: -.8, lineHeight: 1.1 }}>{nG.getDate()} {nG.toLocaleDateString("it-IT", { month: "long" })} <span style={{ color: "var(--red)" }}>{nG.getFullYear()}</span> <span style={{ fontSize: 14, color: "var(--mut)" }}>{mese ? "▴" : "▾"}</span></div>
              <div className="mut" style={{ marginTop: 4 }}>{tot ? fatte === tot ? "Tutto fatto. Giornata chiusa." : `${fatte} di ${tot} cose fatte` : "Giornata libera"}</div>
            </button>
            <AnelloG p={tot ? fatte / tot : 0} />
          </div>
          {mese ? <>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}><button className="fr" onClick={() => spostaMese(-1)} aria-label="Mese prima">‹</button><button className="fr" onClick={() => spostaMese(1)} aria-label="Mese dopo">›</button></div>
            <div className="sett">{["lun", "mar", "mer", "gio", "ven", "sab", "dom"].map((x) => <span key={x} className="mut" style={{ textAlign: "center", fontSize: 12 }}>{x}</span>)}
              {Array.from({ length: 42 }, (_, i) => piu(inizioM, i)).filter((g, i, l) => i < 35 || l[35].slice(0, 7) === giorno.slice(0, 7)).map((g) => <Giorno key={g} g={g} corto fuori={g.slice(0, 7) !== giorno.slice(0, 7)} />)}</div>
          </> : <div style={{ display: "grid", gridTemplateColumns: "28px minmax(0,1fr) 28px", alignItems: "center", margin: "0 -8px" }}>
            <button onClick={() => setGiorno(piu(giorno, -7))} aria-label="Settimana prima" style={{ border: 0, background: "none", height: 60, fontSize: 22, padding: 0, color: "var(--mut)" }}>‹</button>
            <div className="sett">{Array.from({ length: 7 }, (_, i) => piu(lun, i)).map((g) => <Giorno key={g} g={g} />)}</div>
            <button onClick={() => setGiorno(piu(giorno, 7))} aria-label="Settimana dopo" style={{ border: 0, background: "none", height: 60, fontSize: 22, padding: 0, color: "var(--mut)" }}>›</button>
          </div>}
          {giorno !== T && <div style={{ textAlign: "center" }}><button className="link" onClick={() => setGiorno(T)}>Torna a oggi</button></div>}

          {tutto.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 14 }}>{tutto.map((e) => { const c = CAT[categoria(e.x)].c; return <span key={e.id} style={{ background: c + "22", borderRadius: 12, padding: "8px 12px", fontSize: 14, fontWeight: 550 }}>{e.x}</span>; })}</div>}

          <div style={{ marginTop: 18 }}>
            {voci.map((v, i) => {
              const c = CAT[v.cat]?.c || CAT.altro.c, prec = voci.slice(0, i).reduce((m, x) => Math.max(m, x.a), 0);
              const buco = i ? v.da - prec : 0, dur = v.a - v.da, h = Math.min(132, 48 + Math.max(0, dur - 30) * .45);
              const inCorso = giorno === T && ora >= v.da && ora < v.a, p = inCorso ? (ora - v.da) / dur : 0;
              const passato = giorno < T || (giorno === T && ora >= v.a);
              return (
                <React.Fragment key={(v.cal ? "c" : "p") + v.id}>
                  {i > 0 && (buco >= 10 ? <Vuoto min={buco} da={prec} adesso={giorno === T && ora >= prec && ora < v.da ? v.da - ora : null} onPiu={nuovaAlle} /> : <div style={{ height: 8 }} />)}
                  <div className={"linea" + (v.d ? " fatto" : "")}>
                    <span className="ora" style={inCorso ? { color: "var(--red)", fontWeight: 700 } : null}>{orario(v.da)}</span>
                    <button className="pill" tabIndex={-1} aria-hidden onClick={() => setApri(v)} style={{ height: h, background: v.d || !passato ? c : c + "99", opacity: v.d ? .45 : 1 }}>
                      {inCorso && <span style={{ position: "absolute", left: 0, right: 0, top: 0, height: p * 100 + "%", background: "rgba(0,0,0,.24)" }} />}<Ico k={v.cat} />
                    </button>
                    <button className="testo" onClick={() => setApri(v)}><b>{v.x}</b>
                      <span>{orario(v.da)}–{orario(v.a)} · {inCorso ? <strong style={{ color: "var(--red)", fontWeight: 600 }}>ancora {durata(v.a - ora)}</strong> : durata(dur)}{i > 0 && buco < 0 ? " · in contemporanea" : ""}</span></button>
                    <Spunta on={v.d} colore={c} nome={v.x} onClick={() => spunta(v)} />
                  </div>
                </React.Fragment>);
            })}
            {!voci.length && <p className="mut" style={{ textAlign: "center", margin: "10px 0 4px" }}>{cal.stato === "carico" ? "Carico il calendario…" : "Niente con un orario. Scrivi qui sotto cosa vuoi fare."}</p>}
          </div>

          <Aggiungi onOk={(t) => aggiungiRighe([t])} />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 6 }}>
            <span className="mut" style={{ fontSize: 12.5 }}>{cal.stato === "carico" ? "Google Calendar: carico…" : cal.stato === "ok" ? `Google Calendar aggiornato alle ${pad(cal.ora.getHours())}:${pad(cal.ora.getMinutes())}` : cal.stato === "manca_link" ? "Google Calendar non collegato" : cal.stato === "link_non_valido" ? "Il link del calendario non è giusto" : "Google Calendar non risponde"}</span>
            {imp.ical_url && <button className="link" onClick={caricaCal}>Aggiorna</button>}
          </div>
          {problema && (cal.stato === "manca_link" || cal.stato === "link_non_valido") && <CollegaCalendario errato={cal.stato === "link_non_valido"} salva={(u) => salvaImpostazioni(ctx, { ical_url: u })} />}
        </section>

        <section className="foglio">
          <h2 className="tit">Da fare, senza orario<small>{liberi.length ? `${liberi.filter((v) => v.d).length} di ${liberi.length}` : ""}</small></h2>
          {rimaste.length > 0 && <div style={{ background: "#f6f1ea", borderRadius: 16, padding: "10px 14px", marginBottom: 6, display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between" }}><span style={{ fontSize: 14 }}>{rimaste.length === 1 ? <>Ieri è rimasto: <b>{rimaste[0].x}</b></> : <>Ieri sono rimaste <b>{rimaste.length} cose</b></>}</span><button className="link" style={{ whiteSpace: "nowrap" }} onClick={riporta}>Porta a oggi</button></div>}
          {liberi.map((v) => <div key={v.id} className={"riga" + (v.d ? " fatto" : "")}><button className="testo" style={{ flex: 1 }} onClick={() => setApri(v)}><b>{v.x}</b></button><Spunta on={v.d} colore={CAT[v.cat || categoria(v.x)].c} nome={v.x} onClick={() => spunta(v)} /></div>)}
          {!liberi.length && <p className="mut" style={{ margin: "0 0 4px" }}>Vuoto. Quello che scrivi senza ora finisce qui.</p>}
          <SvuotaTesta iniziale={imp.testa || ""} salva={(t) => t !== (imp.testa || "") && salvaImpostazioni(ctx, { testa: t })} smista={aggiungiRighe} />
        </section>
        <div style={{ marginTop: -18 }}><PassoScomodo ctx={ctx} /></div>
      </div>

      <div className="col">
        <section className="foglio">
          <h2 className="tit">Abitudini<button className="link" onClick={onAbitudini}>Modifica</button></h2>
          {abitudini.map((a) => <Abitudine key={a.id} a={a} v={val(a)} ok={fatta(a)} serie={(() => { let n = 0, g = fatta(a, T) ? T : piu(T, -1); while (fatta(a, g) && n < 400) { n++; g = piu(g, -1); } return n; })()} scrivi={(campi) => salvaAbitudine(ctx, a, giorno, campi)} />)}
          {!abitudini.length && <p className="mut">Nessuna abitudine. Premi Modifica per aggiungerne una.</p>}
        </section>

        <section className="foglio">
          <h2 className="tit">Com’è andata?<small>finisce nel quaderno</small></h2>
          <Riga valore={R.momento || ""} chiave={giorno} salva={(t) => salvaGiorno(ctx, giorno, { momento: t || null })} />
          <Scelta titolo="Umore" v={R.umore} voci={[[1, "Giù"], [2, "Così così"], [3, "Bene"]]} icona on={(n) => salvaGiorno(ctx, giorno, { umore: n })} />
          <Scelta titolo="Stress" v={R.stress} voci={[[1, "Poco"], [2, "Medio"], [3, "Tanto"]]} on={(n) => salvaGiorno(ctx, giorno, { stress: n })} />
        </section>

        <section className="foglio">
          <h2 className="tit">I numeri del giorno</h2>
          <Passo n="Sonno" v={R.sonno == null ? null : Number(R.sonno)} u="h" passo={.5} parti={7} max={14} on={(v) => salvaGiorno(ctx, giorno, { sonno: v })} />
          <Passo n="Acqua" v={R.acqua} u="/ 8" passo={1} parti={0} max={30} on={(v) => salvaGiorno(ctx, giorno, { acqua: v })} />
          <Passo n="Movimento" v={R.movimento} u="min" passo={10} parti={0} max={600} on={(v) => salvaGiorno(ctx, giorno, { movimento: v })} />
          <Passo n="Pagine lette" v={R.pagine} u="pag." passo={5} parti={0} max={900} on={(v) => { const letto = Math.max(0, (imp.libro_letto || 0) + v - (R.pagine || 0)); salvaGiorno(ctx, giorno, { pagine: v }); salvaImpostazioni(ctx, { libro_letto: imp.libro_pagine ? Math.min(imp.libro_pagine, letto) : letto }); }} />
          <Libro imp={imp} salva={(c) => salvaImpostazioni(ctx, c)} />
        </section>
      </div>

      {apri && <SchedaVoce v={apri} giorno={giorno} onClose={() => setApri(null)} onSalva={salvaVoce} onTogli={(v) => salvaGiorno(ctx, giorno, { piano: piano.filter((p) => p.id !== v.id) })} />}
      {avviso && <div className="avviso" role="status">{avviso.t}{avviso.url && <> <a href={avviso.url} target="_blank" rel="noreferrer">{avviso.l}</a></>}</div>}
    </div>
  );
}

function AnelloG({ p }) {
  const r = 25, c = 2 * Math.PI * r;
  return <svg width="62" height="62" viewBox="0 0 62 62" role="img" aria-label={`${Math.round(p * 100)} per cento`} style={{ flex: "none" }}><circle cx="31" cy="31" r={r} fill="none" stroke="#efe7dc" strokeWidth="6" />{p > 0 && <circle cx="31" cy="31" r={r} fill="none" stroke="#8c0b0f" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 31 31)" style={{ transition: "stroke-dasharray .3s" }} />}<text x="31" y="36" textAnchor="middle" fontSize="15" fontWeight="650" fill="#151515">{Math.round(p * 100)}%</text></svg>;
}

function Vuoto({ min, da, adesso, onPiu }) {
  return <div className="vuoto"><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gridColumn: 3 }}>
    <span className="mut">{adesso != null ? <b style={{ color: "var(--red)", fontWeight: 600 }}>Libero ancora {durata(adesso)}</b> : `${durata(min)} ${min === 60 ? "libera" : "liberi"}`}</span>
    <button onClick={() => onPiu(da)} aria-label={`Aggiungi alle ${orario(da)}`} style={{ width: 44, height: 38, border: 0, background: "none", fontSize: 20, color: "var(--mut)" }}>+</button></div></div>;
}

function Aggiungi({ onOk }) {
  const [t, setT] = useState("");
  const ok = () => { if (t.trim()) { onOk(t.trim()); setT(""); } };
  return <form className="scrivi" onSubmit={(e) => { e.preventDefault(); ok(); }}><input className="in" value={t} onChange={(e) => setT(e.target.value)} placeholder="Gommista martedì 16" aria-label="Aggiungi una cosa da fare" enterKeyHint="done" /><button className="tondo" aria-label="Aggiungi">+</button></form>;
}

function SvuotaTesta({ iniziale, salva, smista }) {
  const [apri, setApri] = useState(!!iniziale);
  const [t, setT] = useState(iniziale);
  if (!apri) return <button className="link" onClick={() => setApri(true)}>Svuota la testa: scrivi tutto insieme</button>;
  return <div style={{ marginTop: 10 }}>
    <textarea className="in" rows={4} value={t} onChange={(e) => setT(e.target.value)} onBlur={() => salva(t)} placeholder={"Un pensiero per riga\nchiamare il commercialista domani 10\ncomprare fiori"} aria-label="Svuota la testa" />
    <div style={{ display: "flex", justifyContent: "flex-end", gap: 14, alignItems: "center", marginTop: 8 }}><button className="link" onClick={() => setApri(false)}>Chiudi</button><Btn onClick={() => { const r = t.split("\n").map((s) => s.trim()).filter(Boolean); if (!r.length) return; smista(r); setT(""); salva(""); setApri(false); }}>Metti in ordine</Btn></div>
  </div>;
}

function Abitudine({ a, v, ok, serie, scrivi }) {
  const [t, setT] = useState(v?.valore ?? "");
  useEffect(() => setT(v?.valore ?? ""), [v?.valore, v?.giorno]);
  const nome = a.nome.replace(/\s*\(.*\)$/, "");
  const invia = () => { const s = String(t).replace(",", ".").trim(); if (s === String(v?.valore ?? "")) return; if (s === "") scrivi({ valore: null }); else if (!isNaN(Number(s))) scrivi({ valore: Number(s) }); else setT(v?.valore ?? ""); };
  return <div className={"riga" + (ok ? " fatto" : "")}>
    <div className="testo" style={{ flex: 1 }}><b style={{ fontSize: 15.5 }}>{nome}</b>{serie > 1 && <span>{serie} giorni di fila</span>}</div>
    {a.tipo === "numero" && <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }} className="mut"><input className="in" inputMode="decimal" value={t} onChange={(e) => setT(e.target.value)} onBlur={invia} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} placeholder="0" aria-label={`${nome}, ${a.unita || "numero"}`} style={{ width: 62, padding: "8px 6px", textAlign: "center" }} />{a.obiettivo ? `/ ${Number(a.obiettivo)} ` : ""}{a.unita || ""}</label>}
    <Spunta on={ok} colore="#151515" nome={nome} onClick={() => a.tipo === "check" ? scrivi({ fatto: !v?.fatto }) : scrivi({ valore: ok ? null : Number(a.obiettivo || 1) })} />
  </div>;
}

function Riga({ valore, chiave, salva }) {
  const [t, setT] = useState(valore);
  useEffect(() => setT(valore), [valore, chiave]);
  return <input className="in" value={t} onChange={(e) => setT(e.target.value)} onBlur={() => t.trim() !== valore && salva(t.trim())} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} placeholder="Il momento da ricordare" aria-label="Il momento da ricordare" />;
}
function Scelta({ titolo, v, voci, on, icona }) {
  return <div style={{ marginTop: 14 }}><div className="mut" style={{ marginBottom: 6 }}>{titolo}</div><div style={{ display: "flex", gap: 6 }}>{voci.map(([n, l]) => <button key={n} className={"sc" + (v === n ? " on" : "")} aria-pressed={v === n} onClick={() => on(v === n ? null : n)}>{icona && <Faccia v={n} s={20} />}{l}</button>)}</div></div>;
}
function Passo({ n, v, u, passo, parti, max, on }) {
  const cambia = (s) => on(v == null ? (s > 0 && !parti ? passo : parti) : Math.min(max, Math.max(0, v + s * passo)));
  return <div className="passo"><span>{n}</span><button className="pm" onClick={() => cambia(-1)} aria-label={`${n} meno`}>−</button><b>{v == null ? "–" : v.toLocaleString("it-IT")} <small>{u}</small></b><button className="pm" onClick={() => cambia(1)} aria-label={`${n} più`}>+</button></div>;
}
function Libro({ imp, salva }) {
  const p = imp.libro_pagine ? Math.min(100, (imp.libro_letto || 0) / imp.libro_pagine * 100) : 0;
  return <div style={{ borderTop: "1px solid var(--riga)", paddingTop: 12 }}>
    <div style={{ display: "flex", gap: 8 }}><input key={"l" + imp.libro} className="in" defaultValue={imp.libro || ""} placeholder="Che libro leggi?" aria-label="Libro" onBlur={(e) => { const n = e.target.value.trim() || null; if (n !== (imp.libro || null)) salva({ libro: n, libro_letto: 0 }); }} />
      <input key={"p" + imp.libro_pagine} className="in" inputMode="numeric" defaultValue={imp.libro_pagine || ""} placeholder="pagine" aria-label="Pagine del libro" style={{ width: 92, flex: "none", textAlign: "center" }} onBlur={(e) => { const n = parseInt(e.target.value, 10) || null; if (n !== (imp.libro_pagine || null)) salva({ libro_pagine: n }); }} /></div>
    {imp.libro_pagine ? <><div style={{ height: 6, borderRadius: 6, background: "#efe7dc", marginTop: 12, overflow: "hidden" }}><div style={{ width: p + "%", height: "100%", background: "var(--ink)" }} /></div><div className="mut" style={{ marginTop: 6 }}>{imp.libro_letto || 0} di {imp.libro_pagine} pagine</div></> : null}
  </div>;
}

function SchedaVoce({ v, giorno, onClose, onSalva, onTogli }) {
  const [f, setF] = useState(() => { const { da, a, cal, ...r } = v; return { dur: 30, ...r }; });
  const [g, setG] = useState(giorno);
  const s = (k) => (x) => setF((o) => ({ ...o, [k]: x }));
  if (v.cal) return <Modal title={v.x} onClose={onClose}>
    <div style={{ fontSize: 15, lineHeight: 1.5 }}>{orario(v.da)}–{orario(v.a)}{v.luogo && <><br /><a href={"https://maps.google.com/?q=" + encodeURIComponent(v.luogo)} target="_blank" rel="noreferrer">{v.luogo}</a></>}</div>
    {v.note && <div style={{ whiteSpace: "pre-wrap", fontSize: 14.5, lineHeight: 1.5, marginTop: 12, overflowWrap: "anywhere" }}>{v.note}</div>}
    <p style={{ fontSize: 13, color: C.slate }}>Arriva da Google Calendar: ora e nome si cambiano lì.</p>
    <a href={`https://calendar.google.com/calendar/r/day/${giorno.split("-").map(Number).join("/")}`} target="_blank" rel="noreferrer" style={{ fontWeight: 600, fontSize: 14 }}>Apri Google Calendar</a>
  </Modal>;
  const cat = f.cat || categoria(f.x || "");
  const chip = (on, c = C.text) => ({ border: 0, borderRadius: 999, padding: "10px 14px", fontSize: 13.5, fontWeight: 550, background: on ? c : "#efe8df", color: on ? "#fff" : C.text });
  const ok = () => { if (!f.x.trim()) return alert("Scrivi cosa devi fare"); onSalva({ ...f, x: f.x.trim(), cat }, giorno, g); onClose(); };
  return <Modal title={v.nuova ? "Nuova cosa da fare" : "Modifica"} onClose={onClose}>
    <div style={{ display: "grid", gap: 14 }}>
      <Field label="Cosa" value={f.x} onChange={s("x")} placeholder="Es. Sopralluogo via Appia" />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}><Field label="Giorno" type="date" value={g} onChange={(x) => x && setG(x)} /><Field label="Ora (vuota = senza orario)" type="time" value={f.t} onChange={s("t")} /></div>
      {f.t && <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{[15, 30, 45, 60, 90, 120, 180, 240].map((m) => <button key={m} onClick={() => s("dur")(m)} style={chip(f.dur === m)}>{durata(m)}</button>)}</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{Object.entries(CAT).map(([k, x]) => <button key={k} onClick={() => s("cat")(k)} style={chip(cat === k, x.c)}>{x.n}</button>)}</div>
      <Field label="Note" area={2} value={f.note} onChange={s("note")} />
      {f.x.trim() && <a href={linkGoogle({ x: f.x, k: g, t: f.t, dur: f.dur, note: f.note })} target="_blank" rel="noreferrer" style={{ fontSize: 14, fontWeight: 600 }}>Copia su Google Calendar</a>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>{v.nuova ? <span /> : <Btn variant="link" onClick={() => { onTogli(v); onClose(); }}>Elimina</Btn>}<div style={{ display: "flex", gap: 8 }}><Btn variant="soft" onClick={onClose}>Annulla</Btn><Btn onClick={ok}>Salva</Btn></div></div>
    </div>
  </Modal>;
}

function CollegaCalendario({ salva, errato }) {
  const [u, setU] = useState("");
  return <div style={{ marginTop: 8 }}>
    {errato && <p style={{ color: "var(--red)" }}>Il link salvato non è un link iCal di Google Calendar. Incollalo di nuovo.</p>}
    <ol className="mut" style={{ margin: "0 0 10px", paddingLeft: 18, lineHeight: 1.6 }}><li>Apri calendar.google.com dal computer.</li><li>Impostazioni, il tuo calendario, “Integra calendario”.</li><li>Copia “Indirizzo segreto in formato iCal” e incollalo qui. Non darlo a nessuno.</li></ol>
    <div className="scrivi"><input className="in" value={u} onChange={(e) => setU(e.target.value)} placeholder="https://calendar.google.com/…/basic.ics" aria-label="Link iCal" /><Btn onClick={() => u.trim() && salva(u.trim())}>Collega</Btn></div>
  </div>;
}

// ---------- Ruota della vita (sta in Obiettivi) ----------
const AREE_RUOTA = ["Dio", "Moglie", "Famiglia", "Soldi", "Lavoro", "Corpo", "Crescita", "Svago"];
export function Ruota({ ctx }) {
  const salvata = (ctx.d.vita_impostazioni || [])[0]?.ruota || {};
  const [loc, setLoc] = useState({});
  const ruota = AREE_RUOTA.map((a) => [a, Number(loc[a] ?? salvata[a] ?? 5)]);
  const bassa = ruota.reduce((m, x) => x[1] < m[1] ? x : m);
  const salva = () => Object.keys(loc).length && salvaImpostazioni(ctx, { ruota: { ...salvata, ...loc } });
  const pt = (i, v) => { const a = -Math.PI / 2 + i * Math.PI / 4; return [150 + Math.cos(a) * 10.5 * v, 150 + Math.sin(a) * 10.5 * v]; };
  const poli = (f) => ruota.map((w, i) => pt(i, f(w)).join(",")).join(" ");
  return <section className="foglio" style={{ marginTop: 14 }}>
    <h2 className="tit">Ruota della vita<small>la più bassa: {bassa[0]}</small></h2>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,270px),1fr))", gap: 14, alignItems: "center" }}>
      <div>{ruota.map(([a, v]) => <label key={a} style={{ display: "grid", gridTemplateColumns: "76px minmax(0,1fr) 22px", gap: 10, alignItems: "center", fontSize: 14.5, minHeight: 38 }}>{a}<input type="range" min="1" max="10" value={v} style={{ accentColor: "#8c0b0f", width: "100%" }} onChange={(e) => setLoc((x) => ({ ...x, [a]: +e.target.value }))} onPointerUp={salva} onKeyUp={salva} onBlur={salva} /><b>{v}</b></label>)}</div>
      <svg viewBox="-40 0 380 300" style={{ width: "100%", maxWidth: 340, margin: "auto" }} aria-hidden>{[2.5, 5, 7.5, 10].map((k) => <polygon key={k} points={poli(() => k)} fill="none" stroke="#e2d8cb" />)}<polygon points={poli((w) => w[1])} fill="rgba(140,11,15,.14)" stroke="#8c0b0f" strokeWidth="2" />{ruota.map((w, i) => { const [x, y] = pt(i, 12.6); return <text key={w[0]} x={x} y={y + 4} textAnchor="middle" fontSize="13" fill="#79716a">{w[0]}</text>; })}</svg>
    </div></section>;
}
