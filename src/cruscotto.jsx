import React, { useMemo, useRef, useState } from "react";
import { salva, elimina } from "./db";
import { CAT_FISSI, NUOVA_CAT, chiediCategoria, opzioniCategoria, nomeFreq, ModificaFissa, SpeseFisse } from "./spesefisse";
import { C, Btn, Card, Field, Modal, Label, Segment, Vuoto, LogoAz, euro, oggi, lunedi, data as dataIt, euroC, numero } from "./ui";

// Cruscotto spese e punto di pareggio (21 dic. 2026)
// - Costi fissi: si mettono una volta sola per azienda (affitto, leasing, assicurazioni…) + il personale dall'organigramma
// - Spese del giorno: variabili (legate ai lavori) o extra (una tantum), segnate ogni giorno per ogni azienda
// - Punto di pareggio = (costi fissi + extra) / margine di contribuzione
//   margine reale = 1 − spese variabili / entrate degli ultimi 90 giorni; se mancano i dati si usa quello stimato dell'azienda

const CAT_VAR = ["Materiale", "Subappalto", "Carburante", "Trasferte e pedaggi", "Noleggi", "Pubblicità", "Consumabili e attrezzi", "Altro"];
const CAT_EXTRA = ["Riparazione", "Acquisto attrezzatura", "Consulenza", "Multa", "Altro"];
const ordCat = (base) => (x, y) => { const p = (c) => { const i = base.indexOf(c); return i < 0 ? 99 : i; }; return p(x) - p(y) || x.localeCompare(y); };
const SETT_MESE = 52 / 12; // settimane in un mese

const ds = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const piu = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return ds(d); };
const nomeMese = (m) => { const t = new Date(m + "-15T12:00:00").toLocaleDateString("it-IT", { month: "long", year: "numeric" }); return t[0].toUpperCase() + t.slice(1); };
const spostaMese = (m, n) => { const [y, mm] = m.split("-").map(Number); return ds(new Date(y, mm - 1 + n, 15)).slice(0, 7); };
const fineMese = (m) => { const [y, mm] = m.split("-").map(Number); return ds(new Date(y, mm, 0)); };
const breve = (s) => `${Number(s.slice(8))}/${Number(s.slice(5, 7))}`;
const pctTxt = (x) => (x == null ? "—" : Math.round(x * 100) + "%");

function giorniLavorativi(da, a, dalGiorno) {
  let n = 0;
  for (let s = da; s <= a; s = piu(s, 1)) { const g = new Date(s + "T12:00:00").getDay(); if (g && g !== 6 && (!dalGiorno || s >= dalGiorno)) n++; }
  return n;
}

// Tutti i numeri di un'azienda nel periodo [da, a]
export function contiAzienda(d, az, da, a, mese) {
  const fissi = (d.costi_fissi || []).filter((x) => x.azienda_id === az.id && x.attivo && x.nel_pareggio !== false && (!x.fine || x.fine >= da));
  const personale = (d.persone || []).filter((p) => p.azienda_id === az.id && (p.nome || "").trim() && Number(p.costo_mensile) > 0).reduce((t, p) => t + Number(p.costo_mensile), 0);
  const fissiMese = fissi.reduce((t, x) => t + Number(x.importo_mensile || 0), 0) + personale;
  const fissiPeriodo = mese ? fissiMese : fissiMese / SETT_MESE;
  const spese = (d.spese || []).filter((s) => s.azienda_id === az.id);
  const nel = spese.filter((s) => s.data >= da && s.data <= a);
  const variabili = nel.filter((s) => s.tipo === "variabile").reduce((t, s) => t + Number(s.importo), 0);
  const extra = nel.filter((s) => s.tipo === "extra").reduce((t, s) => t + Number(s.importo), 0);
  const entrate = (d.incassi || []).filter((x) => x.azienda_id === az.id && x.data >= da && x.data <= a).reduce((t, x) => t + Number(x.importo), 0);
  // margine reale sugli ultimi 90 giorni
  const da90 = piu(oggi(), -90);
  const ent90 = (d.incassi || []).filter((x) => x.azienda_id === az.id && x.data >= da90).reduce((t, x) => t + Number(x.importo), 0);
  const sv90 = spese.filter((s) => s.tipo === "variabile" && s.data >= da90);
  const var90 = sv90.reduce((t, s) => t + Number(s.importo), 0);
  // servono almeno 10 spese variabili, sennò il margine reale è casuale
  const reale = ent90 > 0 && sv90.length >= 10 ? Math.max(0.01, Math.min(0.99, 1 - var90 / ent90)) : null;
  const stimato = az.margine_pct != null && Number(az.margine_pct) > 0 ? Number(az.margine_pct) / 100 : null;
  const margine = reale ?? stimato;
  const pareggio = margine && fissiPeriodo + extra > 0 ? (fissiPeriodo + extra) / margine : null;
  const risultato = entrate - variabili - extra - fissiPeriodo;
  const aggiornataOggi = spese.some((s) => s.data === oggi());
  return { fissi, personale, fissiMese, fissiPeriodo, variabili, extra, entrate, margine, reale, stimato, pareggio, risultato, aggiornataOggi, haDati: fissiMese > 0 || nel.length > 0 || entrate > 0 };
}

