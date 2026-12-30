import React, { useState } from "react";
import { supabase } from "./supabase";
import { C, Btn, Card, Field, Modal, Label, Anello, oggi, data, lunedi } from "./ui";

// Salute: peso, obiettivo fisico e scheda di palestra (stessa scheda messa su Google Calendar, Lun–Ven alle 4:30).
export const SCHEDA = [
  { g: 1, nome: "Parte alta A", es: ["Panca piana manubri – 3×8-10", "Lat machine presa larga – 3×10", "Lento avanti manubri seduto – 3×10", "Rematore manubrio a un braccio – 3×10", "Curl bicipiti manubri – 2×12", "Push-down tricipiti al cavo – 2×12"] },
  { g: 2, nome: "Gambe A", es: ["Goblet squat – 3×8-10", "Stacco rumeno con manubri – 3×10", "Affondi indietro – 2×10 per gamba", "Leg curl – 2×12", "Polpacci in piedi – 3×15", "Plank – 3×30\""] },
  { g: 3, nome: "Total body + cardio", es: ["Leg press – 3×12", "Piegamenti a terra – 3 serie al massimo", "Pulley basso – 3×12", "Alzate laterali – 3×15", "Tapis roulant in salita – 20'"] },
  { g: 4, nome: "Parte alta B", es: ["Panca inclinata manubri – 3×10", "Trazioni assistite – 3×6-8", "Chest press – 2×12", "Pulley alto presa stretta – 3×12", "Alzate laterali – 3×15", "Curl a martello – 2×12", "French press manubrio – 2×12"] },
  { g: 5, nome: "Gambe B", es: ["Leg press – 3×10", "Hip thrust – 3×10", "Leg extension – 2×12", "Affondi camminati – 2×10 per gamba", "Polpacci seduto – 3×15", "Crunch – 3×15"] },
];
const GIORNI = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
const kg = (n) => n == null ? "—" : Number(n).toLocaleString("it-IT", { maximumFractionDigits: 1 }) + " kg";
const piu = (d, n) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

