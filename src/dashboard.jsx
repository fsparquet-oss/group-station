import React, { useState } from "react";
import { supabase } from "./supabase";
import { salva } from "./db";
import { C, LogoAz, Btn, Card, Dot, Vuoto, Label, Anello, vetro, num, euro, data, oggi } from "./ui";
import { tutteScadenze, coloreScad, OrgPerAzienda, ModificaScadenza, ModificaObiettivo } from "./views";
import { OggiGruppo, statoControlli } from "./oggi";
import { PercorsoObiettivi } from "./infografica";
import { ModificaFissa } from "./spesefisse";
import { PianoCassa, NuovoIncasso, TimelineScadenze, segnaPagata } from "./cassa";

const attiveDi = (ctx) => ctx.d.aziende.filter((a) => a.stato !== "in pausa" && (ctx.admin || ctx.d.accessi.some((x) => x.azienda_id === a.id && x.email.toLowerCase() === ctx.email)));
const pctObiettivo = (o) => o.valore_attuale != null && o.valore_obiettivo ? Math.min(100, (Number(o.valore_attuale) / Number(o.valore_obiettivo)) * 100) : 0;

const Freccia = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>;

// ─────────────────────────────────────────── DASHBOARD
const meseMeno = (m, n) => { const [y, k] = m.split("-").map(Number), x = new Date(y, k - 1 - n, 15); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`; };
const corto = (m) => new Date(m + "-15T12:00:00").toLocaleDateString("it-IT", { month: "short" });
const Svg = ({ children, s = 22 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>;
const Testa = ({ t, l, on }) => <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, minHeight: 32, marginBottom: 10 }}><h2 style={{ margin: 0, fontSize: 16, fontWeight: 650, letterSpacing: -0.2 }}>{t}</h2>{l && <button onClick={on} style={{ border: 0, background: "none", padding: "8px 0", fontSize: 13.5, fontWeight: 600, color: C.slate, display: "flex", alignItems: "center", gap: 3, whiteSpace: "nowrap" }}>{l} <Freccia /></button>}</div>;

export function Dashboard({ ctx }) {
  const { d, vai, mobile } = ctx;
  const attive = attiveDi(ctx), ids = new Set(attive.map((a) => a.id)), T = oggi(), mese = T.slice(0, 7);
  const [modScad, setModScad] = useState(null), [incasso, setIncasso] = useState(false);
  const stati = attive.map((a) => ({ a, ...statoControlli(d, a.id, T) }));
  const scad = tutteScadenze(d).filter((s) => ids.has(s.azienda_id)), vicine = scad.filter((s) => s.giorni <= 7);
  const obN = d.obiettivi.filter((o) => ids.has(o.azienda_id) && o.valore_obiettivo != null && o.stato !== "fatto").sort((a, b) => (a.scadenza || "9").localeCompare(b.scadenza || "9"));

  // incassi e spese degli ultimi 6 mesi
  const mesi = Array.from({ length: 6 }, (_, i) => meseMeno(mese, 5 - i));
  const tot = (t, m) => (d[t] || []).filter((x) => x.data?.slice(0, 7) === m && ids.has(x.azienda_id)).reduce((s, x) => s + Number(x.importo || 0), 0);
  const inc = mesi.map((m) => tot("incassi", m)), usc = mesi.map((m) => tot("spese", m));
  const daPagare = d.scadenze.filter((s) => ids.has(s.azienda_id) && !s.fatto && Number(s.importo) > 0 && s.data?.slice(0, 7) <= mese).reduce((s, x) => s + Number(x.importo), 0);

  // da fare oggi: spunte di tutte le aziende, prima quelle da fare
  const spunte = d.controlli.filter((c) => ids.has(c.azienda_id) && c.attivo !== false && c.tipo === "check").map((c) => ({ c, fatto: !!d.controlli_valori.find((x) => x.controllo_id === c.id && x.giorno === T)?.fatto }));
  const daFare = [...spunte.filter((x) => !x.fatto), ...spunte.filter((x) => x.fatto)].slice(0, 5), fatte = spunte.filter((x) => x.fatto).length;
  const spunta = async ({ c, fatto }) => {
    if (!ctx.puoScrivere(c.azienda_id)) return;
    const v = d.controlli_valori.find((x) => x.controllo_id === c.id && x.giorno === T);
    const { error } = v ? await supabase.from("gs_controlli_valori").update({ fatto: !fatto }).eq("id", v.id) : await supabase.from("gs_controlli_valori").insert({ controllo_id: c.id, giorno: T, fatto: true, inserito_da: ctx.email });
    if (error) return alert(error.message);
    ctx.ricarica();
  };
  const azioni = [ctx.puoScrivere(1) && ["Incasso", <path d="M12 4v13M6.5 11.5L12 17l5.500-5.500M5 20.500h14" />, () => setIncasso(true)], ["Spesa", <path d="M12 18V5M6.500 10.500L12 5l5.500 5.500M5 20.500h14" />, () => vai({ tipo: "cruscotto" })], ctx.admin && ["Scadenza", <><rect x="4" y="5" width="16" height="15" rx="2.500" /><path d="M8 3v4M16 3v4M4 10h16M12 13v4M10 15h4" /></>, () => setModScad({ azienda_id: attive[0]?.id, tipo: "altro", avviso_giorni: 30 })], ["Bigliettino", <><path d="M5 4h14v11l-5 5H5z" /><path d="M14 20v-5h5M8 9h8" /></>, () => vai({ tipo: "bigliettini" })]].filter(Boolean);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "grid", gridTemplateColumns: mobile ? "minmax(0,1fr)" : "minmax(0,1.5fr) minmax(0,1fr)", gap: 16, alignItems: "stretch" }}>
        <div style={{ display: "grid", gap: 12, alignContent: "start" }}>
          <div style={{ background: C.dark, color: "#fff", borderRadius: 28, padding: mobile ? 20 : 24, overflow: "hidden" }}>
            <div style={{ fontSize: 14, color: "rgba(255,255,255,.7)" }}>Incassato a {new Date(mese + "-15T12:00:00").toLocaleDateString("it-IT", { month: "long" })}</div>
            <div className="num" style={{ fontSize: mobile ? 38 : 48, fontWeight: 600, lineHeight: 1.1, marginTop: 6 }}>{euro(inc[5])}</div>
            <Curva mesi={mesi} inc={inc} usc={usc} alto={mobile ? 120 : 150} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 14 }}>
              {[["Spese segnate", euro(usc[5]), () => vai({ tipo: "cruscotto" })], ["Ancora da pagare", euro(daPagare), () => vai({ tipo: "scadenze" })]].map(([l, v, on]) => <button key={l} onClick={on} style={{ border: 0, textAlign: "left", background: "rgba(255,255,255,.07)", borderRadius: 18, padding: "12px 14px", color: "#fff" }}><span style={{ display: "block", fontSize: 12.5, color: "rgba(255,255,255,.7)" }}>{l}</span><b className="num" style={{ fontSize: 19, fontWeight: 600 }}>{v}</b></button>)}
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${azioni.length}, minmax(0,1fr))`, gap: 8 }}>
            {azioni.map(([l, ic, on]) => <button key={l} onClick={on} style={{ border: 0, borderRadius: 20, background: C.card, minHeight: 78, display: "grid", placeItems: "center", alignContent: "center", gap: 7, fontSize: 12.5, fontWeight: 600 }}><Svg>{ic}</Svg>{l}</button>)}
          </div>
        </div>
        <Card>
          <Testa t="Scadenze" l="Tutte" on={() => vai({ tipo: "scadenze" })} />
          {vicine.length > 0 && <div style={{ fontSize: 13, color: C.grey, marginBottom: 6 }}>{vicine.length} entro 7 giorni o già passate</div>}
          {scad.slice(0, mobile ? 4 : 6).map((s, i) => { const x = new Date(s.data + "T12:00:00"); return (
            <button key={s.id || s.chiave} onClick={() => vai({ tipo: "scadenze" })} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", border: 0, borderTop: i ? `1px solid ${C.bordo}` : 0, background: "none", padding: "9px 0", textAlign: "left", minHeight: 58 }}>
              <span style={{ width: 42, height: 42, borderRadius: 14, background: s.giorni < 0 ? "color-mix(in srgb, var(--red) 18%, transparent)" : C.soft, color: s.giorni < 0 ? C.red : C.text, display: "grid", placeItems: "center", alignContent: "center", flexShrink: 0, lineHeight: 1.05 }}><b style={{ fontSize: 15 }}>{x.getDate()}</b><span style={{ fontSize: 10.5 }}>{x.toLocaleDateString("it-IT", { month: "short" })}</span></span>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 14.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.titolo}</b><span style={{ fontSize: 12.5, color: s.giorni < 0 ? C.red : C.grey }}>{s.giorni < 0 ? `in ritardo di ${-s.giorni} ${s.giorni === -1 ? "giorno" : "giorni"}` : s.giorni === 0 ? "oggi" : s.giorni === 1 ? "domani" : `tra ${s.giorni} giorni`}</span></span>
              {s.importo != null && <b className="num" style={{ fontSize: 14.5, fontWeight: 600 }}>{euro(s.importo)}</b>}
            </button>); })}
          {!scad.length && <Vuoto>Nessuna scadenza.</Vuoto>}
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: mobile ? "minmax(0,1fr)" : "repeat(2, minmax(0,1fr))", gap: 16, alignItems: "start" }}>
        <Card>
          <Testa t="Da fare oggi" l={spunte.length ? `${fatte} di ${spunte.length}` : null} on={() => vai({ tipo: "oggi" })} />
          {!daFare.length && <Vuoto>Nessun controllo impostato.</Vuoto>}
          {daFare.map((x, i) => { const az = d.aziende.find((a) => a.id === x.c.azienda_id); return (
            <button key={x.c.id} aria-pressed={x.fatto} onClick={() => spunta(x)} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", border: 0, borderTop: i ? `1px solid ${C.bordo}` : 0, background: "none", textAlign: "left", padding: "9px 0", minHeight: 56 }}>
              <LogoAz a={az} size={30} />
              <span style={{ flex: 1, minWidth: 0, fontSize: 14.5, lineHeight: 1.3, color: x.fatto ? C.grey : C.text, textDecoration: x.fatto ? "line-through" : "none" }}>{x.c.nome}</span>
              <span style={{ width: 28, height: 28, borderRadius: "50%", flexShrink: 0, border: x.fatto ? 0 : `2px solid ${C.line}`, background: x.fatto ? "#1f9d63" : "transparent", color: "#fff", display: "grid", placeItems: "center" }}>{x.fatto && <Svg s={16}><path d="M5 12.500l4.500 4.500L19 7.500" /></Svg>}</span>
            </button>); })}
        </Card>
        <Card>
          <Testa t="Obiettivi" l="Tutti" on={() => vai({ tipo: "obiettivi" })} />
          {!obN.length && <Vuoto>Nessun obiettivo a numero.</Vuoto>}
          {obN.slice(0, 4).map((o) => { const p = pctObiettivo(o), az = d.aziende.find((a) => a.id === o.azienda_id); return (
            <div key={o.id} style={{ padding: "8px 0 10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}><LogoAz a={az} size={24} /><span style={{ flex: 1, minWidth: 0, fontSize: 14.5, lineHeight: 1.3 }}>{o.titolo}</span><b className="num" style={{ fontSize: 14, fontWeight: 600 }}>{Math.round(p)}%</b></div>
              <div style={{ height: 7, borderRadius: 7, background: C.soft, marginTop: 9, overflow: "hidden" }}><div style={{ width: p + "%", height: "100%", borderRadius: 7, background: C.green }} /></div>
              <div style={{ fontSize: 12.5, color: C.grey, marginTop: 6 }}>{num(o.valore_attuale || 0, o.unita)} di {num(o.valore_obiettivo, o.unita)}{o.scadenza ? ` · entro ${data(o.scadenza)}` : ""}</div>
            </div>); })}
        </Card>
      </div>

      <div>
        <h2 style={{ margin: "8px 2px 12px", fontSize: 16, fontWeight: 650 }}>Aziende</h2>
        <div style={{ display: "grid", gridTemplateColumns: mobile ? "repeat(2, minmax(0,1fr))" : "repeat(auto-fill, minmax(210px, 1fr))", gap: 12 }}>
          {stati.map(({ a, fatti: f, totale: t }) => { const p = d.persone.filter((x) => x.azienda_id === a.id), vuoti = p.filter((x) => !x.nome).length; return (
            <button key={a.id} onClick={() => vai({ tipo: "azienda", id: a.id, tab: "oggi" })} style={{ border: 0, textAlign: "left", background: C.card, borderRadius: 24, padding: 16, display: "flex", flexDirection: "column", minHeight: 138 }}>
              <span style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}><LogoAz a={a} size={40} />{t > 0 && <Anello pct={(f / t) * 100} size={34} spessore={3} colore={f === t ? C.green : C.text} fondo={C.soft} testo={`${f}/${t}`} />}</span>
              <b style={{ fontSize: 15, fontWeight: 650, marginTop: "auto", paddingTop: 14, lineHeight: 1.25 }}>{a.nome}</b>
              <span style={{ fontSize: 12.5, color: C.grey, marginTop: 3 }}>{vuoti ? `${vuoti} ruoli da coprire` : p.length ? "Ruoli tutti coperti" : "Nessun ruolo"}</span>
            </button>); })}
        </div>
      </div>
      {modScad && <SceltaAziendaScadenza ctx={ctx} aziende={attive} s={modScad} onClose={() => setModScad(null)} />}
      {incasso && <NuovoIncasso ctx={ctx} onClose={() => setIncasso(false)} />}
    </div>
  );
}

