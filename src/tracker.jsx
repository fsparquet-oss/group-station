import React, { useState, useEffect } from "react";
import { supabase } from "./supabase";
import { C, Card, Label, oggi, data } from "./ui";

// Habit Tracker (30 nov. 2026): anno a puntini, mese con una riga per abitudine, momento del giorno, numeri nel tempo.
// Usa le stesse spunte di "Abitudini" (gs_vita_valori); il momento del giorno sta in gs_vita_giorni.
const ds = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const piu = (g, n) => { const x = new Date(g + "T12:00:00"); x.setDate(x.getDate() + n); return ds(x); };
const MESI = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];
const ROSSO_CHIARO = "rgba(140,11,15,.32)", VUOTO = "rgba(0,0,0,.09)", FUTURO = "rgba(0,0,0,.035)";

// Un'abitudine è fatta se spuntata, o se il numero arriva all'obiettivo (senza obiettivo basta scriverlo)
function fattaIl(a, v) {
  if (!v) return 0;
  if (a.tipo === "check") return v.fatto ? 1 : 0;
  if (v.valore == null) return 0;
  if (!a.obiettivo) return 1;
  return Math.min(1, Number(v.valore) / Number(a.obiettivo));
}
function usaIndice(valori) {
  const m = new Map();
  valori.forEach((v) => m.set(v.abitudine_id + "|" + v.giorno, v));
  return (a, g) => m.get(a.id + "|" + g);
}

export function HabitTracker({ ctx, abitudini }) {
  const { d, giorno, setGiorno } = ctx;
  const val = usaIndice(d.vita_valori);
  const oggiS = oggi();
  const primo = d.vita_valori.reduce((m, v) => (v.giorno < m ? v.giorno : m), oggiS);
  const perc = (g) => abitudini.length ? abitudini.reduce((s, a) => s + fattaIl(a, val(a, g)), 0) / abitudini.length : 0;
  const colore = (g) => g > oggiS ? FUTURO : g < primo ? VUOTO : (() => { const p = perc(g); return p >= 0.999 ? C.red : p > 0 ? ROSSO_CHIARO : VUOTO; })();

  // giorni di fila sopra l'80% (oggi conta solo se già sopra)
  let fila = 0; for (let g = perc(oggiS) >= 0.8 ? oggiS : piu(oggiS, -1); g >= primo && perc(g) >= 0.8; g = piu(g, -1)) fila++;

  const [anno, setAnno] = useState(Number(oggiS.slice(0, 4)));
  const [mese, setMese] = useState(oggiS.slice(0, 7));

  return (
    <div style={{ display: "grid", gap: 14, marginTop: 14 }}>
      <AnnoPuntini anno={anno} setAnno={setAnno} colore={colore} fila={fila} onGiorno={(g) => { setGiorno(g); setMese(g.slice(0, 7)); }} giorno={giorno} />
      <div style={{ display: "grid", gridTemplateColumns: ctx.mobile ? "1fr" : "1.4fr 1fr", gap: 14, alignItems: "start" }}>
        <Mese mese={mese} setMese={setMese} abitudini={abitudini} val={val} giorno={giorno} onGiorno={setGiorno} />
        <div style={{ display: "grid", gap: 14 }}>
          <MomentoGiorno ctx={ctx} storico />
          {abitudini.filter((a) => a.tipo === "numero").map((a) => <NumeroNelTempo key={a.id} a={a} val={val} />)}
        </div>
      </div>
    </div>
  );
}

function AnnoPuntini({ anno, setAnno, colore, fila, onGiorno, giorno }) {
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
        <div style={{ fontSize: 13, color: C.grey }}><span style={{ color: C.red, fontWeight: 600, fontSize: 18 }}>{fila}</span> {fila === 1 ? "giorno" : "giorni"} di fila</div>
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
        {[[C.red, "tutto fatto"], [ROSSO_CHIARO, "in parte"], [VUOTO, "niente"]].map(([c, t]) => <span key={t} style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: c }} />{t}</span>)}
      </div>
    </Card>
  );
}

