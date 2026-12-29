import React, { useLayoutEffect, useRef, useState } from "react";
import { C, Vuoto, Anello, LogoAz } from "./ui";

// ─────────────────────────────────────────── ORGANIGRAMMA PER REPARTI
// In alto chi guida, sotto una colonna per reparto. Le schede restano sempre a grandezza leggibile:
// se lo spazio non basta (telefono) i reparti si impilano e si aprono con un tocco.
const LINEA = "#c3bbb2", FASE = { 1: "Subito", 2: "1–3 anni", 3: "3–5 anni" };
const COL = 196; // larghezza minima di una colonna
const iniziali = (n) => n.trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase();

export function SchedaRuolo({ p, onApri, capo, style }) {
  const vuota = !p.nome;
  return (
    <button onClick={() => onApri(p)} title={(p.compiti || "").split("\n")[0]} style={{
      display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left", borderRadius: 16, padding: capo ? "11px 14px" : "9px 11px", color: capo ? "#fff" : C.text,
      background: capo ? C.text : vuota ? "rgba(255,255,255,.4)" : "#fff", border: vuota ? "1.4px dashed #b5aca3" : `1.4px solid ${capo ? C.text : "#fff"}`,
      boxShadow: vuota ? "none" : "0 4px 14px rgba(70,45,20,.09)", ...style }}>
      <span style={{ width: 32, height: 32, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: vuota ? 17 : 11.5, fontWeight: vuota ? 400 : 650,
        background: capo ? "rgba(255,255,255,.16)" : vuota ? "transparent" : C.text, color: vuota ? "#776f68" : "#fff", border: vuota ? "1.4px dashed #b5aca3" : "none" }}>{vuota ? "+" : iniziali(p.nome)}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: capo ? 14.5 : 13, fontWeight: 600, lineHeight: 1.25, overflowWrap: "anywhere" }}>{vuota ? p.ruolo : p.nome}</span>
        <span style={{ display: "block", fontSize: 11.5, lineHeight: 1.3, marginTop: 2, color: capo ? "rgba(255,255,255,.72)" : vuota ? "#776f68" : C.slate }}>{vuota ? `Da coprire${FASE[p.fase] ? " · " + FASE[p.fase].toLowerCase() : ""}` : p.ruolo}</span>
      </span>
      {vuota && p.priorita ? <span title={`Da cercare: numero ${p.priorita}`} style={{ flexShrink: 0, minWidth: 21, height: 21, padding: "0 5px", borderRadius: 999, background: C.red, color: "#fff", fontSize: 11, fontWeight: 650, display: "flex", alignItems: "center", justifyContent: "center" }}>{p.priorita}</span> : null}
    </button>
  );
}

const Giu = ({ h = 18 }) => <div style={{ width: 1.5, height: h, background: LINEA, margin: "0 auto" }} />;

// Colonne affiancate collegate da una linea orizzontale; quote = quanto è larga ogni colonna
function Affianca({ colonne, quote, pad = 7 }) {
  const n = colonne.length;
  return (
    <div style={{ display: "flex", alignItems: "flex-start" }}>
      {colonne.map((c, i) => (
        <div key={i} style={{ flex: `${quote ? quote[i] : 1} 1 0`, minWidth: 0, position: "relative", padding: `0 ${pad}px` }}>
          {n > 1 && <div style={{ position: "absolute", top: 0, height: 1.5, background: LINEA, left: i === 0 ? "50%" : 0, right: i === n - 1 ? "50%" : 0 }} />}
          <Giu h={16} />{c}
        </div>
      ))}
    </div>
  );
}

