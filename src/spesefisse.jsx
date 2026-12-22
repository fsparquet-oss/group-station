import React, { useState } from "react";
import { salva, elimina } from "./db";
import { vociMese, totale, piuMesi } from "./fissi";
import { C, Btn, Card, Field, Modal, Label, Vuoto, LogoAz, euroC, numero, oggi, data as dataIt } from "./ui";

// Spese fisse (22 dic. 2026): si scrivono una volta con nome, importo e giorno di pagamento.
// Le scadenze le crea il database da solo (trigger + controllo ogni notte: gs_genera_scadenze_fisse).
export const CAT_FISSI = ["Stipendi", "Contributi e F24", "Affitto", "Leasing e rate furgoni", "Rate e finanziamenti", "Assicurazioni", "Software e abbonamenti", "Commercialista e consulenti", "Utenze", "Telefono", "Altro"];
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
  const [f, setF] = useState({ categoria: "Affitto", frequenza: "mese", avviso_giorni: 10, ...x, azienda_id: String(x.azienda_id || aziende[0]?.id || ""), importo: x.importo ?? "", quando: dataIniziale });
  const [lavoro, setLavoro] = useState(false);
  const set = (k) => (v) => setF((y) => ({ ...y, [k]: v }));
  const setCat = (v) => { const c = chiediCategoria(v, f.categoria); setF((y) => ({ ...y, categoria: c })); };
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
    const riga = { id: x.id, azienda_id: Number(f.azienda_id), nome: f.nome.trim(), categoria: f.categoria, importo: n, frequenza: f.frequenza, avviso_giorni: Number(f.avviso_giorni) || 10, fine: f.fine || null, note: f.note || null };
    if (!x.id || f.quando !== dataIniziale) riga.prima_scadenza = f.quando || null;
    setLavoro(true);
    try { await salva("gs_costi_fissi", riga); await ctx.ricarica(); onClose(); } catch { setLavoro(false); }
  };
  const via = async () => { if (!confirm(`Eliminare "${x.nome}"? Spariscono anche le sue prossime scadenze non pagate.`)) return; await elimina("gs_costi_fissi", x.id); await ctx.ricarica(); onClose(); };
  const sospendi = async () => { await salva("gs_costi_fissi", { id: x.id, attivo: !x.attivo }); await ctx.ricarica(); onClose(); };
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
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>{x.id ? <span style={{ display: "flex", gap: 14 }}><Btn variant="link" onClick={via}>Elimina</Btn><Btn variant="link" style={{ color: C.slate }} onClick={sospendi}>{x.attivo ? "Sospendi" : "Riattiva"}</Btn></span> : <span />}
          <div style={{ display: "flex", gap: 8 }}><Btn variant="soft" onClick={onClose}>Annulla</Btn><Btn onClick={ok} disabled={lavoro}>Salva</Btn></div></div>
      </div>
    </Modal>
  );
}