export function PaginaCruscotto({ ctx }) {
  const { d, admin, puoScrivere, mobile } = ctx;
  const [modo, setModo] = useState("mese");
  const [mese, setMese] = useState(oggi().slice(0, 7));
  const [sett, setSett] = useState(lunedi());
  const [nuova, setNuova] = useState(null); // azienda_id preselezionata
  const [fissiDi, setFissiDi] = useState(null);
  const [fissa, setFissa] = useState(null); // spesa fissa aperta (nuova o da modificare)
  const [apri, setApri] = useState(null); // spesa variabile/extra da modificare
  const [sez, setSez] = useState("pareggio");

  const isMese = modo === "mese";
  const da = isMese ? mese + "-01" : sett;
  const a = isMese ? fineMese(mese) : piu(sett, 6);
  const titolo = isMese ? nomeMese(mese) : `${breve(da)} – ${breve(a)}`;
  const sposta = (n) => (isMese ? setMese(spostaMese(mese, n)) : setSett(piu(sett, 7 * n)));
  const inCorso = da <= oggi() && oggi() <= a;

  const aziende = d.aziende.filter((x) => (admin || ctx.d.accessi.some((y) => y.email.toLowerCase() === ctx.email && y.azienda_id === x.id)));
  const conti = useMemo(() => aziende.map((az) => ({ az, ...contiAzienda(d, az, da, a, isMese) })), [d, da, a, isMese, aziende.length]);
  const scrivibili = aziende.filter((x) => puoScrivere(x.id) && x.stato !== "in pausa");
  const attive = conti.filter((c) => c.az.stato !== "in pausa" || c.haDati);
  const gruppo = attive.reduce((t, c) => ({ entrate: t.entrate + c.entrate, variabili: t.variabili + c.variabili, extra: t.extra + c.extra, fissi: t.fissi + c.fissiPeriodo, pareggio: t.pareggio + (c.pareggio || 0), risultato: t.risultato + c.risultato }), { entrate: 0, variabili: 0, extra: 0, fissi: 0, pareggio: 0, risultato: 0 });
  const senzaMargine = attive.filter((c) => c.margine == null && c.fissiMese > 0);
  const manca = Math.max(0, gruppo.pareggio - gruppo.entrate);
  const ggRimasti = inCorso ? giorniLavorativi(da, a, oggi()) : 0;
  const pct = gruppo.pareggio ? Math.min(100, (gruppo.entrate / gruppo.pareggio) * 100) : 0;

  // settimane del mese (per le barrette)
  const settimane = [];
  if (isMese) for (let s = lunedi(new Date(da + "T12:00:00")); s <= a; s = piu(s, 7)) {
    const ent = (d.incassi || []).filter((x) => x.data >= s && x.data <= piu(s, 6) && attive.some((c) => c.az.id === x.azienda_id)).reduce((t, x) => t + Number(x.importo), 0);
    settimane.push({ s, ent });
  }
  const parSett = gruppo.pareggio && isMese ? gruppo.pareggio / SETT_MESE : 0;
  const maxBar = Math.max(parSett, ...settimane.map((x) => x.ent), 1);

  const speseLista = (d.spese || []).filter((s) => s.data >= da && s.data <= a && s.tipo !== "nessuna" && attive.some((c) => c.az.id === s.azienda_id)).sort((x, y) => y.data.localeCompare(x.data) || y.id - x.id);
  const sub = "rgba(255,255,255,.62)";
  const riquadro = { flex: mobile ? "1 1 calc(50% - 5px)" : 1, background: "rgba(255,255,255,.08)", borderRadius: 16, padding: "10px 12px", minWidth: 0 };
  const bt = { border: "none", background: "none", fontSize: 20, padding: "0 8px", cursor: "pointer", color: C.text };
  const segnaNessuna = async (az) => { await salva("gs_spese", { azienda_id: az.id, data: oggi(), importo: 0, tipo: "nessuna", descrizione: "Nessuna spesa oggi" }); ctx.ricarica(); };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <Segment items={[["pareggio", "Pareggio"], ["fisse", "Spese fisse"], ["spese", "Variabili"]]} value={sez} onChange={setSez} />
        {mobile ? null : <div style={{ flex: 1 }} />}
        {scrivibili.length > 0 && sez !== "fisse" && <Btn onClick={() => setNuova(scrivibili[0].id)}>+ Spesa</Btn>}
      </div>
      {sez !== "fisse" && <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <Segment items={[["mese", "Mese"], ["settimana", "Settimana"]]} value={modo} onChange={setModo} />
        <div style={{ display: "flex", alignItems: "center", background: C.card, borderRadius: 999, padding: "6px 4px" }}>
          <button style={bt} onClick={() => sposta(-1)} aria-label="Indietro">‹</button>
          <span style={{ fontSize: 14, fontWeight: 600, minWidth: 120, textAlign: "center" }}>{titolo}</span>
          <button style={bt} onClick={() => sposta(1)} aria-label="Avanti">›</button>
        </div>
      </div>}

      {sez === "fisse" && <SpeseFisse ctx={ctx} aziende={aziende} onApri={setFissa} />}

      {/* Il gruppo */}
      {sez === "pareggio" && <div style={{ background: C.dark, color: "#fff", borderRadius: 26, padding: 20 }}>
        <div style={{ fontSize: 13, color: sub }}>Il gruppo · punto di pareggio {isMese ? "del mese" : "della settimana"}</div>
        <div style={{ fontSize: mobile ? 34 : 42, fontWeight: 500, letterSpacing: -1, marginTop: 4 }}>{gruppo.pareggio ? euro(gruppo.pareggio) : "—"}</div>
        <div style={{ fontSize: 12.5, color: sub }}>{isMese ? `${euro(gruppo.pareggio / SETT_MESE)} a settimana` : `${euro(gruppo.pareggio * SETT_MESE)} al mese`} · entrate che servono per coprire tutti i costi</div>
        <div style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,.15)", margin: "14px 0 8px", overflow: "hidden" }}><div style={{ width: pct + "%", height: "100%", background: pct >= 100 ? "#7fd3a0" : "#fff", borderRadius: 3 }} /></div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: sub }}>
          <span>entrate {euro(gruppo.entrate)}</span>
          <span>{gruppo.pareggio ? (manca > 0 ? `mancano ${euro(manca)}` : `sopra di ${euro(gruppo.entrate - gruppo.pareggio)}`) : ""}</span>
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: mobile ? "wrap" : "nowrap" }}>
          <div style={riquadro}><div style={{ fontSize: 11, color: sub }}>costi fissi</div><div style={{ fontSize: 20, fontWeight: 500, marginTop: 2 }}>{euro(gruppo.fissi)}</div></div>
          <div style={riquadro}><div style={{ fontSize: 11, color: sub }}>spese variabili + extra</div><div style={{ fontSize: 20, fontWeight: 500, marginTop: 2 }}>{euro(gruppo.variabili + gruppo.extra)}</div></div>
          <div style={riquadro}><div style={{ fontSize: 11, color: sub }}>{inCorso ? "risultato (fissi del periodo interi)" : "risultato"}</div><div style={{ fontSize: 20, fontWeight: 500, marginTop: 2, color: gruppo.risultato < 0 ? "#f0a3a5" : "#9fe0b8" }}>{euro(gruppo.risultato)}</div></div>
          {inCorso && manca > 0 && <div style={riquadro}><div style={{ fontSize: 11, color: sub }}>da incassare al giorno</div><div style={{ fontSize: 20, fontWeight: 500, marginTop: 2 }}>{ggRimasti ? euro(manca / ggRimasti) : "—"}</div></div>}
        </div>
        {settimane.length > 0 && parSett > 0 && (
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 11, color: sub, marginBottom: 8 }}>Entrate per settimana · la linea è il pareggio settimanale ({euro(parSett)})</div>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-end", height: 90, position: "relative" }}>
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 18 + (parSett / maxBar) * 66, borderTop: "1px dashed rgba(255,255,255,.5)" }} />
              {settimane.map((w) => (
                <button key={w.s} onClick={() => { setSett(w.s); setModo("settimana"); }} style={{ flex: 1, border: "none", background: "none", padding: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, color: sub, fontSize: 10.5 }}>
                  <div style={{ width: "100%", maxWidth: 46, height: Math.max(2, (w.ent / maxBar) * 66), background: w.ent >= parSett ? "#9fe0b8" : "rgba(255,255,255,.75)", borderRadius: 6 }} />
                  {breve(w.s)}
                </button>
              ))}
            </div>
          </div>
        )}
        {senzaMargine.length > 0 && <div style={{ fontSize: 12, color: "#f0c58a", marginTop: 12 }}>Manca il margine per {senzaMargine.map((c) => c.az.nome).join(", ")}: il loro pareggio non è nel totale. Mettilo nella tabella qui sotto.</div>}
      </div>}

      {/* Aggiornate oggi */}
      {sez !== "fisse" && <Card style={{ padding: 16 }}>
        <Label>Spese di oggi · {attive.filter((c) => c.aggiornataOggi).length}/{attive.length} aziende aggiornate</Label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
          {attive.map((c) => (
            <div key={c.az.id} style={{ display: "flex", alignItems: "center", gap: 7, background: c.aggiornataOggi ? "rgba(47,125,79,.1)" : C.soft, borderRadius: 999, padding: "6px 8px 6px 10px", fontSize: 13 }}>
              <span style={{ width: 9, height: 9, borderRadius: "50%", background: c.aggiornataOggi ? C.green : C.red }} />
              <span style={{ fontWeight: 500 }}>{c.az.nome}</span>
              {!c.aggiornataOggi && puoScrivere(c.az.id) && <>
                <button onClick={() => setNuova(c.az.id)} style={{ border: "none", borderRadius: 999, background: C.text, color: "#fff", fontSize: 11.5, fontWeight: 600, padding: "4px 10px" }}>+ spesa</button>
                <button onClick={() => segnaNessuna(c.az)} style={{ border: "none", borderRadius: 999, background: "rgba(0,0,0,.06)", fontSize: 11.5, padding: "4px 10px" }}>nessuna</button>
              </>}
            </div>
          ))}
        </div>
      </Card>}

      {sez === "pareggio" && <TabellaConti ctx={ctx} conti={attive} isMese={isMese} da={da} a={a} titolo={titolo} onFissi={setFissiDi} />}
      {sez === "spese" && <TabellaSpese ctx={ctx} spese={speseLista} aziende={scrivibili} titolo={titolo} onApri={setApri} />}
      {apri && <NuovaSpesa ctx={ctx} x={apri} aziende={aziende.filter((x) => puoScrivere(x.id) && (x.stato !== "in pausa" || x.id === apri.azienda_id))} onClose={() => setApri(null)} />}

      {sez === "pareggio" && <div style={{ fontSize: 12, color: C.grey, lineHeight: 1.5, padding: "0 6px" }}>
        Come si calcola: punto di pareggio = (costi fissi + spese extra) ÷ margine. Il margine è quanto resta di ogni euro incassato dopo le spese variabili (materiale, subappalto, carburante…): si calcola da solo sugli ultimi 90 giorni quando ci sono entrate e almeno 10 spese variabili, altrimenti si usa quello stimato. Le entrate sono gli incassi (quelli di Squadra arrivano da soli). Il personale viene dall'organigramma: gli stipendi mettili nelle spese fisse per averli tra le scadenze, non tra le spese del giorno.
      </div>}

      {nuova != null && <NuovaSpesa ctx={ctx} aziende={scrivibili} iniziale={nuova} onClose={() => setNuova(null)} onFissa={(x) => { setNuova(null); setFissa(x); }} />}
      {fissiDi && <CostiFissi ctx={ctx} az={d.aziende.find((x) => x.id === fissiDi.id) || fissiDi} onClose={() => setFissiDi(null)} onApri={(x) => { setFissiDi(null); setFissa(x); }} />}
      {fissa && <ModificaFissa ctx={ctx} aziende={scrivibili} x={fissa} onClose={() => setFissa(null)} />}
    </div>
  );
}