function Mese({ mese, setMese, abitudini, val, giorno, onGiorno }) {
  const [y, m] = mese.split("-").map(Number);
  const nGiorni = new Date(y, m, 0).getDate();
  const giorni = Array.from({ length: nGiorni }, (_, i) => `${mese}-${String(i + 1).padStart(2, "0")}`);
  const oggiS = oggi();
  const passati = giorni.filter((g) => g <= oggiS);
  const tot = abitudini.length * passati.length;
  const fatto = tot ? abitudini.reduce((s, a) => s + passati.reduce((t, g) => t + fattaIl(a, val(a, g)), 0), 0) / tot : 0;
  const sposta = (n) => { const x = new Date(y, m - 1 + n, 15); setMese(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`); };
  const bt = { border: "none", background: "none", fontSize: 18, color: C.grey, padding: "0 6px", cursor: "pointer" };
  return (
    <Card style={{ padding: "18px 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
          <button style={bt} onClick={() => sposta(-1)} aria-label="Mese precedente">‹</button>
          <span style={{ fontSize: 18, fontWeight: 600, textTransform: "capitalize" }}>{new Date(y, m - 1, 15).toLocaleDateString("it-IT", { month: "long" })}</span>
          <button style={bt} onClick={() => sposta(1)} aria-label="Mese successivo">›</button>
        </div>
        <span style={{ fontSize: 13, color: C.grey }}>{passati.length ? `${Math.round(fatto * 100)}% fatto` : ""}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `minmax(78px, 110px) repeat(${nGiorni}, 1fr) 34px`, columnGap: 1, rowGap: 11, alignItems: "center" }}>
        <span />
        {giorni.map((g, i) => <span key={g} style={{ fontSize: 8.5, textAlign: "center", color: g === giorno ? C.text : C.grey, fontWeight: g === giorno ? 700 : 400 }}>{(i + 1) % 5 === 0 || i === 0 ? i + 1 : ""}</span>)}
        <span />
        {abitudini.map((a) => {
          const pa = passati.length ? passati.reduce((t, g) => t + fattaIl(a, val(a, g)), 0) / passati.length : 0;
          return (
            <React.Fragment key={a.id}>
              <span style={{ fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", paddingRight: 6 }}>{a.nome.replace(/\s*\(.*\)$/, "")}</span>
              {giorni.map((g) => {
                const f = g > oggiS ? null : fattaIl(a, val(a, g));
                return <span key={g} onClick={() => g <= oggiS && onGiorno(g)} style={{ width: 7, height: 7, justifySelf: "center", borderRadius: "50%", cursor: g <= oggiS ? "pointer" : "default",
                  background: f == null ? FUTURO : f >= 0.999 ? C.text : f > 0 ? "rgba(0,0,0,.35)" : VUOTO }} />;
              })}
              <span style={{ fontSize: 11, color: C.grey, textAlign: "right" }}>{passati.length ? Math.round(pa * 100) + "%" : ""}</span>
            </React.Fragment>
          );
        })}
      </div>
    </Card>
  );
}

// Una riga da scrivere la sera: il momento da ricordare
export function MomentoGiorno({ ctx, storico }) {
  const { giorno } = ctx;
  const righe = ctx.d.vita_giorni || [];
  const r = righe.find((x) => x.giorno === giorno);
  const [testo, setTesto] = useState(r?.momento || "");
  const [salvato, setSalvato] = useState(false);
  useEffect(() => { setTesto(r?.momento || ""); }, [giorno, r?.momento]);
  async function salva() {
    const t = testo.trim();
    if (t === (r?.momento || "")) return;
    const { error } = r ? await supabase.from("gs_vita_giorni").update({ momento: t || null }).eq("id", r.id)
                        : t ? await supabase.from("gs_vita_giorni").insert({ giorno, momento: t }) : { error: null };
    if (error) return alert("Non salvato: " + error.message);
    setSalvato(true); setTimeout(() => setSalvato(false), 1500);
    ctx.ricarica();
  }
  const passati = righe.filter((x) => x.momento && x.giorno !== giorno).sort((a, b) => b.giorno.localeCompare(a.giorno)).slice(0, 7);
  return (
    <Card style={{ padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <Label>Momento del giorno</Label>
        <span style={{ fontSize: 11.5, color: C.grey }}>{salvato ? "Salvato" : giorno === oggi() ? "oggi" : data(giorno)}</span>
      </div>
      <input value={testo} onChange={(e) => setTesto(e.target.value)} onBlur={salva} onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
        placeholder="Cosa ricordi di oggi?" style={{ width: "100%", boxSizing: "border-box", border: "none", borderBottom: `1px solid ${C.line}`, background: "transparent", padding: "10px 0", fontSize: 16, outline: "none", color: C.text, marginTop: 6 }} />
      {storico && passati.length > 0 && (
        <div style={{ marginTop: 12, display: "grid", gap: 7 }}>
          {passati.map((x) => (
            <div key={x.id} onClick={() => ctx.setGiorno(x.giorno)} style={{ display: "flex", gap: 10, fontSize: 13, color: C.slate, cursor: "pointer" }}>
              <span style={{ width: 22, color: C.grey, flexShrink: 0, textAlign: "right" }}>{Number(x.giorno.slice(8))}</span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.momento}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// Abitudini a numero: ultimi 30 giorni con la linea dell'obiettivo
function NumeroNelTempo({ a, val }) {
  const oggiS = oggi();
  const giorni = Array.from({ length: 30 }, (_, i) => piu(oggiS, i - 29));
  const v = giorni.map((g) => { const x = val(a, g); return x?.valore == null ? null : Number(x.valore); });
  const pieni = v.filter((x) => x != null);
  const media = pieni.length ? Math.round(pieni.reduce((s, x) => s + x, 0) / pieni.length) : null;
  const max = Math.max(Number(a.obiettivo || 0), ...pieni, 1) * 1.1;
  const W = 300, H = 70, X = (i) => (i / 29) * W, Y = (x) => H - 4 - (x / max) * (H - 8);
  const punti = v.map((x, i) => (x == null ? null : `${X(i)},${Y(x)}`)).filter(Boolean).join(" ");
  return (
    <Card style={{ padding: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <Label>{a.nome.replace(/\s*\(.*\)$/, "")} · {a.unita || ""}</Label>
        <span style={{ fontSize: 13 }}>{media != null ? <>media <b style={{ fontWeight: 600 }}>{media}</b>{a.obiettivo ? ` / ${Number(a.obiettivo)}` : ""}</> : <span style={{ color: C.grey }}>ancora niente</span>}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ width: "100%", height: H, marginTop: 10, overflow: "visible" }}>
        {a.obiettivo ? <line x1="0" x2={W} y1={Y(Number(a.obiettivo))} y2={Y(Number(a.obiettivo))} stroke={C.line} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" /> : null}
        {pieni.length > 1 && <polyline points={punti} fill="none" stroke={C.text} strokeWidth="1.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
        {pieni.length === 1 && v.map((x, i) => x != null && <circle key={i} cx={X(i)} cy={Y(x)} r="3" fill={C.text} />)}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: C.grey, marginTop: 4 }}><span>30 giorni fa</span><span>oggi</span></div>
    </Card>
  );
}