export function Salute({ ctx }) {
  const { d } = ctx;
  const sal = (d.vita_salute || [])[0] || {};
  const pesi = [...(d.vita_peso || [])].sort((a, b) => a.giorno.localeCompare(b.giorno));
  const allen = d.vita_allenamenti || [];
  const ultimo = pesi[pesi.length - 1];
  const partenza = sal.peso_partenza ?? pesi[0]?.kg;
  const diff = ultimo && partenza != null ? Number(ultimo.kg) - Number(partenza) : null;
  const [modPeso, setModPeso] = useState(false);
  const [modOb, setModOb] = useState(false);
  const [aperto, setAperto] = useState(null);

  const oggiStr = oggi();
  const dow = new Date(oggiStr + "T12:00:00").getDay();
  const lun = lunedi(new Date(oggiStr + "T12:00:00"));
  const settimana = SCHEDA.map((s) => ({ ...s, giorno: piu(lun, s.g - 1) }));
  const fattoIl = (g) => allen.find((a) => a.giorno === g);
  const fatti = settimana.filter((s) => fattoIl(s.giorno)).length;
  const diOggi = SCHEDA.find((s) => s.g === dow);
  const totale = allen.length;

  async function segna(s, si) {
    const { error } = si
      ? await supabase.from("gs_vita_allenamenti").insert({ giorno: s.giorno, scheda: s.nome })
      : await supabase.from("gs_vita_allenamenti").delete().eq("giorno", s.giorno);
    if (error) return alert("Non salvato: " + error.message);
    ctx.ricarica();
  }

  // grafico peso: ultime 20 pesate
  const ult = pesi.slice(-20);
  const min = Math.min(...ult.map((p) => +p.kg), sal.peso_obiettivo ?? Infinity) - 1, max = Math.max(...ult.map((p) => +p.kg), sal.peso_obiettivo ?? -Infinity) + 1;
  const W = 300, H = 110;
  const px = (i) => 10 + (i * (W - 20)) / Math.max(1, ult.length - 1), py = (v) => H - 10 - ((v - min) / (max - min || 1)) * (H - 20);

  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: ctx.mobile ? "1fr" : "1.2fr 1fr", gap: 16, marginTop: 14 }}>
        <div style={{ background: C.dark, color: "#fff", borderRadius: 24, padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 16, fontWeight: 500 }}>Il mio corpo</div>
            <span style={{ fontSize: 12, color: "rgba(255,255,255,.6)" }}>{ultimo ? `pesato il ${data(ultimo.giorno)}` : ""}</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 14 }}>
            <span style={{ fontSize: ctx.mobile ? 38 : 46, fontWeight: 500, letterSpacing: -1 }}>{ultimo ? Number(ultimo.kg).toLocaleString("it-IT", { maximumFractionDigits: 1 }) : "—"}</span>
            <span style={{ fontSize: 15, color: "rgba(255,255,255,.7)" }}>kg</span>
            {diff != null && pesi.length > 1 && <span style={{ fontSize: 13, color: "rgba(255,255,255,.7)" }}>{diff >= 0 ? "+" : ""}{diff.toLocaleString("it-IT", { maximumFractionDigits: 1 })} kg dall'inizio</span>}
          </div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,.6)", marginTop: 10 }}>Obiettivo</div>
          <div style={{ fontSize: 18, fontWeight: 500, marginTop: 2 }}>{sal.obiettivo || "—"}{sal.peso_obiettivo ? ` · ${kg(sal.peso_obiettivo)}` : ""}</div>
          {ult.length > 1 && <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: H, marginTop: 12 }}>
            {sal.peso_obiettivo && <line x1="0" x2={W} y1={py(+sal.peso_obiettivo)} y2={py(+sal.peso_obiettivo)} stroke={C.red} strokeDasharray="3 4" />}
            <polyline points={ult.map((p, i) => `${px(i)},${py(+p.kg)}`).join(" ")} fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
            {ult.map((p, i) => <circle key={p.id} cx={px(i)} cy={py(+p.kg)} r="2.5" fill="#fff" />)}
          </svg>}
          <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
            <button onClick={() => setModPeso(true)} style={{ border: "none", borderRadius: 999, background: "#fff", color: C.nero, fontSize: 14, fontWeight: 600, padding: "10px 18px" }}>+ Peso di oggi</button>
            <button onClick={() => setModOb(true)} style={{ border: "1px solid rgba(255,255,255,.35)", borderRadius: 999, background: "transparent", color: "#fff", fontSize: 14, padding: "10px 18px" }}>Modifica obiettivo</button>
          </div>
        </div>

        <Card style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Anello pct={(fatti / 5) * 100} size={78} spessore={5} colore={C.red} fondo={C.line} testo={`${fatti}/5`} />
            <div>
              <div style={{ fontSize: 18, fontWeight: 600 }}>Allenamenti della settimana</div>
              <div style={{ fontSize: 13, color: C.grey, marginTop: 4 }}>Lun–Ven alle 4:30 · {totale} {totale === 1 ? "allenamento" : "allenamenti"} in tutto</div>
            </div>
          </div>
          <div style={{ fontSize: 14, color: C.slate, lineHeight: 1.5 }}>
            {diOggi ? <>Oggi: <b>{diOggi.nome}</b>{fattoIl(piu(lun, diOggi.g - 1)) ? " — fatto ✓" : ""}</> : "Oggi riposo: cammina, dormi e mangia bene."}
          </div>
          <div style={{ fontSize: 12.5, color: C.grey, lineHeight: 1.5 }}>Regola: quando chiudi tutte le serie al numero massimo di ripetizioni, la volta dopo aumenta il peso. Prima la tecnica, poi il carico.</div>
        </Card>
      </div>

      <div style={{ fontSize: 18, fontWeight: 600, margin: "24px 2px 12px" }}>La scheda</div>
      <Card style={{ padding: "6px 16px" }}>
        {settimana.map((s) => { const ok = !!fattoIl(s.giorno), oggiE = s.g === dow;
          return (
            <div key={s.g} style={{ borderBottom: `1px solid ${C.soft}`, padding: "10px 0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span onClick={() => segna(s, !ok)} style={{ width: 22, height: 22, borderRadius: 6, flexShrink: 0, cursor: "pointer", border: ok ? "none" : `1.5px solid ${C.line}`, background: ok ? C.text : "transparent", color: C.su, fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>{ok ? "✓" : ""}</span>
                <span style={{ width: 34, fontSize: 12.5, color: oggiE ? C.red : C.grey, fontWeight: oggiE ? 700 : 400 }}>{GIORNI[s.g]}</span>
                <span onClick={() => setAperto(aperto === s.g ? null : s.g)} style={{ flex: 1, fontSize: 14.5, fontWeight: oggiE ? 600 : 500, cursor: "pointer", color: ok ? C.grey : C.text }}>{s.nome}</span>
                <span onClick={() => setAperto(aperto === s.g ? null : s.g)} style={{ fontSize: 12, color: C.grey, cursor: "pointer" }}>{aperto === s.g ? "chiudi" : "esercizi"}</span>
              </div>
              {aperto === s.g && <ol style={{ margin: "10px 0 4px 46px", padding: 0, fontSize: 13.5, color: C.slate, lineHeight: 1.7 }}>{s.es.map((e) => <li key={e}>{e}</li>)}</ol>}
            </div>
          ); })}
        <div style={{ fontSize: 12, color: C.grey, padding: "10px 0" }}>Sab e Dom riposo. Recupero 90" tra le serie, riscaldamento 5' prima.</div>
      </Card>

      {pesi.length > 0 && <>
        <div style={{ fontSize: 18, fontWeight: 600, margin: "24px 2px 12px" }}>Storico del peso</div>
        <Card style={{ padding: "6px 16px" }}>
          {[...pesi].reverse().slice(0, 12).map((p) => (
            <div key={p.id} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: `1px solid ${C.soft}`, fontSize: 14 }}>
              <span style={{ color: C.slate }}>{data(p.giorno)}</span><span style={{ fontWeight: 600 }}>{kg(p.kg)}</span>
            </div>))}
        </Card>
      </>}

      {modPeso && <ModPeso ctx={ctx} onClose={() => setModPeso(false)} />}
      {modOb && <ModObiettivo ctx={ctx} sal={sal} onClose={() => setModOb(false)} />}
    </>
  );
}

