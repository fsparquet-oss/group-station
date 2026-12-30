import React, { useState } from "react";
import { salva, elimina } from "./db";
import { C, Btn, Card, Field, Modal, Dot, Vuoto, Label, Anello, Segment, vetro, euro, num, data, giorniA, numero, oggi } from "./ui";
import { Portafoglio, PaginaDebiti, FinestraMovimento } from "./portafoglio";
import { AnalisiSoldi, BachecaSpunti, SpeseFisse } from "./soldi";
import { PianoBibbia } from "./bibbia";
import { Giornata, Ruota, CSS } from "./giornata";
import { Quaderno } from "./quaderno";
import { Ripeti } from "./ripeti";
import { testoRipeti } from "./vitadati";
import { Salute } from "./salute";

// La mia vita: abitudini di ogni giorno, buste di risparmio e obiettivi personali. Visibile solo a Fabio.
const AREE = ["Vita con Dio", "Famiglia", "Crescita", "Lavoro", "America", "Studio", "Corpo", "Vlog", "Viaggi", "Casa", "Auto", "Soldi", "Altro"];
const fmtV = (v, u) => v == null ? "—" : u === "€" ? euro(v) : `${Number(v).toLocaleString("it-IT", { maximumFractionDigits: 1, useGrouping: "always" })}${u ? " " + u : ""}`;
const pct = (o) => o.valore_obiettivo ? Math.min(100, (Number(o.valore_attuale || 0) / Number(o.valore_obiettivo)) * 100) : 0;

export function PaginaVita({ ctx, tab }) {
  const { d } = ctx;
  const abitudini = d.vita_abitudini.filter((a) => a.attivo !== false);
  const buste = d.vita_obiettivi.filter((o) => o.tipo === "soldi");
  const [modAb, setModAb] = useState(false);
  const [modOb, setModOb] = useState(null);
  const [versa, setVersa] = useState(null);

  return (
    <div className="vt">
      <style>{CSS}</style>

      {tab === "giornata" && <Giornata ctx={ctx} abitudini={abitudini} onAbitudini={() => setModAb(true)} />}
      {tab === "quaderno" && <Quaderno ctx={ctx} abitudini={abitudini} />}

      {tab === "soldi" && <Portafoglio ctx={ctx}
        bustePagina={<>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "2px 2px 12px" }}><div style={{ fontSize: 16, fontWeight: 650 }}>Buste di risparmio</div><Btn small onClick={() => setModOb({ tipo: "soldi", area: "Casa", unita: "€", valore_attuale: 0 })} style={{ minHeight: 40 }}>+ Busta</Btn></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))", gap: 14, marginBottom: 16 }}>{buste.map((o) => <SchedaObiettivo key={o.id} o={o} onApri={() => setModOb(o)} onVersa={() => setVersa(o)} />)}</div>
          <AnalisiSoldi ctx={ctx} buste={buste} /><div style={{ height: 16 }} /><BachecaSpunti /></>}
        fissePagina={<SpeseFisse ctx={ctx} />} />}

      {tab === "debiti" && <PaginaDebiti ctx={ctx} />}

      {tab === "salute" && <Salute ctx={ctx} />}

      {tab === "bibbia" && <PianoBibbia ctx={ctx} />}

      {tab === "obiettivi" && <>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "18px 2px 4px", gap: 8, flexWrap: "wrap" }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>Tutti i miei obiettivi</div>
          <div style={{ display: "flex", gap: 8 }}><Btn small variant="ghost" onClick={() => setModOb({ tipo: "vita", area: "Crescita", unita: "", valore_attuale: 0 })}>+ Obiettivo</Btn><Btn small variant="ghost" onClick={() => setModOb({ tipo: "soldi", area: "Casa", unita: "€", valore_attuale: 0 })}>+ Busta</Btn></div>
        </div>
        <div style={{ fontSize: 13, color: C.grey, margin: "0 2px 6px" }}>In ordine di scadenza. Ogni giorno il passo scomodo ti avvicina a uno di questi.</div>
        {gruppiAnno(d.vita_obiettivi).map(([titolo, lista]) => (
          <div key={titolo}>
            <Label style={{ margin: "20px 2px 10px" }}>{titolo}</Label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 270px), 1fr))", gap: 14 }}>
              {lista.map((o) => <SchedaObiettivo key={o.id} o={o} onApri={() => setModOb(o)} onVersa={() => setVersa(o)} />)}
            </div>
          </div>
        ))}
        <Ruota ctx={ctx} />
      </>}

      {modAb && <GestisciAbitudini ctx={ctx} onClose={() => setModAb(false)} />}
      {modOb && <ModificaObVita ctx={ctx} o={modOb} onClose={() => setModOb(null)} />}
      {versa && versa.unita === "€" && <FinestraMovimento ctx={ctx} m={{ tipo: "busta", busta_id: versa.id, data: oggi(), conto_id: d.vita_conti.find((c) => c.attivo !== false)?.id ?? null }} conti={d.vita_conti.filter((c) => c.attivo !== false)} onClose={() => setVersa(null)} />}
      {versa && versa.unita !== "€" && <Versa ctx={ctx} o={versa} onClose={() => setVersa(null)} />}
    </div>
  );
}