export function OrgReparti({ pers, onApri }) {
  const box = useRef(null);
  const [largo, setLargo] = useState(0);
  const [toccati, setToccati] = useState({});
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const misura = () => setLargo(el.clientWidth);
    misura(); const o = new ResizeObserver(misura); o.observe(el); return () => o.disconnect();
  }, []);

  const ids = new Set(pers.map((p) => p.id));
  const figli = (id) => pers.filter((p) => p.responsabile_id === id);
  const radici = pers.filter((p) => !p.responsabile_id || !ids.has(p.responsabile_id));
  const sotto = (p) => figli(p.id).flatMap((f) => [f, ...sotto(f)]);

  // elenco con la linea a sinistra: ogni scheda ha il suo gancio, così si vede chi risponde a chi
  const Elenco = ({ lista }) => (
    <div style={{ paddingLeft: 16 }}>
      {lista.map((f, i) => (
        <div key={f.id} style={{ position: "relative", paddingTop: 8 }}>
          {i < lista.length - 1 && <div style={{ position: "absolute", left: -8, top: 0, bottom: 0, width: 1.5, background: LINEA }} />}
          <div style={{ position: "absolute", left: -8, top: 0, width: 8, height: 34, borderLeft: `1.5px solid ${LINEA}`, borderBottom: `1.5px solid ${LINEA}`, borderBottomLeftRadius: 8 }} />
          <SchedaRuolo p={f} onApri={onApri} />
          {figli(f.id).length > 0 && Elenco({ lista: figli(f.id) })}
        </div>
      ))}
    </div>
  );

  const Reparto = ({ p, doppia, impilato }) => {
    const aperto = toccati[p.id] ?? !impilato;
    const tutti = sotto(p), coperti = tutti.filter((x) => x.nome).length;
    const lista = figli(p.id);
    // reparto grande: i ruoli si dividono in due colonne di altezza simile
    let taglio = lista.length;
    if (doppia) { let somma = 0; const meta = tutti.length / 2; taglio = 0; while (taglio < lista.length - 1 && somma < meta) somma += 1 + sotto(lista[taglio++]).length; }
    return (
      <div>
        <div style={doppia ? { maxWidth: 250, margin: "0 auto" } : undefined}>
          <SchedaRuolo p={p} onApri={onApri} style={{ borderRadius: "16px 16px 0 0", borderBottom: "none" }} />
          <button aria-expanded={aperto} onClick={() => setToccati((t) => ({ ...t, [p.id]: !aperto }))} style={{ display: "flex", width: "100%", alignItems: "center", gap: 9, border: "none", borderRadius: "0 0 16px 16px", background: "#e4dcd3", color: C.slate, padding: impilato ? "12px 13px" : "7px 12px", fontSize: 11.5, fontWeight: 550 }}>
            <span style={{ flex: 1, height: 4, borderRadius: 4, background: "rgba(255,255,255,.85)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${(coperti / tutti.length) * 100}%`, background: C.text, borderRadius: 4 }} /></span>
            <span style={{ whiteSpace: "nowrap" }}>{coperti} su {tutti.length} coperti</span>
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ transform: aperto ? "rotate(180deg)" : "none" }}><path d="M2 4l4 4 4-4" /></svg>
          </button>
        </div>
        {aperto && (doppia ? <><Giu h={14} /><Affianca pad={5} colonne={[lista.slice(0, taglio), lista.slice(taglio)].map((l) => GruppoPari({ lista: l }))} /></> : Elenco({ lista }))}
      </div>
    );
  };
  // ruoli pari livello appesi alla stessa linea
  const GruppoPari = ({ lista }) => (
    <div style={{ position: "relative" }}>
      <div style={{ position: "absolute", left: 7.5, top: 0, right: "50%", height: 1.5, background: LINEA }} />
      {Elenco({ lista })}
    </div>
  );

  const Albero = ({ p, primo }) => {
    const ch = figli(p.id), rami = ch.filter((f) => figli(f.id).length), foglie = ch.filter((f) => !figli(f.id).length);
    const testa = <div style={{ maxWidth: 280, margin: "0 auto" }}><SchedaRuolo p={p} onApri={onApri} capo={primo && !!p.nome} /></div>;
    if (!ch.length) return testa;
    // un solo reparto sotto: si continua in verticale, con lo staff di fianco
    if (rami.length === 1 && foglie.length <= 3) return (
      <div>{testa}<Giu />
        {foglie.length > 0 && <>
          <div style={{ border: `1.5px solid ${LINEA}`, borderRadius: 20, padding: "10px 12px 12px", maxWidth: foglie.length > 1 ? 480 : 270, margin: "0 auto" }}>
            <div style={{ fontSize: 11.5, color: "#776f68", marginBottom: 8, textAlign: "center" }}>In staff a {p.nome || p.ruolo}</div>
            <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${largo < 500 ? 200 : 180}px, 1fr))`, gap: 8 }}>{foglie.map((f) => <SchedaRuolo key={f.id} p={f} onApri={onApri} />)}</div>
          </div><Giu /></>}
        {Albero({ p: rami[0] })}
      </div>
    );
    const grande = (f) => sotto(f).length > 9;
    const quote = [...rami.map((f) => (grande(f) ? 2 : 1)), ...(rami.length ? (foglie.length ? [1] : []) : foglie.map(() => 1))];
    const spazio = quote.reduce((a, b) => a + b, 0) * COL <= largo;
    if (!spazio) return (
      <div>{testa}<Giu />
        <div style={{ display: "grid", gap: 10 }}>
          {rami.map((f) => <div key={f.id}>{Reparto({ p: f, impilato: true })}</div>)}
          {foglie.map((f) => <SchedaRuolo key={f.id} p={f} onApri={onApri} />)}
        </div>
      </div>
    );
    return (
      <div>{testa}<Giu />
        <div style={{ maxWidth: quote.reduce((a, b) => a + b, 0) * 270, margin: "0 auto" }}>
          <Affianca quote={quote} colonne={[
            ...rami.map((f) => Reparto({ p: f, doppia: grande(f) })),
            ...(rami.length ? (foglie.length === 1 ? [<SchedaRuolo key="f" p={foglie[0]} onApri={onApri} />] : foglie.length ? [GruppoPari({ lista: foglie })] : []) : foglie.map((f) => <SchedaRuolo key={f.id} p={f} onApri={onApri} />)),
          ]} />
        </div>
      </div>
    );
  };

  return (
    <div style={{ background: "rgba(255,255,255,.45)", borderRadius: 26, padding: largo && largo < 500 ? "18px 12px" : "24px 16px" }}>
      {/* funzioni chiamate direttamente, non come componenti: così le schede non si ricreano a ogni tocco */}
      <div ref={box} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 28 }}>
        {radici.length === 0 ? <Vuoto>Organigramma vuoto.</Vuoto> : largo > 0 && radici.map((p) => <div key={p.id}>{Albero({ p, primo: true })}</div>)}
      </div>
    </div>
  );
}

// Riga di riepilogo sopra il diagramma
export function RiepilogoOrg({ a, titolo, pers, onVuote }) {
  const coperti = pers.filter((p) => p.nome).length, vuoti = pers.length - coperti, subito = pers.filter((p) => !p.nome && p.fase === 1).length;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, background: C.card, borderRadius: 22, padding: "14px 18px", marginBottom: 12 }}>
      {a && <LogoAz a={a} size={40} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 18, fontWeight: 650, letterSpacing: -0.3 }}>{titolo}</div>
        <div style={{ fontSize: 13, color: C.slate, marginTop: 3, lineHeight: 1.4 }}>{coperti} coperti · <span onClick={onVuote} style={{ cursor: onVuote ? "pointer" : "default", textDecoration: onVuote ? "underline" : "none", textUnderlineOffset: 3 }}>{vuoti} da coprire</span>{subito > 0 && <> · <b style={{ color: C.red, fontWeight: 600, whiteSpace: "nowrap" }}>{subito} subito</b></>}</div>
      </div>
      <Anello pct={pers.length ? (coperti / pers.length) * 100 : 0} size={50} spessore={4} colore={C.text} fondo="rgba(0,0,0,.1)" />
    </div>
  );
}

// Tutto il gruppo: chi guida in alto, poi una scheda per azienda con un pallino per ogni ruolo
export function OrgAziende({ cima, colonne, onApri, onAzienda }) {
  return (
    <div style={{ background: "rgba(255,255,255,.45)", borderRadius: 26, padding: "22px 14px 16px" }}>
      {cima.map((p, i) => <div key={p.id} style={{ maxWidth: 280, margin: "0 auto" }}>{i > 0 && <Giu />}<SchedaRuolo p={p} onApri={onApri} capo={!!p.nome} /></div>)}
      <Giu h={22} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 12 }}>
        {colonne.map(({ a, titolo, pers }) => {
          const ids = new Set(pers.map((p) => p.id)), coperti = pers.filter((p) => p.nome).length;
          const capo = pers.find((p) => !p.responsabile_id || !ids.has(p.responsabile_id));
          const prossimo = pers.filter((p) => !p.nome && p.priorita).sort((x, y) => x.priorita - y.priorita)[0];
          return (
            <button key={a.id} onClick={() => onAzienda(a)} style={{ textAlign: "left", border: "none", background: "#fff", color: C.text, borderRadius: 20, padding: 16, boxShadow: "0 4px 14px rgba(70,45,20,.09)", display: "flex", flexDirection: "column", gap: 12 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 10, width: "100%" }}>
                <LogoAz a={a} size={34} />
                <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 15, fontWeight: 650 }}>{titolo}</span>
                  <span style={{ display: "block", fontSize: 12, color: "#776f68", marginTop: 1 }}>{capo?.nome ? `Guida ${capo.nome}` : "Guida da trovare"}</span></span>
                <svg width="13" height="13" viewBox="0 0 12 12" fill="none" stroke={C.grey} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 2l4 4-4 4" /></svg>
              </span>
              <span style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>{[...pers].sort((x, y) => !!y.nome - !!x.nome).map((p) => <span key={p.id} style={{ width: 11, height: 11, borderRadius: "50%", background: p.nome ? C.text : "transparent", border: `1.4px solid ${p.nome ? C.text : "#b5aca3"}` }} />)}</span>
              <span style={{ fontSize: 12.5, color: C.slate, lineHeight: 1.45 }}>{coperti} su {pers.length} coperti{prossimo && <span style={{ display: "block" }}>Prossimo da cercare: <b style={{ fontWeight: 600 }}>{prossimo.ruolo}</b></span>}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