// Incassi (linea piena) e spese (tratteggio) degli ultimi 6 mesi
function Curva({ mesi, inc, usc, alto }) {
  const [i, setI] = useState(5), W = 600, H = alto, max = Math.max(...inc, ...usc, 1) * 1.12;
  const x = (k) => 14 + k * (W - 28) / 5, y = (v) => H - 6 - v / max * (H - 18);
  const riga = (l) => l.map((v, k) => k ? `C${(x(k - 1) + x(k)) / 2},${y(l[k - 1])} ${(x(k - 1) + x(k)) / 2},${y(v)} ${x(k)},${y(v)}` : `M${x(0)},${y(v)}`).join("");
  return <div style={{ marginTop: 14 }}>
    <div style={{ display: "flex", flexWrap: "wrap", gap: "2px 16px", fontSize: 12.5, color: "rgba(255,255,255,.7)" }}><span style={{ textTransform: "capitalize" }}>{corto(mesi[i])}</span><span><span style={{ color: "#3ecf8e" }}>●</span> incassi {euro(inc[i])}</span><span><span style={{ color: "#b9b6b2" }}>●</span> spese {euro(usc[i])}</span></div>
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height: H, display: "block", marginTop: 6 }} role="img" aria-label={mesi.map((m, k) => `${corto(m)}: incassi ${euro(inc[k])}, spese ${euro(usc[k])}`).join("; ")}>
      <defs><linearGradient id="gsv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3ecf8e" stopOpacity=".34" /><stop offset="1" stopColor="#3ecf8e" stopOpacity="0" /></linearGradient></defs>
      <path d={`${riga(inc)}L${x(5)},${H}L${x(0)},${H}Z`} fill="url(#gsv)" /><path d={riga(usc)} fill="none" stroke="#b9b6b2" strokeWidth="2" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" /><path d={riga(inc)} fill="none" stroke="#3ecf8e" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <line x1={x(i)} x2={x(i)} y1="0" y2={H} stroke="rgba(255,255,255,.22)" vectorEffect="non-scaling-stroke" />
    </svg>
    <div style={{ display: "flex", justifyContent: "space-between" }}>{mesi.map((m, k) => <button key={m} aria-pressed={i === k} onClick={() => setI(k)} style={{ border: 0, borderRadius: 999, minWidth: 44, minHeight: 36, fontSize: 12.5, fontWeight: 600, textTransform: "capitalize", background: i === k ? "#fff" : "none", color: i === k ? C.nero : "rgba(255,255,255,.7)" }}>{corto(m)}</button>)}</div>
  </div>;
}

