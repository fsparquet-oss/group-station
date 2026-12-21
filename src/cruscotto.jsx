import React, { useMemo, useState } from "react";
import { salva, elimina } from "./db";
import { C, Btn, Card, Field, Modal, Label, Segment, Vuoto, LogoAz, euro, oggi, lunedi, data as dataIt } from "./ui";

// Cruscotto spese e punto di pareggio (21 dic. 2026)
// - Costi fissi: si mettono una volta sola per azienda (affitto, leasing, assicurazioni…) + il personale dall'organigramma
// - Spese del giorno: variabili (legate ai lavori) o extra (una tantum), segnate ogni giorno per ogni azienda
// - Punto di pareggio = (costi fissi + extra) / margine di contribuzione
//   margine reale = 1 − spese variabili / entrate degli ultimi 90 giorni; se mancano i dati si usa quello stimato dell'azienda

const CAT_VAR = ["Materiale", "Subappalto", "Carburante", "Trasferte e pedaggi", "Noleggi", "Pubblicità", "Consumabili e attrezzi", "Altro"];
const CAT_EXTRA = ["Riparazione", "Acquisto attrezzatura", "Consulenza", "Multa", "Altro"];
const CAT_FISSI = ["Affitto", "Leasing e rate furgoni", "Assicurazioni", "Software e abbonamenti", "Commercialista e consulenti", "Utenze", "Telefono", "Altro"];
const SETT_MESE = 52 / 12; // settimane in un mese

const ds = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const piu = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return ds(d); };
const nomeMese = (m) => { const t = new Date(m + "-15T12:00:00").toLocaleDateString("it-IT", { month: "long", year: "numeric" }); return t[0].toUpperCase() + t.slice(1); };
const spostaMese = (m, n) => { const [y, mm] = m.split("-").map(Number); return ds(new Date(y, mm - 1 + n, 15)).slice(0, 7); };
const fineMese = (m) => { const [y, mm] = m.split("-").map(Number); return ds(new Date(y, mm, 0)); };
const breve = (s) => `${Number(s.slice(8))}/${Number(s.slice(5, 7))}`;
const numero = (v) => Number(String(v ?? "").replace(/\./g, "").replace(",", "."));
const pctTxt = (x) => (x == null ? "—" : Math.round(x * 100) + "%");

function giorniLavorativi(da, a, dalGiorno) {
  let n = 0;
  for (let s = da; s <= a; s = piu(s, 1)) { const g = new Date(s + "T12:00:00").getDay(); if (g && g !== 6 && (!dalGiorno || s >= dalGiorno)) n++; }
  return n;
}

