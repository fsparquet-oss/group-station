import React, { useState } from "react";
import { salva, elimina } from "./db";
import { giaFissa } from "./fissi";
import { C, Btn, Card, Field, Modal, Label, Vuoto, euro, data, oggi, euroC, numero } from "./ui";

// Piano di cassa (30 nov. 2026, idea di Beatrice): le scadenze hanno un importo; da qui
// quanto deve entrare nel mese e al giorno. Gli incassi arrivano da Squadra (trigger su lavori) o a mano.
const ds = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const feriale = (d) => d.getDay() !== 0 && d.getDay() !== 6;
export const coloreUrgenza = (g) => (g <= 7 ? C.red : g <= 30 ? "#c98500" : C.green);
const nomeMese = (m) => { const t = new Date(m + "-15T12:00:00").toLocaleDateString("it-IT", { month: "long", year: "numeric" }); return t[0].toUpperCase() + t.slice(1); };
const spostaMese = (m, n) => { const [y, mm] = m.split("-").map(Number); const x = new Date(y, mm - 1 + n, 15); return ds(x).slice(0, 7); };

// Giorni lavorativi del mese ancora da fare (da oggi incluso, o tutto il mese se è futuro)
function giorniLavorativiRimasti(mese) {
  const [y, m] = mese.split("-").map(Number);
  const oggiS = oggi(); let n = 0;
  for (let d = new Date(y, m - 1, 1, 12); d.getMonth() === m - 1; d.setDate(d.getDate() + 1)) if (feriale(d) && ds(d) >= oggiS) n++;
  return n;
}

