import React, { useState } from "react";
import { salva } from "./db";
import { C, Vuoto, Anello, num, data, giorniA, pulisciNumero } from "./ui";

// ─────────────────────────────────────────── PERCORSO OBIETTIVI (nastro a zig-zag)
const NASTRO = [["#e8b9a9", "#d79a86"], ["#6d6670", "#4e4952"], ["#3a3740", "#26242a"], ["#c75a45", "#8c0b0f"]];

export function PercorsoObiettivi({ ctx, lista, scrive, onApri }) {
  const [modifica, setModifica] = useState(null);
  const [testo, setTesto] = useState("");
  const fmt = (v, u) => v == null ? "—" : u === "€" ? num(v, "€") : Number(v).toLocaleString("it-IT", { maximumFractionDigits: 1, useGrouping: "always" });
  const salvaAttuale = async (o) => {
    const t = pulisciNumero(testo);
    setModifica(null);
    if (t !== "" && isNaN(Number(t))) return;
    const v = t === "" ? null : Number(t);
    if (v === (o.valore_attuale == null ? null : Number(o.valore_attuale))) return;
    await salva("gs_obiettivi", { id: o.id, valore_attuale: v, stato: v != null && Number(v) >= Number(o.valore_obiettivo) ? "fatto" : v ? "in corso" : o.stato });
    await ctx.ricarica();
  };
  if (!lista.length) return <Vuoto>Nessun obiettivo a numero.</Vuoto>;
  return (
    <div style={{ display: "grid", gridTemplateColumns: ctx.mobile ? "1fr" : "repeat(auto-fill, minmax(250px, 1fr))", gap: 14 }}>
      {lista.map((o, i) => {
        const pct = o.valore_attuale != null && o.valore_obiettivo ? Math.min(100, (Number(o.valore_attuale) / Number(o.valore_obiettivo)) * 100) : 0;
        const fatto = pct >= 100, giorni = o.scadenza ? giorniA(o.scadenza) : null;
        const scuro = !fatto;
        const fg = scuro ? "#fff" : C.text, sub = scuro ? "rgba(255,255,255,.6)" : C.grey;
        return (
          <div key={o.id} style={{ background: scuro ? C.dark : C.card, color: fg, borderRadius: 22, padding: 18, display: "flex", flexDirection: "column", minHeight: 150 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "flex-start" }}>
              <div onClick={() => scrive && onApri && onApri(o)} style={{ fontSize: 15.5, fontWeight: 500, lineHeight: 1.3, cursor: scrive && onApri ? "pointer" : "default" }}>{o.titolo}</div>
              <Anello pct={pct} size={44} spessore={3} colore={scuro ? "#fff" : C.text} fondo={scuro ? "rgba(255,255,255,.18)" : C.line} testo={`${Math.round(pct)}%`} />
            </div>
            <div style={{ fontSize: 12.5, color: sub, marginTop: 6, display: "flex", alignItems: "center", gap: 7 }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: fg, opacity: 0.8 }} />{fatto ? "Raggiunto" : pct > 0 ? "In corso" : "Da iniziare"}</div>
            <div style={{ marginTop: "auto", paddingTop: 14 }}>
              {modifica === o.id ? (
                <input autoFocus inputMode="decimal" value={testo} onChange={(e) => setTesto(e.target.value)} onBlur={() => salvaAttuale(o)} onKeyDown={(e) => { if (e.key === "Enter") e.target.blur(); if (e.key === "Escape") setModifica(null); }}
                  style={{ width: 150, border: "none", borderRadius: 10, background: scuro ? "rgba(255,255,255,.12)" : C.soft, color: fg, fontSize: 24, padding: "2px 8px", outline: `2px solid ${fg}` }} />
              ) : (
                <span onClick={() => { if (scrive) { setModifica(o.id); setTesto(o.valore_attuale == null ? "" : String(o.valore_attuale).replace(".", ",")); } }}
                  style={{ fontSize: 28, fontWeight: 500, letterSpacing: -0.6, cursor: scrive ? "pointer" : "default", borderBottom: scrive ? `1.5px dashed ${scuro ? "rgba(255,255,255,.35)" : C.line}` : "none" }}>{fmt(o.valore_attuale, o.unita)}</span>
              )}
              <span style={{ fontSize: 13.5, color: sub }}> / {fmt(o.valore_obiettivo, o.unita)}{o.unita && o.unita !== "€" ? " " + o.unita : ""}</span>
              <div style={{ height: 4, background: scuro ? "rgba(255,255,255,.15)" : C.soft, borderRadius: 4, marginTop: 10, overflow: "hidden" }}><div style={{ width: pct + "%", height: "100%", background: fg, borderRadius: 4 }} /></div>
              <div style={{ fontSize: 11.5, color: sub, marginTop: 7 }}><span style={{ color: fg }}>Scadenza:</span> {o.scadenza ? `${data(o.scadenza)}${!fatto && giorni >= 0 ? ` · tra ${giorni} giorni` : ""}${!fatto && giorni < 0 ? " · scaduto" : ""}` : "—"}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
