import React, { useState } from "react";
import { salva, elimina } from "./db";
import { C, Btn, Card, Field, Modal, Label, Vuoto, LogoAz, euroC, numero, oggi, data as dataIt } from "./ui";

// Spese fisse (22 dic. 2026): si scrivono una volta con nome, importo e giorno di pagamento.
// Le scadenze le crea il database da solo (trigger + controllo ogni notte: gs_genera_scadenze_fisse).
export const CAT_FISSI = ["Stipendi", "Contributi e F24", "Affitto", "Leasing e rate furgoni", "Rate e finanziamenti", "Assicurazioni", "Software e abbonamenti", "Commercialista e consulenti", "Utenze", "Telefono", "Altro"];
const GIA_NEL_PERSONALE = ["Stipendi", "Contributi e F24"]; // il costo del personale arriva già dall'organigramma
export const FREQ = [["mese", "Ogni mese"], ["bimestre", "Ogni 2 mesi"], ["trimestre", "Ogni 3 mesi"], ["semestre", "Ogni 6 mesi"], ["anno", "Ogni anno"]];
export const nomeFreq = (f) => (FREQ.find((x) => x[0] === f) || FREQ[0])[1];

// Il prossimo pagamento ancora aperto di una spesa fissa
export const prossima = (d, x) => (d.scadenze || []).filter((s) => s.costo_fisso_id === x.id && !s.fatto).sort((a, b) => a.data.localeCompare(b.data))[0];

// Scelta della categoria, con la possibilità di scriverne una nuova
export function opzioniCategoria(base, usate, valore) {
  return [...new Set([...base, ...usate.filter(Boolean), valore].filter(Boolean))];
}
export const NUOVA_CAT = "__nuova";
export function chiediCategoria(v, attuale) {
  if (v !== NUOVA_CAT) return v;
  return (prompt("Nome della nuova categoria") || "").trim() || attuale;
}

