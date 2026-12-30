import React from "react";
import { C, Field, etichetta } from "./ui";
import { GG, piu, mezzogiorno } from "./vitadati";

// "Si ripete": Mai, ogni giorno, lun-ven, giorni scelti (anche una settimana sì e una no), ogni mese, con o senza fine.
// v = null vuol dire "mai"; g = giorno da cui si parte
const FERIALI = [1, 2, 3, 4, 5];
export function Ripeti({ v, g, on, senzaMai }) {
  const dow = mezzogiorno(g).getDay(), nGiorno = Number(g.slice(8));
  const fer = v?.ogni === "settimana" && !v.scelti && !(v.passo > 1) && String(v.giorni) === String(FERIALI);
  const tieni = { ...(v?.dal && { dal: v.dal }), ...(v?.al && { al: v.al }), ...(v?.salta && { salta: v.salta }) };
  const scelte = [
    ...(senzaMai ? [] : [["Mai", !v, () => null]]),
    ["Ogni giorno", v?.ogni === "giorno", () => ({ ogni: "giorno", ...tieni })],
    ["Lun–ven", fer, () => ({ ogni: "settimana", giorni: FERIALI, ...tieni })],
    ["Giorni scelti", v?.ogni === "settimana" && !fer, () => ({ ogni: "settimana", giorni: fer ? FERIALI : v?.giorni || [dow], scelti: true, ...tieni })],
    ["Ogni mese", v?.ogni === "mese", () => ({ ogni: "mese", giorno: v?.giorno || nGiorno, ...tieni })],
  ];
  const chip = (s) => ({ border: 0, borderRadius: 999, padding: "10px 14px", minHeight: 40, fontSize: 13.5, fontWeight: 550, background: s ? C.text : C.soft, color: s ? C.su : C.text });
  const cambiaG = (n) => { const l = v.giorni.includes(n) ? v.giorni.filter((x) => x !== n) : [...v.giorni, n].sort(); if (l.length) on({ ...v, giorni: l, scelti: true }); };
  const riga = { display: "flex", flexWrap: "wrap", gap: 6 };
  return <div role="group" aria-label="Si ripete" style={{ display: "grid", gap: 10 }}>
    <div><span style={etichetta}>Si ripete</span><div style={riga}>{scelte.map(([n, s, f]) => <button key={n} type="button" aria-pressed={!!s} onClick={() => !s && on(f())} style={chip(s)}>{n}</button>)}</div></div>
    {v?.ogni === "settimana" && !fer && <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,minmax(0,1fr))", gap: 4 }}>{[1, 2, 3, 4, 5, 6, 0].map((n) => <button key={n} type="button" aria-pressed={v.giorni.includes(n)} onClick={() => cambiaG(n)} style={{ ...chip(v.giorni.includes(n)), padding: 0, minHeight: 44 }}>{GG[n]}</button>)}</div>
      <div style={riga}>{[[1, "Tutte le settimane"], [2, "Una sì e una no"]].map(([p, n]) => <button key={p} type="button" aria-pressed={(v.passo || 1) === p} onClick={() => on({ ...v, passo: p, scelti: true })} style={chip((v.passo || 1) === p)}>{n}</button>)}</div>
    </>}
    {v?.ogni === "mese" && <Field label="Il giorno del mese" value={v.giorno} onChange={(x) => on({ ...v, giorno: Number(x) })} options={Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: i === 30 ? "31 (o l’ultimo del mese)" : String(i + 1) }))} />}
    {v && <div style={{ ...riga, alignItems: "center" }}>
      <button type="button" aria-pressed={!v.al} onClick={() => { const { al, ...r } = v; on(r); }} style={chip(!v.al)}>Senza fine</button>
      <button type="button" aria-pressed={!!v.al} onClick={() => !v.al && on({ ...v, al: piu(g, 30) })} style={chip(!!v.al)}>Fino al…</button>
      {v.al && <Field type="date" value={v.al} onChange={(x) => x && on({ ...v, al: x })} style={{ flex: "1 1 150px" }} />}
    </div>}
  </div>;
}