// Obiettivi divisi per anno di scadenza (quelli raggiunti in fondo)
function gruppiAnno(lista) {
  const fatto = (o) => o.valore_obiettivo && Number(o.valore_attuale || 0) >= Number(o.valore_obiettivo);
  const ord = [...lista].sort((a, b) => (a.scadenza || "9999").localeCompare(b.scadenza || "9999") || (a.ordine ?? 0) - (b.ordine ?? 0));
  const g = new Map();
  const anno = new Date().getFullYear();
  ord.forEach((o) => {
    const k = fatto(o) ? "Raggiunti 🎉" : !o.scadenza ? "Senza data" : Number(o.scadenza.slice(0, 4)) <= anno ? `Entro fine ${anno}` : `Nel ${o.scadenza.slice(0, 4)}`;
    if (!g.has(k)) g.set(k, []); g.get(k).push(o);
  });
  const chiavi = [...g.keys()].sort((a, b) => { const p = (k) => k.startsWith("Entro") ? 0 : k.startsWith("Nel") ? 1 : k === "Senza data" ? 2 : 3; return p(a) - p(b) || a.localeCompare(b); });
  return chiavi.map((k) => [k, g.get(k)]);
}

function SchedaObiettivo({ o, onApri, onVersa }) {
  const p = pct(o), fatto = p >= 100, giorni = o.scadenza ? giorniA(o.scadenza) : null;
  const scuro = !fatto, fg = scuro ? "#fff" : C.text, sub = scuro ? "rgba(255,255,255,.6)" : C.grey;
  const manca = o.valore_obiettivo ? Math.max(0, Number(o.valore_obiettivo) - Number(o.valore_attuale || 0)) : null;
  const mesi = giorni != null && giorni > 0 ? Math.max(1, giorni / 30.44) : null;
  return (
    <div style={{ background: scuro ? C.dark : C.card, color: fg, borderRadius: 22, padding: 18, display: "flex", flexDirection: "column", minHeight: 170 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
        <div onClick={onApri} style={{ cursor: "pointer" }}>
          <div style={{ fontSize: 11, color: sub, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>{o.area}</div>
          <div style={{ fontSize: 15.5, fontWeight: 500, lineHeight: 1.3 }}>{o.titolo}</div>
        </div>
        <Anello pct={p} size={44} spessore={3} colore={fg} fondo={scuro ? "rgba(255,255,255,.18)" : C.line} testo={o.valore_obiettivo ? `${Math.round(p)}%` : "?"} />
      </div>
      <div style={{ marginTop: "auto", paddingTop: 14 }}>
        <span style={{ fontSize: 26, fontWeight: 500, letterSpacing: -0.6 }}>{fmtV(o.valore_attuale || 0, o.unita)}</span>
        <span style={{ fontSize: 13, color: sub }}> / {o.valore_obiettivo ? fmtV(o.valore_obiettivo, o.unita) : <span onClick={onApri} style={{ textDecoration: "underline", cursor: "pointer" }}>imposta il traguardo</span>}</span>
        <div style={{ height: 4, background: scuro ? "rgba(255,255,255,.15)" : C.soft, borderRadius: 4, marginTop: 10, overflow: "hidden" }}><div style={{ width: p + "%", height: "100%", background: fg }} /></div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, gap: 8 }}>
          <div style={{ fontSize: 11.5, color: sub, lineHeight: 1.4 }}>
            {o.scadenza ? `entro ${data(o.scadenza)}` : ""}
            {o.unita === "€" && manca != null && mesi && !fatto ? <><br />{euro(Math.ceil(manca / mesi))} al mese per arrivarci</> : null}
          </div>
          {!fatto && <button onClick={onVersa} style={{ border: "none", borderRadius: 999, background: scuro ? "#fff" : C.text, color: scuro ? C.nero : C.su, fontSize: 12.5, fontWeight: 600, padding: "7px 13px", whiteSpace: "nowrap" }}>{o.unita === "€" ? "+ Versa" : "+ Aggiungi"}</button>}
        </div>
      </div>
    </div>
  );
}

function Versa({ ctx, o, onClose }) {
  const [v, setV] = useState("");
  const ok = async () => {
    const n = numero(v);
    if (!n || isNaN(n)) return alert("Scrivi un importo");
    await salva("gs_vita_obiettivi", { id: o.id, valore_attuale: Number(o.valore_attuale || 0) + n });
    await ctx.ricarica(); onClose();
  };
  return (
    <Modal title={`${o.unita === "€" ? "Versa nella busta" : "Aggiungi"} · ${o.titolo}`} onClose={onClose}>
      <div style={{ fontSize: 13.5, color: C.slate, marginBottom: 10 }}>Ora: <b>{fmtV(o.valore_attuale || 0, o.unita)}</b>{o.valore_obiettivo ? ` su ${fmtV(o.valore_obiettivo, o.unita)}` : ""}. Per togliere scrivi un numero col meno (es. -100).</div>
      <Field label={o.unita === "€" ? "Quanto metti da parte (€)" : `Quanti (${o.unita || ""})`} type="number" value={v} onChange={setV} />
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}><Btn variant="soft" onClick={onClose}>Annulla</Btn><Btn onClick={ok}>Salva</Btn></div>
    </Modal>
  );
}

function ModificaObVita({ ctx, o, onClose }) {
  const [f, setF] = useState(o);
  const s = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const n = (v) => v === "" || v == null ? null : numero(v);
  const ok = async () => {
    if (!f.titolo) return alert("Scrivi il nome");
    await salva("gs_vita_obiettivi", { id: f.id, area: f.area, tipo: f.tipo, titolo: f.titolo, valore_attuale: n(f.valore_attuale) || 0, valore_obiettivo: n(f.valore_obiettivo), unita: f.unita || null, scadenza: f.scadenza || null, note: f.note || null, ordine: f.ordine ?? ctx.d.vita_obiettivi.length + 1 });
    await ctx.ricarica(); onClose();
  };
  const del = async () => { if (!confirm("Eliminare?")) return; await elimina("gs_vita_obiettivi", f.id); await ctx.ricarica(); onClose(); };
  return (
    <Modal title={f.id ? f.titolo : f.tipo === "soldi" ? "Nuova busta di risparmio" : "Nuovo obiettivo di vita"} onClose={onClose}>
      <div style={{ display: "grid", gap: 12 }}>
        <Field label="Nome" value={f.titolo} onChange={s("titolo")} placeholder={f.tipo === "soldi" ? "Es. Viaggio in Giappone" : "Es. Leggere 24 libri"} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Area" value={f.area} onChange={s("area")} options={AREE.map((a) => ({ value: a, label: a }))} />
          <Field label="Entro il" type="date" value={f.scadenza} onChange={s("scadenza")} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
          <Field label="Dove sei ora" type="number" value={f.valore_attuale} onChange={s("valore_attuale")} />
          <Field label="Traguardo" type="number" value={f.valore_obiettivo} onChange={s("valore_obiettivo")} />
          <Field label="Unità" value={f.unita} onChange={s("unita")} placeholder="€, libri, episodi…" />
        </div>
        <Field label="Note" area={2} value={f.note} onChange={s("note")} />
        <div style={{ display: "flex", justifyContent: "space-between" }}>{f.id ? <Btn variant="link" onClick={del}>Elimina</Btn> : <span />}<div style={{ display: "flex", gap: 8 }}><Btn variant="soft" onClick={onClose}>Annulla</Btn><Btn onClick={ok}>Salva</Btn></div></div>
      </div>
    </Modal>
  );
}

function GestisciAbitudini({ ctx, onClose }) {
  const lista = ctx.d.vita_abitudini;
  const [nuova, setNuova] = useState({ area: "Vita con Dio", tipo: "check", nome: "", unita: "", obiettivo: "", ora: "", ripeti: { ogni: "giorno" } });
  const [apri, setApri] = useState(null); // { id, r }: abitudine di cui si cambiano i giorni
  const pulito = ({ scelti, ...r }) => r.passo > 1 && !r.dal ? { ...r, dal: oggi() } : r;
  const salvaGiorni = async () => { await salva("gs_vita_abitudini", { id: apri.id, ripeti: pulito(apri.r) }); setApri(null); await ctx.ricarica(); };
  const togli = async (a) => { if (!confirm(`Togliere "${a.nome}"? Si cancella anche tutto quello che hai segnato. Per fermarla e tenere la storia usa "Cambia" e metti "Fino al…".`)) return; await elimina("gs_vita_abitudini", a.id); await ctx.ricarica(); };
  const cambia = async (a, k, v) => { if ((a[k] || "") === v) return; await salva("gs_vita_abitudini", { id: a.id, [k]: v || null }); await ctx.ricarica(); };
  const campoMis = { width: "100%", minWidth: 0, border: "none", borderRadius: 10, background: C.card, color: C.text, padding: "9px 10px", fontSize: 16 };
  const aggiungi = async () => {
    if (!nuova.nome.trim()) return;
    await salva("gs_vita_abitudini", { area: nuova.area, tipo: nuova.tipo, nome: nuova.nome.trim(), ora: nuova.ora || null, ripeti: { ...pulito(nuova.ripeti), dal: oggi() }, minimo: nuova.minimo?.trim() || null, unita: nuova.tipo === "numero" ? nuova.unita || null : null, obiettivo: nuova.tipo === "numero" && nuova.obiettivo !== "" ? Number(nuova.obiettivo) : null, ordine: lista.length + 1 });
    setNuova((x) => ({ ...x, nome: "", minimo: "", unita: "", obiettivo: "", ora: "", ripeti: { ogni: "giorno" } })); await ctx.ricarica();
  };
  return (
    <Modal title="Le mie abitudini" onClose={onClose} wide>
      <div style={{ display: "grid", gap: 8 }}>
        {lista.map((a) => (
          <div key={a.id} style={{ background: C.soft, borderRadius: 16, padding: "10px 14px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ flex: 1, fontSize: 15, fontWeight: 600 }}>{a.nome}</span><Btn variant="link" small onClick={() => togli(a)}>Togli</Btn></div>
            <div style={{ display: "grid", gridTemplateColumns: "96px 1fr", gap: 8, marginTop: 6 }}>
              <input type="time" defaultValue={a.ora || ""} aria-label={`Ora di ${a.nome}`} onBlur={(e) => cambia(a, "ora", e.target.value)} style={campoMis} />
              <input defaultValue={a.minimo || ""} placeholder="Versione minima" aria-label={`Versione minima di ${a.nome}`} onBlur={(e) => cambia(a, "minimo", e.target.value.trim())} style={campoMis} />
            </div>
            {apri?.id === a.id ? <div style={{ background: C.card, borderRadius: 14, padding: 12, marginTop: 8 }}>
              <Ripeti v={apri.r} g={oggi()} on={(r) => setApri({ id: a.id, r })} senzaMai />
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}><Btn variant="soft" onClick={() => setApri(null)}>Annulla</Btn><Btn onClick={salvaGiorni}>Salva giorni</Btn></div>
            </div> : <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 6 }}><span style={{ fontSize: 13.5, color: C.slate }}>{testoRipeti(a.ripeti)}</span><Btn variant="link" small style={{ minHeight: 40 }} onClick={() => setApri({ id: a.id, r: { ogni: "giorno", ...a.ripeti } })}>Cambia</Btn></div>}
          </div>
        ))}
      </div>
      <Label style={{ margin: "18px 0 8px" }}>Aggiungi</Label>
      <div style={{ display: "grid", gridTemplateColumns: ctx.mobile ? "1fr" : "1fr 1fr", gap: 8, alignItems: "end" }}>
        <Field label="Area" value={nuova.area} onChange={(v) => setNuova((x) => ({ ...x, area: v }))} options={AREE.map((a) => ({ value: a, label: a }))} />
        <Field label="Tipo" value={nuova.tipo} onChange={(v) => setNuova((x) => ({ ...x, tipo: v }))} options={[{ value: "check", label: "Spunta" }, { value: "numero", label: "Numero" }]} />
        <Field label="Cosa" value={nuova.nome} onChange={(v) => setNuova((x) => ({ ...x, nome: v }))} placeholder="Es. Parlato di Dio con qualcuno" />
        <Field label="Versione minima" value={nuova.minimo} onChange={(v) => setNuova((x) => ({ ...x, minimo: v }))} placeholder="Es. 5 minuti" />
        <Field label="Ora (se serve)" type="time" value={nuova.ora} onChange={(v) => setNuova((x) => ({ ...x, ora: v }))} />
        {nuova.tipo === "numero" && <Field label="Unità" value={nuova.unita} onChange={(v) => setNuova((x) => ({ ...x, unita: v }))} placeholder="min, pagine…" />}
        {nuova.tipo === "numero" && <Field label="Obiettivo" type="number" value={nuova.obiettivo} onChange={(v) => setNuova((x) => ({ ...x, obiettivo: v }))} />}
      </div>
      <div style={{ marginTop: 12 }}><Ripeti v={nuova.ripeti} g={oggi()} on={(r) => setNuova((x) => ({ ...x, ripeti: r }))} senzaMai /></div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}><Btn variant="soft" onClick={onClose}>Chiudi</Btn><Btn onClick={aggiungi}>Aggiungi</Btn></div>
    </Modal>
  );
}