const catSpese = (d, tipo, valore) => opzioniCategoria(tipo === "extra" ? CAT_EXTRA : CAT_VAR, (d.spese || []).filter((s) => s.tipo === tipo).map((s) => s.categoria), valore);

function NuovaSpesa({ ctx, aziende, iniziale, x: spesa, onClose, onFissa }) {
  const [f, setF] = useState({ azienda_id: String(aziende.some((a) => a.id === iniziale) ? iniziale : aziende[0]?.id || ""), data: oggi(), importo: "", tipo: "variabile", categoria: CAT_VAR[0], descrizione: "", da_pagare_il: "", ...(spesa ? { azienda_id: String(spesa.azienda_id), data: spesa.data, importo: Math.round(Number(spesa.importo) * 100) / 100, tipo: spesa.tipo, categoria: spesa.categoria || "Altro", descrizione: spesa.descrizione || "", da_pagare_il: spesa.da_pagare_il || "" } : {}) });
  const giaPagata = !!spesa && (ctx.d.scadenze || []).some((s) => s.spesa_id === spesa.id && s.fatto);
  const via = async () => { if (!confirm("Eliminare questa spesa? Sparisce anche la sua scadenza non pagata.")) return; await elimina("gs_spese", spesa.id); await ctx.ricarica(); onClose(); };
  const [salvate, setSalvate] = useState(0);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v, ...(k === "tipo" ? { categoria: (v === "extra" ? CAT_EXTRA : CAT_VAR)[0] } : {}) }));
  const ok = async (ancora) => {
    const n = numero(f.importo);
    if (!(n > 0)) return alert("Scrivi l'importo");
    if (!f.data) return alert("Scegli la data");
    if (!f.azienda_id) return alert("Scegli l'azienda");
    await salva("gs_spese", { id: spesa?.id, azienda_id: Number(f.azienda_id), data: f.data, importo: n, tipo: f.tipo, categoria: f.categoria, descrizione: f.descrizione || null, da_pagare_il: f.da_pagare_il || null });
    await ctx.ricarica();
    if (ancora) { setSalvate((x) => x + 1); setF((x) => ({ ...x, importo: "", descrizione: "", da_pagare_il: "" })); } else onClose();
  };
  return (
    <Modal title={spesa ? "Modifica spesa" : "Nuova spesa"} onClose={onClose}>
      <div style={{ fontSize: 13, color: C.grey, marginBottom: 12, lineHeight: 1.45 }}>Fissa se torna sempre (stipendi, affitto, rate), variabile se dipende dai lavori, extra se capita una volta sola.</div>
      <div style={{ display: "grid", gap: 12 }}>
        <Field label="Azienda" value={f.azienda_id} onChange={set("azienda_id")} options={aziende.map((a) => ({ value: String(a.id), label: a.nome }))} />
        <Segment items={[...(spesa ? [] : [["fissa", "Fissa"]]), ["variabile", "Variabile"], ["extra", "Extra"]]} value={f.tipo} onChange={(v) => (v === "fissa" ? onFissa({ azienda_id: Number(f.azienda_id), nome: f.descrizione, importo: f.importo || undefined }) : set("tipo")(v))} />
        <Field label="Nome" value={f.descrizione} onChange={set("descrizione")} placeholder="Es. Colla cantiere Rossi" />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Importo (€)" type="number" value={f.importo} onChange={set("importo")} />
          <Field label="Data" type="date" value={f.data} onChange={set("data")} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Categoria" value={f.categoria} onChange={(v) => set("categoria")(chiediCategoria(v, f.categoria))} options={[...catSpese(ctx.d, f.tipo, f.categoria).map((c) => ({ value: c, label: c })), { value: NUOVA_CAT, label: "+ Nuova categoria…" }]} />
          {giaPagata ? <div style={{ alignSelf: "end", padding: "12px 4px", fontSize: 14, color: C.green }}>✓ già pagata</div> : <Field label="Da pagare entro" type="date" value={f.da_pagare_il} onChange={set("da_pagare_il")} />}
        </div>
        <div style={{ fontSize: 12.5, color: C.grey, marginTop: -4 }}>Se metti "da pagare entro" va da sola tra le scadenze. Se l'hai già pagata lascia vuoto.</div>
        {salvate > 0 && <div style={{ fontSize: 12.5, color: C.green }}>{salvate} {salvate === 1 ? "spesa salvata" : "spese salvate"}</div>}
        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{spesa && <><Btn variant="link" onClick={via}>Elimina</Btn><div style={{ flex: 1 }} /></>}<Btn variant="soft" onClick={onClose}>{spesa ? "Annulla" : "Chiudi"}</Btn>{!spesa && <Btn variant="ghost" onClick={() => ok(true)}>Salva e aggiungi altra</Btn>}<Btn onClick={() => ok(false)}>Salva</Btn></div>
      </div>
    </Modal>
  );
}