// Tutti i numeri di un'azienda nel periodo [da, a]
export function contiAzienda(d, az, da, a, mese) {
  const fissi = (d.costi_fissi || []).filter((x) => x.azienda_id === az.id && x.attivo);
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
  const pareggio = margine ? (fissiPeriodo + extra) / margine : null;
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
  const [tutte, setTutte] = useState(false);

  const isMese = modo === "mese";
  const da = isMese ? mese + "-01" : sett;
  const a = isMese ? fineMese(mese) : piu(sett, 6);
  const titolo = isMese ? nomeMese(mese) : `${breve(da)} – ${breve(a)}`;
  const sposta = (n) => (isMese ? setMese(spostaMese(mese, n)) : setSett(piu(sett, 7 * n)));
  const inCorso = da <= oggi() && oggi() <= a;

  const aziende = d.aziende.filter((x) => (admin || ctx.d.accessi.some((y) => y.email.toLowerCase() === ctx.email && y.azienda_id === x.id)));
  const conti = useMemo(() => aziende.map((az) => ({ az, ...contiAzienda(d, az, da, a, isMese) })), [d, da, a, isMese, aziende.length]);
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
  const riquadro = { flex: 1, background: "rgba(255,255,255,.08)", borderRadius: 16, padding: "10px 12px", minWidth: 0 };
  const bt = { border: "none", background: "none", fontSize: 20, padding: "0 8px", cursor: "pointer", color: C.text };
  const segnaNessuna = async (az) => { await salva("gs_spese", { azienda_id: az.id, data: oggi(), importo: 0, tipo: "nessuna", descrizione: "Nessuna spesa oggi" }); ctx.ricarica(); };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <Segment items={[["mese", "Mese"], ["settimana", "Settimana"]]} value={modo} onChange={setModo} />
        <div style={{ display: "flex", alignItems: "center", background: C.card, borderRadius: 999, padding: "6px 4px" }}>
          <button style={bt} onClick={() => sposta(-1)} aria-label="Indietro">‹</button>
          <span style={{ fontSize: 14, fontWeight: 600, minWidth: 120, textAlign: "center" }}>{titolo}</span>
          <button style={bt} onClick={() => sposta(1)} aria-label="Avanti">›</button>
        </div>
        <div style={{ flex: 1 }} />
        <Btn onClick={() => setNuova(aziende[0]?.id ?? true)}>+ Spesa</Btn>
      </div>

      {/* Il gruppo */}
      <div style={{ background: C.dark, color: "#fff", borderRadius: 26, padding: 20 }}>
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
        {senzaMargine.length > 0 && <div style={{ fontSize: 12, color: "#f0c58a", marginTop: 12 }}>Manca il margine per {senzaMargine.map((c) => c.az.nome).join(", ")}: il loro pareggio non è nel totale. Mettilo in "Costi fissi e margine".</div>}
      </div>

      {/* Aggiornate oggi */}
      <Card style={{ padding: 16 }}>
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
      </Card>

      {/* Le aziende */}
      <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(auto-fill, minmax(330px, 1fr))", gap: 14 }}>
        {attive.map((c) => {
          const cop = c.pareggio ? Math.min(100, (c.entrate / c.pareggio) * 100) : 0;
          const riga = (l, v, col) => <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "3px 0" }}><span style={{ color: C.slate }}>{l}</span><span style={{ fontWeight: 600, color: col }}>{v}</span></div>;
          return (
            <Card key={c.az.id}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <LogoAz a={c.az} size={26} />
                <span style={{ fontSize: 16, fontWeight: 650, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.az.nome}</span>
                {puoScrivere(c.az.id) && <Btn small variant="soft" onClick={() => setFissiDi(c.az)}>Costi fissi e margine</Btn>}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 14 }}>
                <div>
                  <div style={{ fontSize: 11.5, color: C.grey }}>pareggio {isMese ? "mese" : "settimana"}</div>
                  <div style={{ fontSize: 28, fontWeight: 300, letterSpacing: -0.8 }}>{c.pareggio != null ? euro(c.pareggio) : "—"}</div>
                  <div style={{ fontSize: 11.5, color: C.grey }}>{c.pareggio != null ? (isMese ? `${euro(c.pareggio / SETT_MESE)} a settimana` : `${euro(c.pareggio * SETT_MESE)} al mese`) : c.fissiMese ? "metti il margine" : "metti i costi fissi"}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11.5, color: C.grey }}>risultato</div>
                  <div style={{ fontSize: 20, fontWeight: 500, color: c.risultato < 0 ? C.red : C.green }}>{euro(c.risultato)}</div>
                </div>
              </div>
              <div style={{ height: 5, borderRadius: 3, background: "rgba(0,0,0,.08)", margin: "12px 0 10px", overflow: "hidden" }}><div style={{ width: cop + "%", height: "100%", background: cop >= 100 ? C.green : C.text }} /></div>
              {riga("Entrate", euro(c.entrate))}
              {riga("Spese variabili", euro(c.variabili))}
              {c.extra > 0 && riga("Spese extra", euro(c.extra))}
              {riga(`Costi fissi${c.personale ? " (con personale)" : ""}`, euro(c.fissiPeriodo))}
              {riga("Margine", c.margine == null ? "—" : `${pctTxt(c.margine)} ${c.reale != null ? "reale" : "stimato"}`, c.margine == null ? C.red : undefined)}
            </Card>
          );
        })}
      </div>

      {/* Spese del periodo */}
      <Card>
        <Label>Spese · {titolo}</Label>
        {speseLista.length === 0 ? <Vuoto>Nessuna spesa segnata in questo periodo.</Vuoto> : (
          <div style={{ marginTop: 8 }}>
            {(tutte ? speseLista : speseLista.slice(0, 15)).map((s) => {
              const az = d.aziende.find((x) => x.id === s.azienda_id);
              return (
                <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, padding: "7px 0", borderBottom: `1px solid ${C.line}` }}>
                  <span style={{ width: 40, color: C.grey }}>{breve(s.data)}</span>
                  <LogoAz a={az} size={20} />
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.categoria || "Spesa"}{s.descrizione ? <span style={{ color: C.grey }}> · {s.descrizione}</span> : ""}{s.tipo === "extra" ? <span style={{ color: C.amber }}> · extra</span> : ""}</span>
                  <span style={{ fontWeight: 600 }}>{euro(s.importo)}</span>
                  {puoScrivere(s.azienda_id) && <button onClick={async () => { if (!confirm("Eliminare questa spesa?")) return; await elimina("gs_spese", s.id); ctx.ricarica(); }} style={{ border: "none", background: "none", color: C.grey }}>✕</button>}
                </div>
              );
            })}
            {speseLista.length > 15 && <Btn variant="link" small onClick={() => setTutte(!tutte)} style={{ marginTop: 10 }}>{tutte ? "Mostra meno" : `Mostra tutte (${speseLista.length})`}</Btn>}
          </div>
        )}
      </Card>

      <div style={{ fontSize: 12, color: C.grey, lineHeight: 1.5, padding: "0 6px" }}>
        Come si calcola: punto di pareggio = (costi fissi + spese extra) ÷ margine. Il margine è quanto resta di ogni euro incassato dopo le spese variabili (materiale, subappalto, carburante…): si calcola da solo sugli ultimi 90 giorni quando ci sono entrate e almeno 10 spese variabili, altrimenti si usa quello stimato. Le entrate sono gli incassi (quelli di Squadra arrivano da soli). Il personale viene dall'organigramma: non segnare gli stipendi come spese del giorno.
      </div>

      {nuova != null && <NuovaSpesa ctx={ctx} aziende={aziende.filter((x) => puoScrivere(x.id) && x.stato !== "in pausa")} iniziale={typeof nuova === "number" ? nuova : aziende[0]?.id} onClose={() => setNuova(null)} />}
      {fissiDi && <CostiFissi ctx={ctx} az={fissiDi} onClose={() => setFissiDi(null)} />}
    </div>
  );
}

