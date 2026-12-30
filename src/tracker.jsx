import React from "react";
import { C, Card, data } from "./ui";

// Anno a puntini delle abitudini (sta nel Quaderno).
const ds = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const MESI = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];

export function AnnoPuntini({ anno, setAnno, colore, fila, onGiorno, giorno }) {
  // colonne = settimane (lunedì → domenica), come un calendario visto di lato
  const inizio = new Date(`${anno}-01-01T12:00:00`); inizio.setDate(inizio.getDate() - ((inizio.getDay() + 6) % 7));
  const settimane = [];
  for (let w = 0; w < 54; w++) {
    const col = [];
    for (let k = 0; k < 7; k++) { const x = new Date(inizio); x.setDate(x.getDate() + w * 7 + k); col.push(ds(x)); }
    if (w > 0 && col[0].slice(0, 4) > String(anno)) break;
    settimane.push(col);
  }
  // etichetta del mese sulla colonna dove compare il suo giorno 1
  const etichette = settimane.map((c) => { const uno = c.find((g) => g.slice(8) === "01" && g.slice(0, 4) === String(anno)); return uno ? MESI[Number(uno.slice(5, 7)) - 1] : ""; });
  const bt = { border: "none", background: "none", fontSize: 18, color: C.grey, padding: "0 6px", cursor: "pointer" };
  return (
    <Card style={{ padding: "18px 18px 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
          <button style={bt} onClick={() => setAnno(anno - 1)} aria-label="Anno precedente">‹</button>
          <span style={{ fontSize: 26, fontWeight: 500, letterSpacing: -0.6 }}>{anno}</span>
          <button style={bt} onClick={() => setAnno(anno + 1)} aria-label="Anno successivo">›</button>
        </div>
        <div style={{ fontSize: 13, color: C.grey }}><span style={{ color: C.red, fontWeight: 600, fontSize: 18 }}>{fila}</span> {fila === 1 ? "giornata vinta" : "giornate vinte"} di fila</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${settimane.length}, 1fr)`, gap: 2 }}>
        {etichette.map((e, i) => <span key={"e" + i} style={{ fontSize: 9, color: C.grey, whiteSpace: "nowrap", overflow: "visible", height: 12 }}>{e}</span>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${settimane.length}, 1fr)`, gridTemplateRows: "repeat(7, auto)", gridAutoFlow: "column", gap: 2, marginTop: 4 }}>
        {settimane.flatMap((col) => col.map((g) => {
          const fuori = g.slice(0, 4) !== String(anno);
          return <span key={g} title={data(g)} onClick={() => !fuori && onGiorno(g)} style={{ aspectRatio: "1", borderRadius: "50%", background: fuori ? "transparent" : colore(g), cursor: fuori ? "default" : "pointer", outline: g === giorno ? `1.5px solid ${C.text}` : "none", outlineOffset: 1 }} />;
        }))}
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 12, fontSize: 11.5, color: C.grey, flexWrap: "wrap" }}>
        {[[C.red, "giornata perfetta"], ["#d9a566", "vinta"], ["color-mix(in srgb, var(--red) 32%, transparent)", "in parte"], [C.soft, "niente"]].map(([c, t]) => <span key={t} style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: c }} />{t}</span>)}
      </div>
    </Card>
  );
}