// I costi fissi di un mese: tutto quello che si vede qui è nel totale di quel mese
export function ElencoFisse({ ctx, voci, onApri }) {
  const { d } = ctx;
  const pos = (c) => { const i = CAT_FISSI.indexOf(c); return i < 0 ? 99 : i; };
  const ordinate = [...voci].sort((a, b) => pos(a.categoria) - pos(b.categoria) || (a.data || "9").localeCompare(b.data || "9") || a.nome.localeCompare(b.nome));
  const apri = (v) => {
    if (v.costo || v.simile) return onApri(v.costo || v.simile);
    if (v.origine === "stima") return onApri({ azienda_id: v.azienda_id, nome: v.persona ? v.nome : "F24", categoria: v.categoria, importo: v.persona ? v.importo : undefined });
    onApri({ azienda_id: v.azienda_id, nome: v.nome, categoria: v.categoria, importo: v.importo, frequenza: v.frequenza || "mese", prima_scadenza: v.pagata ? piuMesi(v.data, 1) : v.data, avviso_giorni: v.scadenza.avviso_giorni || 10 });
  };
  const togli = async (v) => { if (!confirm(`"${v.nome}" non si ripete più nei prossimi mesi? La scadenza che c'è già resta.`)) return; await salva("gs_scadenze", { id: v.scadenza.id, ripeti: null }); ctx.ricarica(); };
  return (
    <>
      {voci.length === 0 && <Vuoto>Nessun costo fisso in questo mese.</Vuoto>}
      {ordinate.map((v) => {
        const az = d.aziende.find((a) => a.id === v.azienda_id), puo = ctx.puoScrivere(v.azienda_id), tocca = puo && !(v.origine === "scadenza" && v.pagata && !v.frequenza && !v.simile);
        return (
          <div key={v.chiave} style={riga}>
            <LogoAz a={az} size={24} />
            <button disabled={!tocca} onClick={() => apri(v)} style={{ flex: 1, minWidth: 0, border: "none", background: "none", padding: 0, textAlign: "left", color: C.text, cursor: tocca ? "pointer" : "default" }}>
              <div style={{ fontSize: 15, fontWeight: 550, lineHeight: 1.3 }}>{v.nome}</div>
              <div style={{ fontSize: 12.5, color: C.grey, marginTop: 2 }}>{v.categoria} · {v.origine === "stima" ? <span style={{ color: C.amber }}>stima dall'organigramma, da inserire</span> : v.data ? <>{dataIt(v.data)}{v.pagata && <span style={{ color: C.green }}> · ✓ pagata</span>}</> : <span style={{ color: C.amber }}>manca la data</span>}</div>
            </button>
            <div style={{ textAlign: "right" }}><div style={{ fontSize: 15, fontWeight: 650, whiteSpace: "nowrap" }}>{euroC(v.importo)}</div>{v.frequenza && <div style={{ fontSize: 11.5, color: C.grey, whiteSpace: "nowrap" }}>{nomeFreq(v.frequenza).toLowerCase()}</div>}</div>
            {puo && v.origine === "scadenza" && v.frequenza && <button title="Non si ripete più" aria-label="Non si ripete più" onClick={() => togli(v)} style={{ border: "none", background: "none", color: C.grey, padding: 4 }}>✕</button>}
          </div>
        );
      })}
    </>
  );
}
const riga = { display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: `1px solid ${C.line}` };

export function SpeseFisse({ ctx, aziende, mese, nomeMese, onApri }) {
  const ids = new Set(aziende.map((a) => a.id));
  const voci = vociMese(ctx.d, mese, oggi()).filter((v) => ids.has(v.azienda_id));
  const altre = (ctx.d.costi_fissi || []).filter((x) => ids.has(x.azienda_id) && (!x.attivo || !voci.some((v) => v.costo?.id === x.id)));
  const sospendi = async (x) => { await salva("gs_costi_fissi", { id: x.id, attivo: !x.attivo }); ctx.ricarica(); };
  return (
    <>
      <Card>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}><Label>Spese fisse · {nomeMese}</Label><div style={{ flex: 1 }} /><Btn small onClick={() => onApri({ azienda_id: aziende.find((a) => ctx.puoScrivere(a.id))?.id })}>+ Spesa fissa</Btn></div>
        <div style={{ fontSize: 30, fontWeight: 500, letterSpacing: -0.8 }}>{euroC(totale(voci))}</div>
        <ElencoFisse ctx={ctx} voci={voci} onApri={onApri} />
        {voci.length > 0 && <div style={{ fontSize: 12, color: C.grey, marginTop: 12 }}>Tocca una voce per cambiarla. Per correggere l'importo di un solo mese, cambialo in Scadenze.</div>}
      </Card>
      {altre.length > 0 && <Card>
        <Label>Non in questo mese</Label>
        {altre.map((x) => (
          <div key={x.id} style={{ ...riga, opacity: x.attivo ? 0.85 : 0.55 }}>
            <button disabled={!ctx.puoScrivere(x.azienda_id)} onClick={() => onApri(x)} style={{ flex: 1, minWidth: 0, border: "none", background: "none", padding: 0, textAlign: "left", color: C.text }}>
              <div style={{ fontSize: 14.5, fontWeight: 500 }}>{x.nome}</div>
              <div style={{ fontSize: 12.5, color: C.grey, marginTop: 2 }}>{!x.attivo ? "sospesa" : prossima(ctx.d, x) ? `prossima ${dataIt(prossima(ctx.d, x).data)}` : nomeFreq(x.frequenza).toLowerCase()}</div>
            </button>
            <span style={{ fontSize: 14 }}>{euroC(x.importo)}</span>
            {!x.attivo && ctx.puoScrivere(x.azienda_id) && <Btn small variant="soft" onClick={() => sospendi(x)}>Riattiva</Btn>}
          </div>
        ))}
      </Card>}
    </>
  );
}