function ModPeso({ ctx, onClose }) {
  const [giorno, setGiorno] = useState(oggi());
  const [v, setV] = useState("");
  const salva = async () => {
    const n = Number(String(v).replace(",", "."));
    if (!n) return alert("Scrivi il peso in kg");
    await supabase.from("gs_vita_peso").delete().eq("giorno", giorno);
    const { error } = await supabase.from("gs_vita_peso").insert({ giorno, kg: n });
    if (error) return alert("Non salvato: " + error.message);
    await ctx.ricarica(); onClose();
  };
  return (
    <Modal title="Peso" onClose={onClose}>
      <div style={{ display: "grid", gap: 12 }}>
        <Field label="Giorno" type="date" value={giorno} onChange={setGiorno} />
        <Field label="Kg" value={v} onChange={setV} placeholder="72,2" hint="Meglio pesarsi la mattina, appena sveglio, sempre nelle stesse condizioni." />
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}><Btn variant="soft" onClick={onClose}>Annulla</Btn><Btn onClick={salva}>Salva</Btn></div>
    </Modal>
  );
}

function ModObiettivo({ ctx, sal, onClose }) {
  const [ob, setOb] = useState(sal.obiettivo || "");
  const [po, setPo] = useState(sal.peso_obiettivo ?? "");
  const [pp, setPp] = useState(sal.peso_partenza ?? "");
  const n = (x) => x === "" || x == null ? null : Number(String(x).replace(",", "."));
  const salva = async () => {
    const riga = { obiettivo: ob, peso_obiettivo: n(po), peso_partenza: n(pp) };
    const { error } = sal.id ? await supabase.from("gs_vita_salute").update(riga).eq("id", sal.id) : await supabase.from("gs_vita_salute").insert(riga);
    if (error) return alert("Non salvato: " + error.message);
    await ctx.ricarica(); onClose();
  };
  return (
    <Modal title="Obiettivo fisico" onClose={onClose}>
      <div style={{ display: "grid", gap: 12 }}>
        <Field label="Obiettivo" value={ob} onChange={setOb} />
        <Field label="Peso di partenza (kg)" value={pp} onChange={setPp} />
        <Field label="Peso obiettivo (kg, facoltativo)" value={po} onChange={setPo} hint="Appare come linea rossa sul grafico." />
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}><Btn variant="soft" onClick={onClose}>Annulla</Btn><Btn onClick={salva}>Salva</Btn></div>
    </Modal>
  );
}