function NuovaSpesa({ ctx, aziende, iniziale, onClose }) {
  const [f, setF] = useState({ azienda_id: String(aziende.some((a) => a.id === iniziale) ? iniziale : aziende[0]?.id || ""), data: oggi(), importo: "", tipo: "variabile", categoria: CAT_VAR[0], descrizione: "" });
  const [salvate, setSalvate] = useState(0);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v, ...(k === "tipo" ? { categoria: (v === "extra" ? CAT_EXTRA : CAT_VAR)[0] } : {}) }));
  const ok = async (ancora) => {
    const n = numero(f.importo);
    if (!n || n < 0) return alert("Scrivi l'importo");
    if (!f.azienda_id) return alert("Scegli l'azienda");
    await salva("gs_spese", { azienda_id: Number(f.azienda_id), data: f.data, importo: n, tipo: f.tipo, categoria: f.categoria, descrizione: f.descrizione || null });
    await ctx.ricarica();
    if (ancora) { setSalvate((x) => x + 1); setF((x) => ({ ...x, importo: "", descrizione: "" })); } else onClose();
  };
  return (
    <Modal title="Nuova spesa" onClose={onClose}>
      <div style={{ fontSize: 13, color: C.grey, marginBottom: 12, lineHeight: 1.45 }}>Qui le spese del giorno. Affitto, leasing, assicurazioni e stipendi si mettono una volta sola in "Costi fissi e margine".</div>
      <div style={{ display: "grid", gap: 12 }}>
        <Field label="Azienda" value={f.azienda_id} onChange={set("azienda_id")} options={aziende.map((a) => ({ value: String(a.id), label: a.nome }))} />
        <Segment items={[["variabile", "Variabile (lavori)"], ["extra", "Extra (una tantum)"]]} value={f.tipo} onChange={set("tipo")} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Importo (€)" type="number" value={f.importo} onChange={set("importo")} />
          <Field label="Data" type="date" value={f.data} onChange={set("data")} />
        </div>
        <Field label="Categoria" value={f.categoria} onChange={set("categoria")} options={(f.tipo === "extra" ? CAT_EXTRA : CAT_VAR).map((c) => ({ value: c, label: c }))} />
        <Field label="Nota (facoltativa)" value={f.descrizione} onChange={set("descrizione")} placeholder="Es. colla cantiere Rossi" />
        {salvate > 0 && <div style={{ fontSize: 12.5, color: C.green }}>{salvate} {salvate === 1 ? "spesa salvata" : "spese salvate"}</div>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}><Btn variant="soft" onClick={onClose}>Chiudi</Btn><Btn variant="ghost" onClick={() => ok(true)}>Salva e aggiungi altra</Btn><Btn onClick={() => ok(false)}>Salva</Btn></div>
      </div>
    </Modal>
  );
}