function CostiFissi({ ctx, az, onClose, onApri }) {
  const { d } = ctx;
  const lista = (d.costi_fissi || []).filter((x) => x.azienda_id === az.id).sort((a, b) => (a.ordine || 0) - (b.ordine || 0) || a.id - b.id);
  const c = contiAzienda(d, az, oggi(), oggi(), true);
  const [margine, setMargine] = useState(az.margine_pct ?? "");
  const salvaMargine = async () => {
    const n = margine === "" ? null : numero(margine);
    if (n != null && (n <= 0 || n >= 100)) return alert("Il margine va da 1 a 99 (%)");
    await salva("gs_aziende", { id: az.id, margine_pct: n }); ctx.ricarica();
  };
  return (
    <Modal title={`${az.nome} · costi fissi e margine`} onClose={onClose} wide>
      <div style={{ fontSize: 13, color: C.grey, marginBottom: 12 }}>Quanto costa tenere aperta l'azienda ogni mese, anche senza lavorare.</div>
      {lista.length === 0 && <Vuoto>Nessun costo fisso ancora.</Vuoto>}
      {lista.map((x) => (
        <button key={x.id} onClick={() => onApri(x)} style={{ display: "flex", width: "100%", alignItems: "center", gap: 10, padding: "9px 0", border: "none", borderBottom: `1px solid ${C.line}`, background: "none", textAlign: "left", color: C.text, fontSize: 14, opacity: x.attivo ? 1 : 0.45 }}>
          <span style={{ flex: 1, minWidth: 0 }}>{x.nome} <span style={{ color: C.grey, fontSize: 12.5 }}>· {x.categoria}{x.nel_pareggio === false ? " · fuori dal pareggio" : ""}{x.attivo ? "" : " · sospesa"}</span></span>
          <span style={{ textAlign: "right" }}><b style={{ fontWeight: 600 }}>{euroC(x.importo)}</b> <span style={{ color: C.grey, fontSize: 12.5 }}>{nomeFreq(x.frequenza).toLowerCase()}</span></span>
        </button>
      ))}
      {c.personale > 0 && <div style={{ display: "flex", gap: 10, padding: "8px 0", borderBottom: `1px solid ${C.line}`, fontSize: 14 }}><span style={{ flex: 1 }}>Personale <span style={{ color: C.grey, fontSize: 12.5 }}>· dall'organigramma (solo ruoli con una persona)</span></span><span style={{ fontWeight: 600 }}>{euro(c.personale)}/mese</span></div>}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 700, padding: "10px 0 4px" }}><span>Nel pareggio</span><span>{euro(c.fissiMese)}/mese</span></div>

      <Btn style={{ marginTop: 10 }} onClick={() => onApri({ azienda_id: az.id })}>+ Spesa fissa</Btn>

      {ctx.admin && <div style={{ marginTop: 22, paddingTop: 16, borderTop: `1px solid ${C.line}` }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Margine</div>
        <div style={{ fontSize: 13, color: C.grey, margin: "4px 0 10px", lineHeight: 1.45 }}>
          Su 100 € incassati, quanti restano dopo materiale, subappalto e le altre spese variabili.
          {c.reale != null ? <> Dagli ultimi 90 giorni risulta <b style={{ color: C.text }}>{pctTxt(c.reale)}</b> e si usa questo; quello stimato serve quando mancano i dati.</> : " Finché negli ultimi 90 giorni non ci sono entrate e almeno 10 spese variabili, si usa questo."}
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
          <Field label="Margine stimato (%)" type="number" value={margine} onChange={setMargine} placeholder="Es. 40" style={{ maxWidth: 200 }} />
          <Btn onClick={salvaMargine}>Salva</Btn>
        </div>
      </div>}
    </Modal>
  );
}

// ——— Tabelle stile Excel (21 dic. 2026: Fabio le vuole "più come Excel, ma meglio") ———
const tab = { width: "100%", borderCollapse: "separate", borderSpacing: 0, fontSize: 13, fontVariantNumeric: "tabular-nums" };
const cella = { padding: "7px 12px", borderBottom: `1px solid ${C.line}`, borderRight: `1px solid ${C.line}`, whiteSpace: "nowrap", textAlign: "right" };
const cellaLab = { ...cella, textAlign: "left", position: "sticky", left: 0, background: "rgba(250,247,243,.97)", zIndex: 1, fontWeight: 500, minWidth: 190 };
const intest = { ...cella, background: C.text, color: "#fff", fontWeight: 600, fontSize: 12.5, borderBottom: "none", borderRight: "1px solid rgba(255,255,255,.12)" };
const inputXls = { width: "100%", border: "none", background: "transparent", font: "inherit", color: C.text, outline: "none", padding: 0, fontVariantNumeric: "tabular-nums" };

function scaricaCsv(nome, righe) {
  const testo = "\uFEFF" + righe.map((r) => r.map((v) => (typeof v === "number" ? String(Math.round(v * 100) / 100).replace(".", ",") : `"${String(v ?? "").replace(/"/g, '""')}"`)).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([testo], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = nome + ".csv"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function MargineCella({ ctx, c }) {
  const [v, setV] = useState(c.az.margine_pct ?? "");
  if (c.reale != null) return <span title="Calcolato sugli ultimi 90 giorni">{pctTxt(c.reale)} <span style={{ color: C.grey, fontSize: 11 }}>reale</span></span>;
  if (!ctx.admin) return c.stimato != null ? `${pctTxt(c.stimato)} stimato` : "—";
  const salvaM = async () => {
    const n = v === "" ? null : numero(v);
    if (n === (c.az.margine_pct == null ? null : Number(c.az.margine_pct))) return;
    if (n != null && (!(n > 0) || n >= 100)) { alert("Il margine va da 1 a 99 (%)"); return setV(c.az.margine_pct ?? ""); }
    await salva("gs_aziende", { id: c.az.id, margine_pct: n }); ctx.ricarica();
  };
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 3, background: v === "" ? "rgba(140,11,15,.08)" : "rgba(254,127,45,.12)", borderRadius: 6, padding: "1px 6px" }} title="Margine stimato: scrivilo e premi Invio">
      <input value={v} onChange={(e) => setV(e.target.value)} onBlur={salvaM} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} placeholder="es. 40" inputMode="decimal" style={{ ...inputXls, width: 42, textAlign: "right" }} />%
      <span style={{ color: C.grey, fontSize: 11 }}>stimato</span>
    </span>
  );
}

function TabellaConti({ ctx, conti, isMese, da, a, titolo, onFissi }) {
  const { d } = ctx;
  const fatt = isMese ? 1 : 1 / SETT_MESE;
  // spese variabili per categoria e costi fissi per categoria, azienda per azienda
  const nel = (d.spese || []).filter((s) => s.data >= da && s.data <= a);
  const catVar = [...new Set(nel.filter((s) => s.tipo === "variabile").map((s) => s.categoria || "Altro"))].sort(ordCat(CAT_VAR));
  const catFissi = [...new Set(conti.flatMap((c) => c.fissi).map((x) => x.categoria || "Altro"))].sort(ordCat(CAT_FISSI));
  const varCat = (c, cat) => nel.filter((s) => s.azienda_id === c.az.id && s.tipo === "variabile" && (s.categoria || "Altro") === cat).reduce((t, s) => t + Number(s.importo), 0);
  const fisCat = (c, cat) => c.fissi.filter((x) => (x.categoria || "Altro") === cat).reduce((t, x) => t + Number(x.importo_mensile || 0), 0) * fatt;
  const somma = (f) => conti.reduce((t, c) => t + (f(c) || 0), 0);
  const parG = somma((c) => c.pareggio), entG = somma((c) => c.entrate);

  const R = []; // { sez } | { label, f, tot, stile, clic, tipo }
  R.push({ sez: "Entrate" }, { label: "Incassi", f: (c) => c.entrate, forte: true });
  R.push({ sez: "Spese variabili" }, ...catVar.map((cat) => ({ label: cat, f: (c) => varCat(c, cat), rientro: true })), { label: "Totale variabili", f: (c) => c.variabili, forte: true });
  R.push({ label: "Spese extra (una tantum)", f: (c) => c.extra });
  R.push({ sez: `Costi fissi${isMese ? "" : " (quota della settimana)"}` }, ...catFissi.map((cat) => ({ label: cat, f: (c) => fisCat(c, cat), rientro: true, clic: true })), { label: "Personale (organigramma)", f: (c) => c.personale * fatt, rientro: true }, { label: "Totale costi fissi", f: (c) => c.fissiPeriodo, forte: true, clic: true });
  R.push({ sez: "Pareggio" }, { label: "Margine", tipo: "margine" });
  R.push({ label: `Pareggio ${isMese ? "mese" : "settimana"}`, f: (c) => c.pareggio, tot: parG, forte: true, evid: true });
  R.push({ label: `Pareggio ${isMese ? "settimana" : "mese"}`, f: (c) => (c.pareggio == null ? null : isMese ? c.pareggio / SETT_MESE : c.pareggio * SETT_MESE), tot: isMese ? parG / SETT_MESE : parG * SETT_MESE });
  R.push({ label: "Copertura del pareggio", tipo: "pct", f: (c) => (c.pareggio ? c.entrate / c.pareggio : null), tot: parG ? entG / parG : null });
  R.push({ label: "Risultato", f: (c) => c.risultato, forte: true, segno: true });

  const valCella = (r, c) => {
    if (r.tipo === "margine") return <MargineCella key={c.az.id + "-" + (c.az.margine_pct ?? "")} ctx={ctx} c={c} />;
    const v = r.f(c);
    if (r.tipo === "pct") return v == null ? "—" : <span style={{ color: v >= 1 ? C.green : C.text }}>{Math.round(v * 100)}%</span>;
    if (v == null) return <span style={{ color: C.grey }}>—</span>;
    if (!v && !r.forte) return <span style={{ color: C.line }}>–</span>;
    return <span style={{ color: r.segno ? (v < 0 ? C.red : C.green) : undefined }}>{euro(v)}</span>;
  };
  const valTot = (r) => {
    if (r.tipo === "margine") return parG ? <span title="Margine medio del gruppo">{pctTxt(somma((c) => (c.pareggio != null ? c.fissiPeriodo + c.extra : 0)) / parG)}</span> : "—";
    const v = r.tot !== undefined ? r.tot : somma(r.f);
    if (r.tipo === "pct") return v == null ? "—" : `${Math.round(v * 100)}%`;
    if (!v && !r.forte) return <span style={{ color: C.line }}>–</span>;
    return <span style={{ color: r.segno ? (v < 0 ? C.red : C.green) : undefined }}>{euro(v)}</span>;
  };
  const esporta = () => {
    const testa = ["Voce", ...conti.map((c) => c.az.nome), "Gruppo"];
    const righe = [[`Spese e pareggio · ${titolo}`], testa];
    R.forEach((r) => {
      if (r.sez) return righe.push([r.sez.toUpperCase()]);
      if (r.tipo === "margine") return righe.push([r.label, ...conti.map((c) => (c.margine == null ? "" : Math.round(c.margine * 100) + "%"))]);
      const tot = r.tot !== undefined ? r.tot : somma(r.f);
      righe.push([r.label, ...conti.map((c) => { const v = r.f(c); return v == null ? "" : r.tipo === "pct" ? Math.round(v * 100) + "%" : v; }), tot == null ? "" : r.tipo === "pct" ? Math.round(tot * 100) + "%" : tot]);
    });
    scaricaCsv(`Pareggio ${titolo}`, righe);
  };

  return (
    <Card style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 18px 12px" }}>
        <Label>Conto per azienda · {titolo}</Label>
        <div style={{ flex: 1 }} />
        <Btn small variant="soft" onClick={esporta}>Scarica per Excel</Btn>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={tab}>
          <thead>
            <tr>
              <th style={{ ...intest, textAlign: "left", position: "sticky", left: 0, zIndex: 2 }}>Voce</th>
              {conti.map((c) => (
                <th key={c.az.id} style={intest}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><LogoAz a={c.az} size={18} />{c.az.nome}
                    {c.aggiornataOggi ? <span title="Spese di oggi segnate" style={{ width: 7, height: 7, borderRadius: "50%", background: "#7fd3a0" }} /> : <span title="Spese di oggi non ancora segnate" style={{ width: 7, height: 7, borderRadius: "50%", background: "#e0676b" }} />}
                  </span>
                </th>
              ))}
              <th style={{ ...intest, background: C.red, borderRight: "none" }}>Gruppo</th>
            </tr>
          </thead>
          <tbody>
            {R.map((r, i) => r.sez ? (
              <tr key={i}><td colSpan={conti.length + 2} style={{ ...cella, textAlign: "left", position: "static", background: "rgba(0,0,0,.045)", fontSize: 10.5, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", color: C.slate, padding: "6px 12px" }}>{r.sez}</td></tr>
            ) : (
              <tr key={i} style={{ background: r.evid ? "rgba(254,127,45,.07)" : undefined }}>
                <td style={{ ...cellaLab, ...(ctx.mobile ? { minWidth: 120, maxWidth: 140, whiteSpace: "normal", lineHeight: 1.25 } : {}), paddingLeft: r.rientro ? (ctx.mobile ? 18 : 26) : 12, fontWeight: r.forte ? 700 : r.rientro ? 400 : 500, color: r.rientro ? C.slate : C.text, background: r.evid ? "rgba(253,240,230,.98)" : cellaLab.background }}>{r.label}</td>
                {conti.map((c) => (
                  <td key={c.az.id} onClick={r.clic && ctx.puoScrivere(c.az.id) ? () => onFissi(c.az) : undefined} title={r.clic ? "Apri i costi fissi" : undefined} style={{ ...cella, fontWeight: r.forte ? 700 : 400, cursor: r.clic && ctx.puoScrivere(c.az.id) ? "pointer" : "default" }}>{valCella(r, c)}</td>
                ))}
                <td style={{ ...cella, borderRight: "none", background: "rgba(140,11,15,.05)", fontWeight: r.forte ? 700 : 500 }}>{valTot(r)}</td>
              </tr>
            ))}
            <tr>
              <td style={{ ...cellaLab, borderBottom: "none", color: C.grey, fontWeight: 400, fontSize: 12 }}>Costi fissi</td>
              {conti.map((c) => <td key={c.az.id} style={{ ...cella, borderBottom: "none" }}>{ctx.puoScrivere(c.az.id) && <button onClick={() => onFissi(c.az)} style={{ border: "none", background: "none", color: C.red, fontSize: 12, fontWeight: 600, padding: 0 }}>+ modifica</button>}</td>)}
              <td style={{ ...cella, borderBottom: "none", borderRight: "none", background: "rgba(140,11,15,.05)" }} />
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function TabellaSpese({ ctx, spese, aziende, titolo, onApri }) {
  const { d } = ctx;
  const [filtro, setFiltro] = useState("");
  const [f, setF] = useState({ data: oggi(), azienda_id: String(aziende[0]?.id || ""), tipo: "variabile", categoria: CAT_VAR[0], descrizione: "", importo: "", da_pagare_il: "" });
  const [tutte, setTutte] = useState(false);
  const refImporto = useRef(null);
  const set = (k) => (e) => { const v = e.target.value; setF((x) => ({ ...x, [k]: v, ...(k === "tipo" ? { categoria: (v === "extra" ? CAT_EXTRA : CAT_VAR)[0] } : {}) })); };
  const aggiungi = async () => {
    const n = numero(f.importo);
    if (!(n > 0)) { refImporto.current?.focus(); return; }
    if (!f.azienda_id) return alert("Scegli l'azienda");
    await salva("gs_spese", { azienda_id: Number(f.azienda_id), data: f.data, importo: n, tipo: f.tipo, categoria: f.categoria, descrizione: f.descrizione || null, da_pagare_il: f.da_pagare_il || null });
    setF((x) => ({ ...x, importo: "", descrizione: "", da_pagare_il: "" }));
    await ctx.ricarica();
    refImporto.current?.focus();
  };
  const cambia = async (s, campo, valore) => {
    let v = valore;
    if (campo === "importo") { v = numero(valore); if (!(v > 0) || v === Number(s.importo)) return; }
    else if (String(v || "") === String(s[campo] || "") || (!v && campo !== "descrizione" && campo !== "da_pagare_il")) return;
    await salva("gs_spese", { id: s.id, [campo]: campo === "importo" ? v : v || null }); ctx.ricarica();
  };
  const lista = spese.filter((s) => !filtro || String(s.azienda_id) === filtro);
  const vis = tutte ? lista : lista.slice(0, 30);
  const totale = lista.reduce((t, s) => t + Number(s.importo), 0);
  const pagata = (s) => (d.scadenze || []).some((x) => x.spesa_id === s.id && x.fatto);
  const invio = (e) => e.key === "Enter" && aggiungi();
  const selXls = { ...inputXls, cursor: "pointer", minWidth: 86 };
  const nuova = { ...cella, textAlign: "left", background: "rgba(254,127,45,.09)", padding: "6px 10px" };
  const esporta = () => scaricaCsv(`Spese ${titolo}`, [["Data", "Azienda", "Tipo", "Categoria", "Nome", "Da pagare entro", "Importo"], ...lista.map((s) => [dataIt(s.data), d.aziende.find((x) => x.id === s.azienda_id)?.nome || "", s.tipo === "extra" ? "Extra" : "Variabile", s.categoria || "", s.descrizione || "", s.da_pagare_il ? dataIt(s.da_pagare_il) : "", Number(s.importo)])]);

  return (
    <Card style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "16px 18px 12px", flexWrap: "wrap" }}>
        <Label>Spese · {titolo}</Label>
        <div style={{ flex: 1 }} />
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} style={{ border: "none", borderRadius: 999, background: C.soft, padding: "6px 12px", fontSize: 12.5 }}>
          <option value="">Tutte le aziende</option>
          {[...new Map(spese.map((s) => [s.azienda_id, d.aziende.find((x) => x.id === s.azienda_id)])).values()].filter(Boolean).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>
        <Btn small variant="soft" onClick={esporta}>Scarica per Excel</Btn>
      </div>
      {ctx.mobile ? (
        <div style={{ padding: "0 18px 16px" }}>
          {vis.length === 0 && <Vuoto>Nessuna spesa in questo periodo. Aggiungila con "+ Spesa".</Vuoto>}
          {vis.map((s) => {
            const az = d.aziende.find((x) => x.id === s.azienda_id), puo = ctx.puoScrivere(s.azienda_id);
            return (
              <button key={s.id} disabled={!puo} onClick={() => onApri(s)} style={{ display: "flex", width: "100%", alignItems: "center", gap: 12, padding: "12px 0", border: "none", borderBottom: `1px solid ${C.line}`, background: "none", textAlign: "left", color: C.text }}>
                <LogoAz a={az} size={24} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 15, fontWeight: 550, lineHeight: 1.3 }}>{s.descrizione || s.categoria || "Spesa"}</span>
                  <span style={{ display: "block", fontSize: 12.5, color: C.grey, marginTop: 2 }}>{breve(s.data)} · {s.categoria || "Altro"}{s.tipo === "extra" ? " · extra" : ""}{pagata(s) ? " · pagata" : s.da_pagare_il ? ` · da pagare entro ${breve(s.da_pagare_il)}` : ""}</span>
                </span>
                <span style={{ fontSize: 15, fontWeight: 650, whiteSpace: "nowrap" }}>{euroC(s.importo)}</span>
                {puo && <span style={{ color: C.grey, fontSize: 18 }}>›</span>}
              </button>
            );
          })}
          {lista.length > 0 && <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 700, paddingTop: 12 }}><span>Totale · {lista.length} {lista.length === 1 ? "spesa" : "spese"}</span><span>{euroC(totale)}</span></div>}
          {lista.length > 30 && <Btn small variant="soft" style={{ marginTop: 10 }} onClick={() => setTutte(!tutte)}>{tutte ? "Mostra meno" : "Mostra tutte"}</Btn>}
          {lista.length > 0 && <div style={{ fontSize: 12, color: C.grey, marginTop: 10 }}>Tocca una spesa per modificarla o eliminarla.</div>}
        </div>
      ) : <div style={{ overflowX: "auto" }}>
        <table style={tab}>
          <thead>
            <tr>{["Data", "Azienda", "Tipo", "Categoria", "Nome", "Da pagare entro", "Importo", ""].map((h, i) => <th key={i} style={{ ...intest, textAlign: i === 6 ? "right" : "left", borderRight: i === 7 ? "none" : intest.borderRight }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {aziende.length > 0 && (
              <tr>
                <td style={nuova}><input type="date" value={f.data} onChange={set("data")} style={{ ...inputXls, width: 120 }} /></td>
                <td style={nuova}><select value={f.azienda_id} onChange={set("azienda_id")} style={selXls}>{aziende.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></td>
                <td style={nuova}><select value={f.tipo} onChange={set("tipo")} style={selXls}><option value="variabile">Variabile</option><option value="extra">Extra</option></select></td>
                <td style={nuova}><select value={f.categoria} onChange={(e) => set("categoria")({ target: { value: chiediCategoria(e.target.value, f.categoria) } })} style={selXls}>{catSpese(d, f.tipo, f.categoria).map((c) => <option key={c}>{c}</option>)}<option value={NUOVA_CAT}>+ Nuova…</option></select></td>
                <td style={nuova}><input value={f.descrizione} onChange={set("descrizione")} onKeyDown={invio} placeholder="nome…" style={{ ...inputXls, minWidth: 140 }} /></td>
                <td style={nuova}><input type="date" value={f.da_pagare_il} onChange={set("da_pagare_il")} style={{ ...inputXls, width: 120 }} /></td>
                <td style={{ ...nuova, textAlign: "right" }}><input ref={refImporto} value={f.importo} onChange={set("importo")} onKeyDown={invio} placeholder="€ 0" inputMode="decimal" style={{ ...inputXls, width: 90, textAlign: "right", fontWeight: 600 }} /></td>
                <td style={{ ...nuova, borderRight: "none" }}><button onClick={aggiungi} title="Aggiungi (Invio)" style={{ border: "none", borderRadius: 999, background: C.text, color: "#fff", fontSize: 12, fontWeight: 600, padding: "4px 10px" }}>↵</button></td>
              </tr>
            )}
            {vis.length === 0 && <tr><td colSpan={8} style={{ ...cella, textAlign: "center", color: C.grey, borderRight: "none", padding: 18 }}>Nessuna spesa in questo periodo. Scrivi l'importo nella riga arancione e premi Invio.</td></tr>}
            {vis.map((s) => {
              const az = d.aziende.find((x) => x.id === s.azienda_id), puo = ctx.puoScrivere(s.azienda_id);
              return (
                <tr key={s.id}>
                  <td style={{ ...cella, textAlign: "left", color: C.slate }}>{puo ? <input type="date" key={s.id + s.data} defaultValue={s.data} onBlur={(e) => cambia(s, "data", e.target.value)} style={{ ...inputXls, width: 120, color: C.slate }} /> : breve(s.data)}</td>
                  <td style={{ ...cella, textAlign: "left" }}><span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><LogoAz a={az} size={16} />{az?.nome}</span></td>
                  <td style={{ ...cella, textAlign: "left", color: s.tipo === "extra" ? C.amber : C.slate }}>{puo ? <select value={s.tipo} onChange={(e) => cambia(s, "tipo", e.target.value)} style={selXls}><option value="variabile">Variabile</option><option value="extra">Extra</option></select> : s.tipo === "extra" ? "Extra" : "Variabile"}</td>
                  <td style={{ ...cella, textAlign: "left" }}>{puo ? <select value={s.categoria || ""} onChange={(e) => cambia(s, "categoria", chiediCategoria(e.target.value, s.categoria))} style={selXls}>{catSpese(d, s.tipo, s.categoria).map((c) => <option key={c}>{c}</option>)}<option value={NUOVA_CAT}>+ Nuova…</option></select> : s.categoria || "—"}</td>
                  <td style={{ ...cella, textAlign: "left", minWidth: 140 }}>{puo ? <input key={s.id + (s.descrizione || "")} defaultValue={s.descrizione || ""} onBlur={(e) => cambia(s, "descrizione", e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} style={{ ...inputXls, color: C.slate }} /> : s.descrizione}</td>
                  <td style={{ ...cella, textAlign: "left" }}>{pagata(s) ? <span style={{ color: C.green }}>✓ pagata</span> : puo ? <input type="date" key={s.id + (s.da_pagare_il || "")} defaultValue={s.da_pagare_il || ""} onBlur={(e) => cambia(s, "da_pagare_il", e.target.value)} style={{ ...inputXls, width: 120, color: s.da_pagare_il ? C.text : C.grey }} /> : s.da_pagare_il ? breve(s.da_pagare_il) : "—"}</td>
                  <td style={{ ...cella, fontWeight: 600 }}>{puo ? <input key={s.id + "-" + s.importo} defaultValue={String(Math.round(Number(s.importo) * 100) / 100).replace(".", ",")} onBlur={(e) => cambia(s, "importo", e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} inputMode="decimal" style={{ ...inputXls, width: 90, textAlign: "right", fontWeight: 600 }} /> : euroC(s.importo)}</td>
                  <td style={{ ...cella, borderRight: "none", textAlign: "center", padding: "7px 6px" }}>{puo && <button title="Modifica" aria-label="Modifica" onClick={() => onApri(s)} style={{ border: "none", borderRadius: 999, background: "rgba(0,0,0,.06)", fontSize: 13, padding: "3px 7px" }}>✎</button>}{puo && <button title="Elimina" onClick={async () => { if (!confirm("Eliminare questa spesa?")) return; await elimina("gs_spese", s.id); ctx.ricarica(); }} style={{ border: "none", background: "none", color: C.grey }}>✕</button>}</td>
                </tr>
              );
            })}
            {lista.length > 0 && (
              <tr>
                <td colSpan={6} style={{ ...cella, textAlign: "left", fontWeight: 700, borderBottom: "none" }}>Totale · {lista.length} {lista.length === 1 ? "spesa" : "spese"}{lista.length > 30 && <button onClick={() => setTutte(!tutte)} style={{ border: "none", background: "none", color: C.red, fontSize: 12, fontWeight: 600, marginLeft: 10 }}>{tutte ? "mostra meno" : "mostra tutte"}</button>}</td>
                <td style={{ ...cella, fontWeight: 700, borderBottom: "none" }}>{euroC(totale)}</td>
                <td style={{ ...cella, borderRight: "none", borderBottom: "none" }} />
              </tr>
            )}
          </tbody>
        </table>
      </div>}
    </Card>
  );
}