export function ModificaFissa({ ctx, aziende, x, onClose }) {
  const { d } = ctx;
  const pross = x.id ? prossima(d, x) : null;
  const dataIniziale = x.id ? pross?.data || x.prima_scadenza || "" : x.prima_scadenza || "";
  const [f, setF] = useState({ categoria: "Affitto", frequenza: "mese", avviso_giorni: 10, nel_pareggio: !GIA_NEL_PERSONALE.includes(x.categoria), ...x, azienda_id: String(x.azienda_id || aziende[0]?.id || ""), importo: x.importo ?? "", quando: dataIniziale });
  const [lavoro, setLavoro] = useState(false);
  const set = (k) => (v) => setF((y) => ({ ...y, [k]: v }));
  const setCat = (v) => { const c = chiediCategoria(v, f.categoria); setF((y) => ({ ...y, categoria: c, nel_pareggio: !GIA_NEL_PERSONALE.includes(c) })); };
  const persone = (d.persone || []).filter((p) => (p.nome || "").trim() && p.nome !== "Soci").filter((p, i, a) => a.findIndex((q) => q.nome === p.nome) === i);
  const scegliPersona = (id) => {
    const p = persone.find((y) => String(y.id) === id); if (!p) return;
    const netto = (d.persone || []).find((y) => y.nome === p.nome && Number(y.netto_mensile) > 0)?.netto_mensile;
    setF((y) => ({ ...y, nome: `Stipendio ${p.nome}`, importo: y.importo || netto || "" }));
  };
  const ok = async () => {
    const n = numero(f.importo);
    if (!f.nome?.trim()) return alert("Scrivi il nome della spesa");
    if (!(n > 0)) return alert("Scrivi l'importo");
    if (!f.azienda_id) return alert("Scegli l'azienda");
    const riga = { id: x.id, azienda_id: Number(f.azienda_id), nome: f.nome.trim(), categoria: f.categoria, importo: n, frequenza: f.frequenza, avviso_giorni: Number(f.avviso_giorni) || 10, fine: f.fine || null, nel_pareggio: !!f.nel_pareggio, note: f.note || null };
    if (!x.id || f.quando !== dataIniziale) riga.prima_scadenza = f.quando || null;
    setLavoro(true);
    try { await salva("gs_costi_fissi", riga); await ctx.ricarica(); onClose(); } catch { setLavoro(false); }
  };
  const via = async () => { if (!confirm(`Eliminare "${x.nome}"? Spariscono anche le sue prossime scadenze non pagate.`)) return; await elimina("gs_costi_fissi", x.id); await ctx.ricarica(); onClose(); };
  const due = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 };
  const cat = opzioniCategoria(CAT_FISSI, (d.costi_fissi || []).map((y) => y.categoria), f.categoria);
  return (
    <Modal title={x.id ? "Spesa fissa" : "Nuova spesa fissa"} onClose={onClose}>
      <div style={{ display: "grid", gap: 12 }}>
        <div style={due}>
          <Field label="Azienda" value={f.azienda_id} onChange={set("azienda_id")} options={aziende.map((a) => ({ value: String(a.id), label: a.nome }))} />
          <Field label="Categoria" value={f.categoria} onChange={setCat} options={[...cat.map((c) => ({ value: c, label: c })), { value: NUOVA_CAT, label: "+ Nuova categoria…" }]} />
        </div>
        {f.categoria === "Stipendi" && !x.id && persone.length > 0 && <Field label="Di chi è (compila da solo)" value="" onChange={scegliPersona} options={[{ value: "", label: "Scegli dall'organigramma…" }, ...persone.map((p) => ({ value: String(p.id), label: p.nome }))]} />}
        <Field label="Nome" value={f.nome} onChange={set("nome")} placeholder="Es. Affitto magazzino" />
        <div style={due}>
          <Field label="Importo (€)" type="number" value={f.importo} onChange={set("importo")} />
          <Field label="Si ripete" value={f.frequenza} onChange={set("frequenza")} options={FREQ.map(([v, l]) => ({ value: v, label: l }))} />
        </div>
        <div style={due}>
          <Field label="Prossimo pagamento" type="date" value={f.quando} onChange={set("quando")} />
          <Field label="Avvisami (giorni prima)" type="number" value={f.avviso_giorni} onChange={set("avviso_giorni")} />
        </div>
        <div style={{ fontSize: 12.5, color: C.grey, lineHeight: 1.45, marginTop: -4 }}>{f.quando ? `Va da sola tra le scadenze il giorno ${Number(f.quando.slice(8))}, ${nomeFreq(f.frequenza).toLowerCase()}.` : "Metti la data del prossimo pagamento per vederla tra le scadenze."}</div>
        <Field label="Finisce il (facoltativo, per le rate)" type="date" value={f.fine} onChange={set("fine")} />
        <Field label="Note" value={f.note} onChange={set("note")} />
        <label style={{ display: "flex", gap: 9, alignItems: "flex-start", fontSize: 13.5, lineHeight: 1.4 }}>
          <input type="checkbox" checked={!!f.nel_pareggio} onChange={(e) => set("nel_pareggio")(e.target.checked)} style={{ accentColor: C.red, marginTop: 3 }} />
          <span>Conta nel punto di pareggio{GIA_NEL_PERSONALE.includes(f.categoria) && <span style={{ color: C.grey }}> · lascia spento se la persona ha già il costo nell'organigramma, sennò si conta due volte</span>}</span>
        </label>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>{x.id ? <Btn variant="link" onClick={via}>Elimina</Btn> : <span />}
          <div style={{ display: "flex", gap: 8 }}><Btn variant="soft" onClick={onClose}>Annulla</Btn><Btn onClick={ok} disabled={lavoro}>Salva</Btn></div></div>
      </div>
    </Modal>
  );
}

