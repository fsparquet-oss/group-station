import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { euro, oggi } from "./ui";
import { PassoScomodo } from "./rituale";

// Plancia di "La mia vita" (16 dic. 2026): stile scuro nero/rosso preso dal reel scelto da Fabio.
// Dati: gs_vita_giorni (acqua, sonno, movimento, piano, cal_fatti, momento), gs_vita_impostazioni (ruota, libro, testa, ical_url),
// abitudini e buste come nel resto della pagina. Calendario: funzione gs-calendario che legge il link segreto iCal di Google.

const CSS = `
.pl{--card:#151213;--card2:#1d1718;--line:rgba(255,255,255,.08);--ink:#f3eeec;--mut:#9a8f8c;--red:#ff3b1f;--red2:#c4110c;--glow:rgba(255,59,31,.35);
 background:#0a0909 radial-gradient(900px 600px at 90% -10%,#5a0806 0,transparent 60%) no-repeat;color:var(--ink);border-radius:28px;padding:14px;margin-top:14px;font-family:Barlow,-apple-system,sans-serif}
.pl *{box-sizing:border-box;min-width:0}
.pl h2{font:700 14px Barlow,sans-serif;color:var(--mut);display:flex;align-items:center;gap:8px;margin:0 0 12px}
.pl h2 i{width:8px;height:8px;border-radius:50%;background:var(--red);box-shadow:0 0 10px var(--red);flex:none}
.pl h2 span{margin-left:auto;font-weight:500;font-size:12.5px}
.pl .big{font-family:"Barlow Condensed",sans-serif;font-weight:800;line-height:1}
.pl .grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));margin-top:12px}
.pl .card{background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:20px;padding:16px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
.pl .w2{grid-column:span 2}@media(max-width:660px){.pl .w2{grid-column:auto}}
.pl button,.pl a.b{font:600 14.5px Barlow,sans-serif;color:var(--ink);background:#2a2223;border:1px solid var(--line);border-radius:999px;min-height:42px;padding:0 15px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
.pl .hot{background:linear-gradient(180deg,#ff5a2a,var(--red2));border:0;box-shadow:0 0 16px var(--glow)}
.pl .pm{min-width:42px;padding:0}
.pl input,.pl textarea{font:16px Barlow,sans-serif;color:var(--ink);background:#0f0c0d;border:1px solid var(--line);border-radius:12px;padding:10px 12px;width:100%;outline:none}
.pl input:focus,.pl textarea:focus{border-color:var(--red)}
.pl .mut{color:var(--mut);font-size:13.5px}.pl .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pl .bar{height:6px;border-radius:9px;background:#2a2223;overflow:hidden}.pl .bar>div{height:100%;background:linear-gradient(90deg,var(--red2),#ff7a3a);box-shadow:0 0 12px var(--glow)}
.pl .ck{width:22px;height:22px;min-height:0;border-radius:50%;border:2px solid #5a4b4c;background:none;padding:0;flex:none}
.pl .ck.on{background:var(--red);border-color:var(--red);box-shadow:0 0 10px var(--glow)}
.pl .done{text-decoration:line-through;color:var(--mut)}
.pl .num{font:800 46px "Barlow Condensed",sans-serif;line-height:1}.pl .num small{font-size:19px;color:var(--mut)}
.pl .dots{display:flex;gap:4px}.pl .dots b{width:8px;height:8px;border-radius:50%;background:#3a3031}.pl .dots b.on{background:var(--red)}
.pl .chip{font-size:11px;padding:1px 7px;border-radius:999px;background:#241c1d;border:1px solid var(--line);color:var(--mut);margin-left:6px;white-space:nowrap}
.pl .ev{font-size:12px;line-height:1.25;background:#2a1414;border-left:3px solid var(--red);border-radius:6px;padding:4px 5px;margin-bottom:4px;overflow-wrap:anywhere}.pl .ev span{display:block;color:var(--mut);font-size:11px}
.pl .week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}.pl .week>div{background:#0f0c0d;border:1px solid var(--line);border-radius:12px;padding:8px 6px;min-height:110px}
.pl .week h3{margin:0 0 6px;font:700 12px Barlow;color:var(--mut)}.pl .week h3 b{display:block;font:800 21px "Barlow Condensed";color:var(--ink)}.pl .week .td h3 b{color:var(--red)}
@media(max-width:700px){.pl .week{grid-template-columns:1fr}.pl .week>div{min-height:0;display:grid;grid-template-columns:58px minmax(0,1fr);gap:8px}.pl .week h3 b{display:inline;font-size:18px;margin-left:4px}}
.pl input[type=range]{accent-color:var(--red);padding:0;border:0;background:none;height:30px}
`;