export function PianoCassa({ ctx, scadenze, onIncasso }) {
  const { d } = ctx;
  const [mese, setMese] = useState(oggi().slice(0, 7));
  const [aperti, setAperti] = useState(false);
  const meseCorrente = mese === oggi().slice(0, 7);
  // da pagare nel mese: solo le scadenze di quel mese (fatte e no). Quelle dei mesi prima non pagate si vedono a parte
  const conImporto = d.scadenze.filter((s) => s.importo != null && Number(s.importo) > 0);
  const delMese = conImporto.filter((s) => s.data?.slice(0, 7) === mese);
  const arretrate = meseCorrente ? conImporto.filter((s) => !s.fatto && s.data < mese + "-01") : [];
  const daPagare = delMese.reduce((t, s) => t + Number(s.importo), 0);
  const giaPagato = delMese.filter((s) => s.fatto).reduce((t, s) => t + Number(s.importo), 0);
  const incassi = (d.incassi || []).filter((x) => x.data?.slice(0, 7) === mese).sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  const incassato = incassi.reduce((t, x) => t + Number(x.importo), 0);
  const manca = Math.max(0, daPagare - incassato);
  const giorni = giorniLavorativiRimasti(mese);
  const alGiorno = giorni ? manca / giorni : manca;
  const pct = daPagare ? Math.min(100, (incassato / daPagare) * 100) : incassato > 0 ? 100 : 0;
  const prossimo = conImporto.filter((s) => s.data?.slice(0, 7) === spostaMese(mese, 1)).reduce((t, s) => t + Number(s.importo), 0);
  const sub = "rgba(255,255,255,.62)";
  const bt = { border: "none", background: "none", color: sub, fontSize: 18, padding: "0 6px", cursor: "pointer" };
  const riquadro = { flex: 1, background: "rgba(255,255,255,.08)", borderRadius: 16, padding: "10px 12px", minWidth: 0 };
  return (
    <div style={{ background: C.dark, color: "#fff", borderRadius: 26, padding: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <button style={bt} onClick={() => setMese(spostaMese(mese, -1))} aria-label="Mese precedente">‹</button>
          <span style={{ fontSize: 13, color: sub }}>{nomeMese(mese)} · da pagare</span>
          <button style={bt} onClick={() => setMese(spostaMese(mese, 1))} aria-label="Mese successivo">›</button>
        </div>
        <button onClick={onIncasso} style={{ border: "none", borderRadius: 999, background: "#fff", color: C.text, fontSize: 13, fontWeight: 600, padding: "7px 14px" }}>+ Incasso</button>
      </div>
      <div style={{ fontSize: ctx.mobile ? 34 : 40, fontWeight: 500, letterSpacing: -1, marginTop: 6 }}>{euro(daPagare)}</div>
      {arretrate.length > 0 && <div style={{ fontSize: 12, color: "#f0a3a5", marginTop: 2 }}>a parte: {euro(arretrate.reduce((t, s) => t + Number(s.importo), 0))} dei mesi prima, scaduti e non pagati</div>}
      <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,.15)", margin: "14px 0 8px", overflow: "hidden" }}><div style={{ width: pct + "%", height: "100%", background: "#fff", borderRadius: 3 }} /></div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: sub }}>
        <button onClick={() => setAperti((x) => !x)} style={{ border: "none", background: "none", color: sub, padding: 0, fontSize: 12.5, textDecoration: "underline", textUnderlineOffset: 3 }}>incassati {euro(incassato)}</button>
        <span>{manca > 0 ? `mancano ${euro(manca)}` : daPagare ? "coperto" : ""}</span>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
        <div style={riquadro}><div style={{ fontSize: 11, color: sub }}>da incassare al giorno</div><div style={{ fontSize: 22, fontWeight: 500, marginTop: 2 }}>{manca > 0 ? euro(alGiorno) : "—"}</div></div>
        <div style={riquadro}><div style={{ fontSize: 11, color: sub }}>giorni lavorativi</div><div style={{ fontSize: 22, fontWeight: 500, marginTop: 2 }}>{giorni}</div></div>
        {!ctx.mobile && <div style={riquadro}><div style={{ fontSize: 11, color: sub }}>già pagato</div><div style={{ fontSize: 22, fontWeight: 500, marginTop: 2 }}>{euro(giaPagato)}</div></div>}
      </div>
      {prossimo > 0 && <div style={{ fontSize: 12, color: sub, marginTop: 12 }}>{nomeMese(spostaMese(mese, 1))}: {euro(prossimo)} da pagare</div>}
      {aperti && (
        <div style={{ marginTop: 14, borderTop: "1px solid rgba(255,255,255,.12)", paddingTop: 10 }}>
          {incassi.length === 0 && <div style={{ fontSize: 13, color: sub }}>Nessun incasso nel mese.</div>}
          {incassi.map((x) => (
            <div key={x.id} style={{ display: "flex", gap: 10, fontSize: 13, padding: "5px 0", alignItems: "center" }}>
              <span style={{ width: 44, color: sub }}>{Number(x.data.slice(8))}/{Number(x.data.slice(5, 7))}</span>
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.descrizione || "Incasso"}{x.origine === "squadra" ? <span style={{ color: sub }}> · Squadra</span> : ""}</span>
              <span style={{ fontWeight: 600 }}>{euroC(x.importo)}</span>
              {x.origine !== "squadra" && <button onClick={async () => { if (!confirm("Eliminare questo incasso?")) return; await elimina("gs_incassi", x.id); ctx.ricarica(); }} style={{ border: "none", background: "none", color: sub, fontSize: 13 }}>✕</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function NuovoIncasso({ ctx, onClose }) {
  const [f, setF] = useState({ data: oggi(), importo: "", descrizione: "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const ok = async () => {
    const n = numero(f.importo);
    if (!n) return alert("Scrivi l'importo");
    await salva("gs_incassi", { azienda_id: 1, data: f.data, importo: n, descrizione: f.descrizione || null, origine: "manuale" });
    await ctx.ricarica(); onClose();
  };
  return (
    <Modal title="Nuovo incasso" onClose={onClose}>
      <div style={{ fontSize: 13, color: C.grey, marginBottom: 12 }}>Gli acconti e i saldi segnati in Squadra arrivano da soli. Qui aggiungi gli altri.</div>
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Importo (€)" type="number" value={f.importo} onChange={set("importo")} />
          <Field label="Data" type="date" value={f.data} onChange={set("data")} />
        </div>
        <Field label="Da chi / per cosa" value={f.descrizione} onChange={set("descrizione")} placeholder="Es. Bonifico cliente Rossi" />
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}><Btn variant="soft" onClick={onClose}>Annulla</Btn><Btn onClick={ok}>Salva</Btn></div>
      </div>
    </Modal>
  );
}

// Timeline delle scadenze: rosso entro 7 giorni, giallo entro 30, verde oltre
export function TimelineScadenze({ ctx, lista, onApri, onPagata }) {
  const { d } = ctx;
  if (!lista.length) return <Card><Vuoto>Nessuna scadenza.</Vuoto></Card>;
  return (
    <Card style={{ padding: "20px 20px 6px" }}>
      {lista.map((s, i) => {
        const col = coloreUrgenza(s.giorni), manuale = s.origine === "manuale";
        const az = d.aziende.find((a) => a.id === s.azienda_id);
        return (
          <div key={s.id || s.chiave} style={{ display: "flex", gap: 14, position: "relative", paddingBottom: 18 }}>
            {i < lista.length - 1 && <span style={{ position: "absolute", left: 6, top: 16, bottom: 0, width: 1.5, background: C.line }} />}
            <button onClick={() => manuale && onPagata(s)} title={manuale ? "Segna come pagata / fatta" : "Automatica"} style={{ width: 14, height: 14, borderRadius: "50%", background: col, border: "none", padding: 0, marginTop: 4, flexShrink: 0, position: "relative", zIndex: 1, cursor: manuale ? "pointer" : "default" }} />
            <div onClick={() => manuale && onApri(s)} style={{ flex: 1, minWidth: 0, cursor: manuale ? "pointer" : "default" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
                <span style={{ fontSize: 15.5, fontWeight: 500, lineHeight: 1.3 }}>{s.titolo}</span>
                <span style={{ fontSize: 15.5, fontWeight: 600, whiteSpace: "nowrap" }}>{s.importo != null ? euroC(s.importo) : manuale ? <span style={{ fontSize: 12.5, color: C.grey, fontWeight: 400 }}>+ importo</span> : ""}</span>
              </div>
              <div style={{ fontSize: 12.5, color: s.giorni <= 7 ? C.red : C.grey, marginTop: 2 }}>
                {s.giorni < 0 ? `scaduta da ${-s.giorni} giorni` : s.giorni === 0 ? "oggi" : `tra ${s.giorni} ${s.giorni === 1 ? "giorno" : "giorni"}`} · {data(s.data)}
                {s.ripeti ? ` · ogni ${s.ripeti}` : ""}{s.costo_fisso_id ? " · spesa fissa" : s.spesa_id ? " · spesa" : ""}{az && az.id !== 1 ? ` · ${az.nome}` : ""}
              </div>
            </div>
          </div>
        );
      })}
    </Card>
  );
}

// Quando una scadenza che si ripete viene segnata pagata, crea la prossima
export async function segnaPagata(ctx, s) {
  if (!confirm(`Segnare "${s.titolo}" come pagata / fatta?`)) return;
  await salva("gs_scadenze", { id: s.id, fatto: true });
  await creaProssima(s, ctx.d);
  await ctx.ricarica();
}
export async function creaProssima(s, d) {
  if (d && giaFissa(d, s)) return; // la prossima arriva già dalla spesa fissa
  const mesi = { mese: 1, trimestre: 3, anno: 12 }[s.ripeti];
  if (!mesi) return;
  const n = new Date(s.data + "T12:00:00"); n.setMonth(n.getMonth() + mesi);
  await salva("gs_scadenze", { azienda_id: s.azienda_id, titolo: s.titolo, tipo: s.tipo, data: ds(n), avviso_giorni: s.avviso_giorni || 30, persona_id: s.persona_id || null, note: s.note || null, importo: s.importo ?? null, ripeti: s.ripeti });
}