function SceltaAziendaScadenza({ ctx, aziende, s, onClose }) {
  const [az, setAz] = useState(aziende.find((a) => a.id === s.azienda_id) || aziende[0]);
  return (
    <>
      <div style={{ position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)", zIndex: 90, ...vetro, background: C.card, borderRadius: 999, padding: 6, display: "flex", gap: 4, maxWidth: "94vw", overflowX: "auto" }}>
        {aziende.map((a) => <button key={a.id} onClick={() => setAz(a)} style={{ border: "none", borderRadius: 999, padding: "7px 12px", fontSize: 12.5, whiteSpace: "nowrap", background: az?.id === a.id ? C.text : "transparent", color: az?.id === a.id ? C.su : C.text }}>{a.nome}</button>)}
      </div>
      {az && <ModificaScadenza key={az.id} ctx={ctx} azienda={az} s={{ ...s, azienda_id: az.id }} onClose={onClose} />}
    </>
  );
}

// ─────────────────────────────────────────── PAGINE DEL GRUPPO
export function PaginaOggi({ ctx }) { return <OggiGruppo ctx={ctx} aziende={attiveDi(ctx)} />; }
export function PaginaOrg({ ctx }) { return <OrgPerAzienda ctx={ctx} aziende={attiveDi(ctx)} />; }

export function PaginaObiettivi({ ctx }) {
  const { d } = ctx;
  const attive = attiveDi(ctx);
  const [nuovo, setNuovo] = useState(!!ctx.vista?.nuovo);
  const [mod, setMod] = useState(null);
  React.useEffect(() => { if (ctx.vista?.nuovo) setNuovo(true); }, [ctx.vista?.nuovo]);
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <div style={{ fontSize: 13.5, color: C.grey }}>Tocca il numero sottolineato per aggiornarlo, il titolo per modificare l'obiettivo.</div>
        {ctx.admin && ctx.mobile && <Btn onClick={() => setNuovo(true)}>+ Nuovo obiettivo</Btn>}
      </div>
      {attive.filter((a) => d.obiettivi.some((o) => o.azienda_id === a.id && o.valore_obiettivo != null)).map((a) => (
        <div key={a.id} style={{ marginBottom: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, margin: "0 0 10px 2px" }}><Dot color={a.colore} size={9} /><b style={{ fontSize: 17, fontWeight: 600 }}>{a.nome}</b></div>
          <PercorsoObiettivi ctx={ctx} lista={d.obiettivi.filter((o) => o.azienda_id === a.id && o.valore_obiettivo != null)} scrive={ctx.puoScrivere(a.id)} onApri={setMod} />
        </div>
      ))}
      {nuovo && <ModificaObiettivo ctx={ctx} azienda={null} o={{ stato: "da fare", unita: "" }} onClose={() => { setNuovo(false); ctx.vai({ tipo: "obiettivi" }); }} />}
      {mod && <ModificaObiettivo ctx={ctx} azienda={d.aziende.find((a) => a.id === mod.azienda_id)} o={mod} onClose={() => setMod(null)} />}
    </>
  );
}