const AREE_RUOTA = ["Dio", "Moglie", "Famiglia", "Soldi", "Lavoro", "Corpo", "Crescita", "Svago"];
const GG = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"], RD = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const MESI = ["GEN", "FEB", "MAR", "APR", "MAG", "GIU", "LUG", "AGO", "SET", "OTT", "NOV", "DIC"];
const pad = (n) => String(n).padStart(2, "0");
const ds = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const piu = (g, n) => { const d = new Date(g + "T12:00:00"); d.setDate(d.getDate() + n); return ds(d); };
const fascia = (t) => { const h = parseInt(t, 10); return isNaN(h) ? "Quando capita" : h < 13 ? "Mattina" : h < 19 ? "Pomeriggio" : "Sera"; };

// "palestra lun mer ven 7" → evento; "chiamare Cris" → cosa da fare
function leggiRiga(l, base) {
  const w = l.split(/\s+/), lw = w.map((x) => x.toLowerCase());
  const giorni = []; let hh = null, mm = 0, salta = 0, numGiorno = null; const titolo = [];
  lw.forEach((t, j) => {
    const di = GG.indexOf(t.replace(/ì$/, "").slice(0, 3));
    if (/^(lun|mar|mer|gio|ven|sab|dom)(edì|edi|enica|ato)?$/.test(t) && di >= 0) giorni.push(di);
    else if (t === "oggi") salta = 0;
    else if (t === "domani") salta = 1;
    else if (t === "ogni" && lw[j + 1] === "giorno") giorni.push(0, 1, 2, 3, 4, 5, 6);
    else if (t === "giorno" && lw[j - 1] === "ogni") {}
    else if (/^(alle|ore|h)$/.test(t)) {}
    else if (/^\d{1,2}([:.]\d\d)?$/.test(t) && j === lw.length - 1) { const [a, b] = t.split(/[:.]/); hh = +a; mm = +(b || 0); }
    else if (/^\d{1,2}$/.test(t) && giorni.length && numGiorno == null) numGiorno = +t;
    else titolo.push(w[j]);
  });
  const evento = giorni.length || hh != null || /\b(oggi|domani)\b/i.test(l);
  if (!evento) return { tipo: "todo", testo: l };
  let d = new Date(base + "T12:00:00"); d.setDate(d.getDate() + salta);
  if (numGiorno) { const x = new Date(d); x.setDate(numGiorno); if (ds(x) < base) x.setMonth(x.getMonth() + 1); d = x; }
  else if (giorni.length) { while (!giorni.includes(d.getDay())) d.setDate(d.getDate() + 1); }
  const unici = [...new Set(giorni)], ripeti = unici.length > 1;
  const ora = hh ?? 9, k = ds(d);
  const st = `${k.replace(/-/g, "")}T${pad(ora)}${pad(mm)}00`, fine = `${k.replace(/-/g, "")}T${pad(Math.min(23, ora + 1))}${pad(mm)}00`;
  const tit = titolo.join(" ") || l;
  let url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(tit)}&dates=${st}/${fine}&ctz=Europe/Rome`;
  if (ripeti) url += "&recur=" + encodeURIComponent(`RRULE:FREQ=WEEKLY;BYDAY=${unici.map((x) => RD[x]).join(",")}`);
  const etichetta = (ripeti ? "ogni " + unici.map((x) => GG[x]).join(" ") : `${GG[d.getDay()]} ${d.getDate()}`) + ` alle ${pad(ora)}:${pad(mm)}`;
  return { tipo: "evento", testo: tit, k, t: `${pad(ora)}:${pad(mm)}`, url, etichetta };
}

function Anello({ p, r, w, size, testo, sotto }) {
  const c = 2 * Math.PI * r, s = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flex: "none" }}>
      <circle cx={s} cy={s} r={r} fill="none" stroke="#2a2223" strokeWidth={w} />
      <circle cx={s} cy={s} r={r} fill="none" stroke="#ff3b1f" strokeWidth={w} strokeLinecap="round" strokeDasharray={`${c * Math.min(1, p)} ${c}`} transform={`rotate(-90 ${s} ${s})`} style={{ filter: "drop-shadow(0 0 6px #ff3b1f)" }} />
      <text x={s} y={s + s * 0.12} textAnchor="middle" fill="#f3eeec" fontFamily="Barlow Condensed" fontWeight="800" fontSize={s * 0.52}>{testo}</text>
      <text x={s} y={s + s * 0.45} textAnchor="middle" fill="#9a8f8c" fontSize="11">{sotto}</text>
    </svg>
  );
}

export function Plancia({ ctx, abitudini }) {
  const { d, giorno } = ctx;
  const T = oggi();
  const riga = (d.vita_giorni || []).find((x) => x.giorno === giorno) || {};
  const imp = (d.vita_impostazioni || [])[0] || {};
  const [loc, setLoc] = useState({}); // valori del giorno mentre si salvano
  const R = { ...riga, ...loc };
  useEffect(() => setLoc({}), [giorno, riga.id]);

  async function giornoSalva(campi) {
    setLoc((x) => ({ ...x, ...campi }));
    const { error } = riga.id ? await supabase.from("gs_vita_giorni").update(campi).eq("id", riga.id) : await supabase.from("gs_vita_giorni").insert({ giorno, ...campi });
    if (error) return alert("Non salvato: " + error.message);
    if (!riga.id) ctx.ricarica();
  }
  const [impLoc, setImpLoc] = useState({});
  const I = { ...imp, ...impLoc };
  async function impSalva(campi) {
    setImpLoc((x) => ({ ...x, ...campi }));
    const { error } = imp.persona ? await supabase.from("gs_vita_impostazioni").update({ ...campi, updated_at: new Date().toISOString() }).eq("persona", imp.persona) : await supabase.from("gs_vita_impostazioni").insert(campi);
    if (error) return alert("Non salvato: " + error.message);
    if (!imp.persona) ctx.ricarica();
  }

  // --- calendario
  const [cal, setCal] = useState({ stato: "carico", eventi: [] });
  const caricaCal = async () => {
    setCal((c) => ({ ...c, stato: "carico" }));
    const { data, error } = await supabase.functions.invoke("gs-calendario", { body: { da: T, a: piu(T, 6) } });
    if (error || data?.errore) return setCal({ stato: data?.errore || "errore", eventi: [] });
    setCal({ stato: "ok", eventi: data.eventi || [], ora: new Date() });
  };
  useEffect(() => { caricaCal(); }, [I.ical_url]);

  // --- piano di oggi
  const piano = R.piano || [];
  const calFatti = R.cal_fatti || {};
  const voci = useMemo(() => cal.eventi.filter((e) => e.k === giorno).map((e) => ({ cal: e.id, t: e.t, x: e.x, d: !!calFatti[e.id] }))
    .concat(piano.map((p, i) => ({ ...p, i }))).sort((a, b) => (a.t || "99").localeCompare(b.t || "99")), [cal, piano, calFatti, giorno]);
  const spunta = (v) => v.cal ? giornoSalva({ cal_fatti: { ...calFatti, [v.cal]: !v.d } }) : giornoSalva({ piano: piano.map((p, i) => i === v.i ? { ...p, d: !p.d } : p) });
  const [nuova, setNuova] = useState("");
  const aggiungi = (testo) => {
    const m = testo.match(/(\d{1,2})(?:[:.](\d\d))?\s*$/);
    const t = m && +m[1] < 24 ? `${pad(+m[1])}:${m[2] || "00"}` : "";
    giornoSalva({ piano: [...piano, { t, x: (t ? testo.slice(0, m.index) : testo).trim() || testo, d: false }] });
  };
  const togli = (v) => giornoSalva({ piano: piano.filter((_, i) => i !== v.i) });

  // --- svuota la testa
  const [testa, setTesta] = useState(I.testa ?? "");
  useEffect(() => { setTesta(imp.testa ?? ""); }, [imp.testa]);
  const [smistato, setSmistato] = useState(null);
  const smista = () => { const L = testa.split("\n").map((s) => s.trim()).filter(Boolean).map((l) => leggiRiga(l, T)); setSmistato(L); };

  // --- abitudini (come la scheda Abitudini)
  const val = (a, g = giorno) => d.vita_valori.find((v) => v.abitudine_id === a.id && v.giorno === g);
  const fatta = (a, g) => a.tipo === "check" ? !!val(a, g)?.fatto : val(a, g)?.valore != null;
  const serie = (a) => { let n = 0, g = fatta(a, T) ? T : piu(T, -1); while (fatta(a, g) && n < 999) { n++; g = piu(g, -1); } return n; };
  const check = abitudini.filter((a) => a.tipo === "check");
  async function segnaAb(a) {
    const v = val(a);
    const { error } = v ? await supabase.from("gs_vita_valori").update({ fatto: !v.fatto }).eq("id", v.id) : await supabase.from("gs_vita_valori").insert({ abitudine_id: a.id, giorno, fatto: true });
    if (error) return alert("Non salvato: " + error.message);
    ctx.ricarica();
  }

  // --- numeri
  const acqua = R.acqua ?? 0, sonno = R.sonno ?? null, mov = R.movimento ?? 0;
  const sonni = Array.from({ length: 7 }, (_, i) => { const g = piu(giorno, i - 6); const x = g === giorno ? R : (d.vita_giorni || []).find((y) => y.giorno === g); return { g, v: x?.sonno != null ? Number(x.sonno) : null }; });
  const noti = sonni.filter((s) => s.v != null);

  // --- ruota
  const ruota = AREE_RUOTA.map((a) => [a, Number(I.ruota?.[a] ?? 5)]);
  const bassa = ruota.reduce((m, x) => x[1] < m[1] ? x : m);

  // --- percentuale del giorno
  const tot = voci.length + check.length, fatte = voci.filter((v) => v.d).length + check.filter((a) => fatta(a, giorno)).length;

  const now = new Date(), nG = new Date(giorno + "T12:00:00");
  const fineAnno = new Date(now.getFullYear() + 1, 0, 1), inizioAnno = new Date(now.getFullYear(), 0, 1);
  const saluto = now.getHours() < 13 ? "Buongiorno" : now.getHours() < 18 ? "Buon pomeriggio" : "Buonasera";
  const buste = d.vita_obiettivi.filter((o) => o.tipo === "soldi" && !(o.valore_obiettivo && Number(o.valore_attuale || 0) >= Number(o.valore_obiettivo)));
  const obVita = d.vita_obiettivi.filter((o) => o.tipo === "vita" && !o.fatto).sort((a, b) => (a.scadenza || "9999").localeCompare(b.scadenza || "9999")).slice(0, 4);
  const diario = (d.vita_giorni || []).filter((x) => x.momento && x.giorno !== giorno).sort((a, b) => b.giorno.localeCompare(a.giorno)).slice(0, 3);
  const [riga1, setRiga1] = useState(R.momento || "");
  useEffect(() => setRiga1(riga.momento || ""), [giorno, riga.momento]);

  const statoCal = { carico: "Google Calendar: carico…", ok: `Google Calendar · aggiornato alle ${cal.ora ? pad(cal.ora.getHours()) + ":" + pad(cal.ora.getMinutes()) : ""}`, manca_link: "Google Calendar non collegato", link_non_valido: "Il link del calendario non è giusto" }[cal.stato] || "Google Calendar non raggiungibile";

  return (
    <div className="pl">
      <style>{CSS}</style>

      {/* testata */}
      <div className="card" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 14, alignItems: "center", background: "linear-gradient(135deg,#3a0705,#140d0d 60%)", borderColor: "rgba(255,80,50,.25)" }}>
        <div>
          <div className="big" style={{ fontSize: "clamp(48px,11vw,88px)", letterSpacing: -1 }}>{GG[nG.getDay()].toUpperCase()} <span style={{ color: "#ff3b1f", textShadow: "0 0 24px rgba(255,59,31,.35)" }}>{nG.getDate()}</span> {MESI[nG.getMonth()]}</div>
          <div style={{ fontSize: 18, margin: "6px 0 10px" }}>{saluto}, Fabio.</div>
          <div className="bar"><div style={{ width: ((now - inizioAnno) / (fineAnno - inizioAnno) * 100).toFixed(1) + "%" }} /></div>
          <div className="mut" style={{ marginTop: 6 }}>{Math.ceil((fineAnno - now) / 864e5)} giorni al {fineAnno.getFullYear()}</div>
        </div>
        <Anello p={tot ? fatte / tot : 0} r={46} w={10} size={116} testo={(tot ? Math.round(fatte / tot * 100) : 0) + "%"} sotto={giorno === T ? "oggi" : "giorno"} />
      </div>

      <div className="grid">

        {/* svuota la testa */}
        <section className="card w2">
          <h2><i />Svuota la testa<span>un pensiero per riga</span></h2>
          <textarea rows={4} value={testa} onChange={(e) => setTesta(e.target.value)} onBlur={() => testa !== (I.testa ?? "") && impSalva({ testa })} placeholder={"gommista mar 16\npalestra lun mer ven 7\nchiamare il commercialista domani 10\ncomprare fiori"} />
          <div className="row" style={{ justifyContent: "space-between", marginTop: 10 }}>
            <span className="mut">Con giorno o ora → in agenda. Il resto → cose da fare.</span>
            <button className="hot" onClick={smista}>Smista →</button>
          </div>
          {smistato && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,240px),1fr))", gap: 10, marginTop: 12 }}>
            <div className="card" style={{ padding: 12 }}><b>In agenda</b>
              {smistato.filter((x) => x.tipo === "evento").map((x, i) => (
                <div key={i} style={{ padding: "8px 0", borderTop: "1px solid var(--line)" }}>
                  <div>{x.testo}</div><div className="mut" style={{ fontSize: 13 }}>{x.etichetta}</div>
                  <div className="row" style={{ marginTop: 6, gap: 6 }}>
                    <a className="b hot" href={x.url} target="_blank" rel="noreferrer" style={{ minHeight: 34, fontSize: 13 }}>+ Calendar</a>
                    {x.k === giorno && <button style={{ minHeight: 34, fontSize: 13 }} onClick={() => aggiungi(`${x.testo} ${x.t}`)}>+ Piano di oggi</button>}
                  </div>
                </div>))}
              {!smistato.some((x) => x.tipo === "evento") && <p className="mut">niente</p>}
            </div>
            <div className="card" style={{ padding: 12 }}><b>Cose da fare</b>
              {smistato.filter((x) => x.tipo === "todo").map((x, i) => (
                <div key={i} className="row" style={{ padding: "8px 0", borderTop: "1px solid var(--line)", justifyContent: "space-between", flexWrap: "nowrap" }}>
                  <span>{x.testo}</span><button style={{ minHeight: 34, fontSize: 13, flex: "none" }} onClick={() => aggiungi(x.testo)}>+ Oggi</button>
                </div>))}
              {!smistato.some((x) => x.tipo === "todo") && <p className="mut">niente</p>}
            </div>
          </div>}
        </section>

        {/* piano di oggi */}
        <section className="card">
          <h2><i />Piano di {giorno === T ? "oggi" : "questo giorno"}<span>{voci.filter((v) => v.d).length} di {voci.length}</span></h2>
          <div className="mut" style={{ fontSize: 12.5, margin: "-6px 0 6px" }}>{statoCal}</div>
          {voci.map((v, i) => {
            const sez = fascia(v.t), prima = i === 0 || fascia(voci[i - 1].t) !== sez;
            return (
              <React.Fragment key={(v.cal || "p" + v.i) + i}>
                {prima && <div style={{ font: "700 12px Barlow", color: "#ff3b1f", marginTop: 8 }}>{sez}</div>}
                <div style={{ display: "grid", gridTemplateColumns: "50px 24px minmax(0,1fr) auto", gap: 8, alignItems: "center", padding: "6px 0", borderBottom: "1px solid var(--line)", fontSize: 15 }}>
                  <span className="mut" style={{ fontSize: 12.5 }}>{v.t === "tutto il giorno" ? "giorno" : v.t || "—"}</span>
                  <button className={"ck" + (v.d ? " on" : "")} onClick={() => spunta(v)} aria-label="Fatto" />
                  <div className={v.d ? "done" : ""}>{v.x}{v.cal && <span className="chip">Calendar</span>}</div>
                  {!v.cal ? <button onClick={() => togli(v)} aria-label="Togli" style={{ minHeight: 28, padding: "0 8px", background: "none", border: 0, color: "var(--mut)" }}>×</button> : <span />}
                </div>
              </React.Fragment>);
          })}
          {!voci.length && <p className="mut">Niente in programma.</p>}
          <input value={nuova} onChange={(e) => setNuova(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && nuova.trim()) { aggiungi(nuova.trim()); setNuova(""); } }} placeholder="Aggiungi: pranzo con Cris 13" style={{ marginTop: 10 }} />
        </section>

        {/* settimana */}
        <section className="card w2">
          <h2><i />La settimana<span>da Google Calendar</span></h2>
          {cal.stato === "manca_link" || cal.stato === "link_non_valido" ? <CollegaCalendario salva={(u) => impSalva({ ical_url: u })} errato={cal.stato === "link_non_valido"} /> :
            <div className="week">{Array.from({ length: 7 }, (_, j) => { const g = piu(T, j), x = new Date(g + "T12:00:00"); const ev = cal.eventi.filter((e) => e.k === g); return (
              <div key={g} className={j ? "" : "td"}><h3>{GG[x.getDay()]}<b>{x.getDate()}</b></h3>
                <div>{ev.map((e) => <div key={e.id} className="ev"><span>{e.t}</span>{e.x}</div>)}{!ev.length && <span className="mut" style={{ fontSize: 12 }}>{cal.stato === "carico" ? "…" : "libero"}</span>}</div></div>); })}</div>}
          {cal.stato !== "manca_link" && <div className="row" style={{ marginTop: 10, justifyContent: "flex-end" }}><button onClick={caricaCal} style={{ minHeight: 34, fontSize: 13 }}>Aggiorna</button>{I.ical_url && <button onClick={() => confirm("Scollegare il calendario?") && impSalva({ ical_url: null })} style={{ minHeight: 34, fontSize: 13 }}>Cambia calendario</button>}</div>}
        </section>

        {/* acqua */}
        <section className="card">
          <h2><i />Acqua<span>8 bicchieri</span></h2>
          <div className="row" style={{ gap: 18, flexWrap: "nowrap" }}>
            <div style={{ width: 56, height: 84, border: "2px solid #4a3f3f", borderRadius: "6px 6px 14px 14px", position: "relative", overflow: "hidden", flex: "none" }}><div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: Math.min(100, acqua / 8 * 100) + "%", background: "linear-gradient(180deg,#ff7a3a,#c4110c)", transition: "height .3s" }} /></div>
            <div><div className="num">{acqua}<small>/8</small></div>
              <div className="dots" style={{ margin: "8px 0" }}>{Array.from({ length: 8 }, (_, i) => <b key={i} className={i < acqua ? "on" : ""} />)}</div>
              <div className="row"><button className="pm" onClick={() => giornoSalva({ acqua: Math.max(0, acqua - 1) })}>−</button><button className="pm hot" onClick={() => giornoSalva({ acqua: acqua + 1 })}>+</button></div></div>
          </div>
        </section>

        {/* sonno */}
        <section className="card">
          <h2><i />Sonno<span>{noti.length ? "media " + (noti.reduce((s, x) => s + x.v, 0) / noti.length).toFixed(1) + " h" : ""}</span></h2>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div className="num">{sonno ?? "—"}<small>h</small></div>
            <div className="row"><button className="pm" onClick={() => giornoSalva({ sonno: Math.max(0, (sonno ?? 7) - 0.5) })}>−</button><button className="pm hot" onClick={() => giornoSalva({ sonno: Math.min(14, (sonno ?? 6.5) + 0.5) })}>+</button></div>
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "flex-end", height: 56, marginTop: 10 }}>
            {sonni.map((s) => <div key={s.g} title={s.g} style={{ flex: 1, height: (s.v ? s.v / 10 * 100 : 6) + "%", borderRadius: 6, background: s.g === giorno ? "#ff3b1f" : "#3a3031", boxShadow: s.g === giorno ? "0 0 10px rgba(255,59,31,.35)" : "none" }} />)}
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 4 }}>{sonni.map((s) => <span key={s.g} className="mut" style={{ flex: 1, textAlign: "center", fontSize: 11 }}>{GG[new Date(s.g + "T12:00:00").getDay()][0].toUpperCase()}</span>)}</div>
        </section>

        {/* movimento */}
        <section className="card">
          <h2><i />Movimento<span>obiettivo 30 min</span></h2>
          <div className="row" style={{ gap: 18, flexWrap: "nowrap" }}>
            <Anello p={mov / 30} r={38} w={9} size={96} testo={mov} sotto="min" />
            <div style={{ display: "grid", gap: 8, flex: 1 }}><button className="hot" onClick={() => giornoSalva({ movimento: mov + 10 })}>+10 min</button><button onClick={() => giornoSalva({ movimento: mov + 5 })}>+5 min</button>{mov > 0 && <button onClick={() => giornoSalva({ movimento: 0 })} style={{ minHeight: 30, fontSize: 12.5, background: "none", border: 0, color: "var(--mut)" }}>azzera</button>}</div>
          </div>
        </section>

        {/* abitudini */}
        <section className="card">
          <h2><i />Abitudini<span>{check.filter((a) => fatta(a, giorno)).length} di {check.length}</span></h2>
          {check.map((a) => { const ok = fatta(a, giorno), s = serie(a); return (
            <div key={a.id} style={{ display: "grid", gridTemplateColumns: "24px minmax(0,1fr) auto", gap: 10, alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
              <button className={"ck" + (ok ? " on" : "")} onClick={() => segnaAb(a)} aria-label="Fatto" />
              <div className={ok ? "done" : ""}>{a.nome}<div className="dots" style={{ marginTop: 4 }}>{Array.from({ length: 7 }, (_, j) => <b key={j} className={fatta(a, piu(giorno, j - 6)) ? "on" : ""} />)}</div></div>
              <div style={{ textAlign: "right" }}><span className="big" style={{ fontSize: 22, color: "#ff3b1f" }}>{s}</span><div className="mut" style={{ fontSize: 10.5 }}>di fila</div></div>
            </div>); })}
          {!check.length && <p className="mut">Nessuna abitudine: aggiungile da "Modifica abitudini" nella scheda Abitudini.</p>}
        </section>

        {/* passo scomodo (lo stesso della scheda Abitudini) */}
        <section style={{ gridColumn: "1 / -1", marginTop: -18 }}><PassoScomodo ctx={ctx} /></section>

        {/* ruota della vita */}
        <section className="card w2">
          <h2><i />Ruota della vita<span>trascina per dare un voto</span></h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: 12, alignItems: "center" }}>
            <div>{ruota.map(([a, v]) => (
              <label key={a} style={{ display: "grid", gridTemplateColumns: "84px minmax(0,1fr) 22px", gap: 8, alignItems: "center", fontSize: 14 }}>{a}
                <input type="range" min="1" max="10" value={v} onChange={(e) => setImpLoc((x) => ({ ...x, ruota: { ...(I.ruota || {}), [a]: +e.target.value } }))} onPointerUp={(e) => impSalva({ ruota: { ...(I.ruota || {}), [a]: +e.target.value } })} onKeyUp={(e) => impSalva({ ruota: { ...(I.ruota || {}), [a]: +e.target.value } })} />
                <b>{v}</b></label>))}</div>
            <Radar ruota={ruota} />
          </div>
          <div className="mut" style={{ marginTop: 6 }}>La più bassa adesso: <b style={{ color: "var(--ink)" }}>{bassa[0]}</b>. Parti da lì.</div>
        </section>

        {/* lettura */}
        <section className="card">
          <h2><i />Lettura</h2>
          <input defaultValue={I.libro || ""} key={I.libro || "x"} placeholder="Che libro stai leggendo?" onBlur={(e) => e.target.value !== (I.libro || "") && impSalva({ libro: e.target.value || null })} style={{ fontWeight: 600 }} />
          <div className="row" style={{ justifyContent: "space-between", marginTop: 8 }}>
            <div className="num">{I.libro_letto || 0}<small>/<input inputMode="numeric" defaultValue={I.libro_pagine || ""} key={"p" + (I.libro_pagine || "")} placeholder="pag." onBlur={(e) => { const n = parseInt(e.target.value, 10) || null; if (n !== (I.libro_pagine || null)) impSalva({ libro_pagine: n }); }} style={{ width: 64, display: "inline-block", padding: "2px 6px", fontSize: 16, background: "none", border: 0, color: "var(--mut)" }} /></small></div>
            <div className="row"><button className="pm" onClick={() => impSalva({ libro_letto: Math.max(0, (I.libro_letto || 0) - 1) })}>−</button><button className="hot" onClick={() => { impSalva({ libro_letto: Math.min(I.libro_pagine || 9999, (I.libro_letto || 0) + 10) }); giornoSalva({ pagine: (R.pagine || 0) + 10 }); }}>+10</button></div>
          </div>
          <div className="bar" style={{ marginTop: 10 }}><div style={{ width: (I.libro_pagine ? Math.min(100, (I.libro_letto || 0) / I.libro_pagine * 100) : 0) + "%" }} /></div>
          {R.pagine ? <div className="mut" style={{ marginTop: 6 }}>Oggi {R.pagine} pagine</div> : null}
        </section>

        {/* una riga al giorno (stesso "momento del giorno" del Tracker) */}
        <section className="card">
          <h2><i />Una riga al giorno</h2>
          <input value={riga1} onChange={(e) => setRiga1(e.target.value)} onBlur={() => riga1.trim() !== (R.momento || "") && giornoSalva({ momento: riga1.trim() || null })} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} placeholder="Cosa vale la pena ricordare di oggi?" />
          {diario.map((x) => <p key={x.id} className="mut" style={{ margin: "8px 0 0" }}><b style={{ color: "var(--ink)", marginRight: 6 }}>{new Date(x.giorno + "T12:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "short" })}</b>{x.momento}</p>)}
        </section>

        {/* buste */}
        <section className="card w2">
          <h2><i />Buste di risparmio<span>versa dalla scheda Soldi e buste</span></h2>
          {buste.map((o) => { const p = o.valore_obiettivo ? Math.min(100, Number(o.valore_attuale || 0) / Number(o.valore_obiettivo) * 100) : 0; return (
            <div key={o.id} style={{ padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
              <div className="row" style={{ justifyContent: "space-between" }}><b style={{ fontWeight: 600 }}>{o.titolo}</b><span className="mut">{euro(o.valore_attuale || 0)}{o.valore_obiettivo ? ` di ${euro(o.valore_obiettivo)}` : ""}{o.scadenza ? " · " + new Date(o.scadenza + "T12:00:00").toLocaleDateString("it-IT", { month: "short", year: "numeric" }) : ""}</span></div>
              <div className="bar" style={{ marginTop: 6 }}><div style={{ width: p + "%" }} /></div>
            </div>); })}
          {!buste.length && <p className="mut">Nessuna busta aperta.</p>}
        </section>

        {/* 2027 */}
        <section className="card" style={{ background: "linear-gradient(160deg,#c4110c,#5a0806)", border: 0 }}>
          <h2 style={{ color: "#ffd9d0" }}><i style={{ background: "#fff", boxShadow: "none" }} />{fineAnno.getFullYear()}</h2>
          <div className="big" style={{ fontSize: 54 }}>SENZA MUTUO</div>
          <p style={{ margin: "6px 0 12px" }}>Casa e macchina pagate, gruppo a 2 milioni di fatturato.</p>
          {obVita.map((o) => <div key={o.id} className="row" style={{ padding: "6px 0", borderTop: "1px solid rgba(255,255,255,.2)", flexWrap: "nowrap" }}><span style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid #fff", flex: "none" }} />{o.titolo}</div>)}
        </section>
      </div>
    </div>
  );
}

function Radar({ ruota }) {
  const n = ruota.length, c = 150, R = 105;
  const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [c + Math.cos(a) * R * v / 10, c + Math.sin(a) * R * v / 10]; };
  return (
    <svg viewBox="-45 -10 390 320" style={{ width: "100%", maxWidth: 360, margin: "auto", display: "block" }}>
      {[2.5, 5, 7.5, 10].map((k) => <polygon key={k} points={ruota.map((_, i) => pt(i, k).join(",")).join(" ")} fill="none" stroke="#3a3031" />)}
      <polygon points={ruota.map((w, i) => pt(i, w[1]).join(",")).join(" ")} fill="rgba(255,59,31,.35)" stroke="#ff3b1f" strokeWidth="2" style={{ filter: "drop-shadow(0 0 8px #ff3b1f)" }} />
      {ruota.map((w, i) => { const [x, y] = pt(i, w[1]), [lx, ly] = pt(i, 12.6); return <g key={w[0]}><circle cx={x} cy={y} r="4" fill="#fff" /><text x={lx} y={ly + 4} textAnchor="middle" fill="#9a8f8c" fontSize="12">{w[0]} {w[1]}</text></g>; })}
    </svg>
  );
}

function CollegaCalendario({ salva, errato }) {
  const [u, setU] = useState("");
  return (
    <div>
      {errato && <p style={{ color: "#ff7a5a", marginTop: 0 }}>Il link salvato non è un link iCal di Google Calendar. Incollalo di nuovo.</p>}
      <ol className="mut" style={{ margin: "0 0 10px", paddingLeft: 18, lineHeight: 1.6 }}>
        <li>Apri <b style={{ color: "var(--ink)" }}>calendar.google.com</b> dal computer (o dal telefono in "versione desktop") con fabiosulic1@gmail.com.</li>
        <li>Ingranaggio → Impostazioni → a sinistra il tuo calendario → "Integra calendario".</li>
        <li>Copia <b style={{ color: "var(--ink)" }}>"Indirizzo segreto in formato iCal"</b> e incollalo qui. Non darlo a nessuno: chi lo ha vede i tuoi impegni.</li>
      </ol>
      <div className="row" style={{ flexWrap: "nowrap" }}><input value={u} onChange={(e) => setU(e.target.value)} placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" /><button className="hot" onClick={() => u.trim() && salva(u.trim())} style={{ flex: "none" }}>Collega</button></div>
    </div>
  );
}