function CostiFissi({ ctx, az, onClose }) {
  const { d } = ctx;
  const lista = (d.costi_fissi || []).filter((x) => x.azienda_id === az.id).sort((a, b) => (a.ordine || 0) - (b.ordine || 0) || a.id - b.id);
  const c = contiAzienda(d, az, oggi(), oggi(), true);
  const [nuovo, setNuovo] = useState({ nome: "", categoria: CAT_FISSI[0], importo: "" });
  const [margine, setMargine] = useState(az.margine_pct ?? "");
  const aggiungi = async () => {
    const n = numero(nuovo.importo);
    if (!nuovo.nome.trim() || !n) return alert("Scrivi nome e importo al mese");
    await salva("gs_costi_fissi", { azienda_id: az.id, nome: nuovo.nome.trim(), categoria: nuovo.categoria, importo_mensile: n, ordine: lista.length });
    setNuovo({ nome: "", categoria: CAT_FISSI[0], importo: "" }); ctx.ricarica();
  };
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
        <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: `1px solid ${C.line}`, fontSize: 14, opacity: x.attivo ? 1 : 0.45 }}>
          <span style={{ flex: 1, minWidth: 0 }}>{x.nome} <span style={{ color: C.grey, fontSize: 12.5 }}>· {x.categoria}</span></span>
          <span style={{ fontWeight: 600 }}>{euro(x.importo_mensile)}/mese</span>
          <button title={x.attivo ? "Sospendi" : "Riattiva"} onClick={async () => { await salva("gs_costi_fissi", { id: x.id, attivo: !x.attivo }); ctx.ricarica(); }} style={{ border: "none", background: "rgba(0,0,0,.06)", borderRadius: 999, fontSize: 11.5, padding: "4px 9px" }}>{x.attivo ? "sospendi" : "riattiva"}</button>
          <button onClick={async () => { if (!confirm(`Eliminare "${x.nome}"?`)) return; await elimina("gs_costi_fissi", x.id); ctx.ricarica(); }} style={{ border: "none", background: "none", color: C.grey }}>✕</button>
        </div>
      ))}
      {c.personale > 0 && <div style={{ display: "flex", gap: 10, padding: "8px 0", borderBottom: `1px solid ${C.line}`, fontSize: 14 }}><span style={{ flex: 1 }}>Personale <span style={{ color: C.grey, fontSize: 12.5 }}>· dall'organigramma (solo ruoli con una persona)</span></span><span style={{ fontWeight: 600 }}>{euro(c.personale)}/mese</span></div>}
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15, fontWeight: 700, padding: "10px 0 4px" }}><span>Totale costi fissi</span><span>{euro(c.fissiMese)}/mese</span></div>

      <div style={{ display: "grid", gridTemplateColumns: ctx.mobile ? "1fr" : "2fr 1.4fr 1fr auto", gap: 8, alignItems: "end", marginTop: 14 }}>
        <Field label="Nuovo costo fisso" value={nuovo.nome} onChange={(v) => setNuovo({ ...nuovo, nome: v })} placeholder="Es. Affitto magazzino" />
        <Field label="Categoria" value={nuovo.categoria} onChange={(v) => setNuovo({ ...nuovo, categoria: v })} options={CAT_FISSI.map((x) => ({ value: x, label: x }))} />
        <Field label="€ al mese" type="number" value={nuovo.importo} onChange={(v) => setNuovo({ ...nuovo, importo: v })} />
        <Btn onClick={aggiungi}>Aggiungi</Btn>
      </div>

      <div style={{ marginTop: 22, paddingTop: 16, borderTop: `1px solid ${C.line}` }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Margine</div>
        <div style={{ fontSize: 13, color: C.grey, margin: "4px 0 10px", lineHeight: 1.45 }}>
          Su 100 € incassati, quanti restano dopo materiale, subappalto e le altre spese variabili.
          {c.reale != null ? <> Dagli ultimi 90 giorni risulta <b style={{ color: C.text }}>{pctTxt(c.reale)}</b> e si usa questo; quello stimato serve quando mancano i dati.</> : " Finché negli ultimi 90 giorni non ci sono entrate e almeno 10 spese variabili, si usa questo."}
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
          <Field label="Margine stimato (%)" type="number" value={margine} onChange={setMargine} placeholder="Es. 40" style={{ maxWidth: 200 }} />
          <Btn onClick={salvaMargine}>Salva</Btn>
        </div>
      </div>
    </Modal>
  );
}