export function SpeseFisse({ ctx, aziende, onApri }) {
  const { d, mobile } = ctx;
  const ids = new Set(aziende.map((a) => a.id));
  const lista = (d.costi_fissi || []).filter((x) => ids.has(x.azienda_id)).map((x) => ({ ...x, pross: prossima(d, x) }))
    .sort((a, b) => Number(b.attivo) - Number(a.attivo) || (a.pross?.data || "9999").localeCompare(b.pross?.data || "9999") || a.nome.localeCompare(b.nome));
  const totale = lista.filter((x) => x.attivo).reduce((t, x) => t + Number(x.importo_mensile || 0), 0);
  // scadenze che Beatrice ha già messo a mano come ricorrenti: un tocco e diventano spese fisse
  const daPortare = (d.scadenze || []).filter((s) => s.ripeti && !s.fatto && !s.costo_fisso_id && Number(s.importo) > 0 && ids.has(s.azienda_id) && ctx.puoScrivere(s.azienda_id)).sort((a, b) => a.data.localeCompare(b.data));
  const indovina = (t) => /stipend/i.test(t) ? "Stipendi" : /f24|cassa edile|inps|inail/i.test(t) ? "Contributi e F24" : /affitt/i.test(t) ? "Affitto" : /polizz|assicur/i.test(t) ? "Assicurazioni" : /commercialist/i.test(t) ? "Commercialista e consulenti" : /rata/i.test(t) ? "Rate e finanziamenti" : "Altro";
  const porta = (s) => { const categoria = indovina(s.titolo); onApri({ azienda_id: s.azienda_id, nome: s.titolo, categoria, importo: s.importo, frequenza: s.ripeti, prima_scadenza: s.data, avviso_giorni: s.avviso_giorni || 10 }); };
  const sospendi = async (x) => { await salva("gs_costi_fissi", { id: x.id, attivo: !x.attivo }); ctx.ricarica(); };
  const riga = { display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: `1px solid ${C.line}` };
  return (
    <>
      <Card>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}><Label>Spese fisse</Label><div style={{ flex: 1 }} /><Btn small onClick={() => onApri({ azienda_id: aziende.find((a) => ctx.puoScrivere(a.id))?.id })}>+ Spesa fissa</Btn></div>
        <div style={{ fontSize: 30, fontWeight: 500, letterSpacing: -0.8 }}>{euroC(totale)} <span style={{ fontSize: 14, color: C.grey, letterSpacing: 0 }}>al mese</span></div>
        {lista.length === 0 && <Vuoto>Nessuna spesa fissa ancora. Aggiungi stipendi, affitti, assicurazioni: poi le scadenze arrivano da sole.</Vuoto>}
        {lista.map((x) => {
          const az = d.aziende.find((a) => a.id === x.azienda_id), puo = ctx.puoScrivere(x.azienda_id);
          return (
            <div key={x.id} style={{ ...riga, opacity: x.attivo ? 1 : 0.5 }}>
              <LogoAz a={az} size={24} />
              <button disabled={!puo} onClick={() => onApri(x)} style={{ flex: 1, minWidth: 0, border: "none", background: "none", padding: 0, textAlign: "left", color: C.text, cursor: puo ? "pointer" : "default" }}>
                <div style={{ fontSize: 15, fontWeight: 550, lineHeight: 1.3 }}>{x.nome}</div>
                <div style={{ fontSize: 12.5, color: C.grey, marginTop: 2 }}>{x.categoria || "Altro"} · {x.attivo ? (x.pross ? `prossima ${dataIt(x.pross.data)}` : <span style={{ color: C.amber }}>{x.fine && x.fine < oggi() ? "finita" : "manca la data"}</span>) : "sospesa"}</div>
              </button>
              <div style={{ textAlign: "right" }}><div style={{ fontSize: 15, fontWeight: 650, whiteSpace: "nowrap" }}>{euroC(x.importo)}</div><div style={{ fontSize: 11.5, color: C.grey, whiteSpace: "nowrap" }}>{nomeFreq(x.frequenza).toLowerCase()}</div></div>
              {puo && !mobile && <Btn small variant="soft" onClick={() => sospendi(x)}>{x.attivo ? "Sospendi" : "Riattiva"}</Btn>}
              {puo && mobile && !x.attivo && <Btn small variant="soft" onClick={() => sospendi(x)}>Riattiva</Btn>}
            </div>
          );
        })}
        {lista.length > 0 && <div style={{ fontSize: 12, color: C.grey, marginTop: 12 }}>Tocca una spesa per cambiarla: si aggiornano anche le scadenze non ancora pagate.</div>}
      </Card>
      {daPortare.length > 0 && (
        <Card>
          <Label>Già nelle scadenze, si ripetono</Label>
          <div style={{ fontSize: 13, color: C.grey, margin: "6px 0 4px", lineHeight: 1.45 }}>Controlla e salva: diventano spese fisse e la scadenza che c'è già resta una sola.</div>
          {daPortare.map((s) => (
            <div key={s.id} style={riga}>
              <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14.5, fontWeight: 500 }}>{s.titolo}</div><div style={{ fontSize: 12.5, color: C.grey }}>{dataIt(s.data)} · {euroC(s.importo)}</div></div>
              <Btn small variant="soft" onClick={() => porta(s)}>Rendi fissa</Btn>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