export function PaginaScadenze({ ctx }) {
  const { d } = ctx;
  const attive = attiveDi(ctx), ids = new Set(attive.map((a) => a.id));
  const lista = tutteScadenze(d).filter((s) => ids.has(s.azienda_id));
  const [nuova, setNuova] = useState(null);
  const [mod, setMod] = useState(null);
  const [incasso, setIncasso] = useState(false);
  const [fissa, setFissa] = useState(null);
  const scrivibili = attive.filter((a) => ctx.puoScrivere(a.id));
  const parquetti = d.aziende.find((a) => a.id === 1) || attive[0];
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: ctx.mobile ? "1fr" : "1fr 1.2fr", gap: 16, alignItems: "start" }}>
        <PianoCassa ctx={ctx} onIncasso={() => setIncasso(true)} />
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "2px 2px 12px" }}>
            <Label>Prossime scadenze</Label>
            {scrivibili.length > 0 && <div style={{ display: "flex", gap: 8 }}><Btn small variant="soft" onClick={() => setFissa({ azienda_id: scrivibili.find((a) => a.id === 1)?.id || scrivibili[0].id })}>+ Spesa fissa</Btn><Btn small onClick={() => setNuova({ azienda_id: parquetti?.id, tipo: "f24", avviso_giorni: 30 })}>+ Scadenza</Btn></div>}
          </div>
          <TimelineScadenze ctx={ctx} lista={lista} onApri={setMod} onPagata={(s) => segnaPagata(ctx, s)} />
          <div style={{ fontSize: 12, color: C.grey, margin: "10px 4px 0" }}>Rosso entro 7 giorni · giallo entro 30 · verde oltre. Tocca il pallino quando è pagata.</div>
        </div>
      </div>
      {fissa && <ModificaFissa ctx={ctx} aziende={scrivibili} x={fissa} onClose={() => setFissa(null)} />}
      {nuova && <SceltaAziendaScadenza ctx={ctx} aziende={scrivibili} s={nuova} onClose={() => setNuova(null)} />}
      {mod && <ModificaScadenza ctx={ctx} azienda={d.aziende.find((a) => a.id === mod.azienda_id)} s={mod} onClose={() => setMod(null)} />}
      {incasso && <NuovoIncasso ctx={ctx} onClose={() => setIncasso(false)} />}
    </>
  );
}
