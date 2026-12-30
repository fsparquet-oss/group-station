import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { SEZ_VITA, BARRA_VITA } from "./vitasez";
import { C, Logo, LogoAz, Btn, Card, Field, Vuoto, settimanaScorsa, oggi } from "./ui";
import { Azienda, Accessi, scadenzeVicine } from "./views";
import { Dashboard, PaginaOggi, PaginaObiettivi, PaginaOrg, PaginaScadenze } from "./dashboard";
import { PaginaVita } from "./vita";
import { PaginaBigliettini } from "./bigliettini";
import { PaginaMagazzino } from "./magazzino";
import { PaginaCruscotto } from "./cruscotto";
import BottomNav from "./bottomnav";
export { salva, elimina } from "./db";

const TABELLE = ["gs_aziende", "gs_kpi", "gs_kpi_valori", "gs_persone", "gs_obiettivi", "gs_scadenze", "gs_attrezzature", "gs_procedure", "gs_documenti", "gs_onboarding", "gs_accessi", "gs_controlli", "gs_controlli_valori", "gs_vita_persone", "gs_vita_abitudini", "gs_vita_valori", "gs_vita_obiettivi", "gs_vita_fisse", "gs_vita_conti", "gs_vita_movimenti", "gs_vita_debiti", "gs_vita_budget", "gs_vita_piani", "gs_vita_letture", "gs_vita_passi", "gs_vita_giorni", "gs_vita_impostazioni", "gs_vita_salute", "gs_vita_peso", "gs_vita_allenamenti", "gs_bigliettini", "gs_incassi", "gs_spese", "gs_costi_fissi"];
const ORDINE = { gs_aziende: "ordine", gs_kpi: "ordine", gs_persone: "ordine", gs_onboarding: "ordine", gs_controlli: "ordine", gs_vita_abitudini: "ordine", gs_vita_obiettivi: "ordine", gs_vita_fisse: "ordine", gs_vita_conti: "ordine", gs_costi_fissi: "ordine" };

function useDati(attivo) {
  const [d, setD] = useState(null);
  const carica = useCallback(async () => {
    // prima ricalcola i numeri che arrivano da Squadra (se la funzione non c'è ancora, va avanti lo stesso)
    try { await supabase.rpc("gs_aggiorna_automatici"); } catch {}
    const res = await Promise.all(TABELLE.map((t) => {
      let q = supabase.from(t).select("*");
      q = ORDINE[t] ? q.order(ORDINE[t]).order("id") : t === "gs_vita_impostazioni" ? q : q.order("id");
      if (t === "gs_vita_valori") q = supabase.from(t).select("*").gte("giorno", new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10)).order("id");
      if (t === "gs_bigliettini") q = supabase.from(t).select("*").gte("giorno", new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10)).order("giorno").order("id");
      if (t === "gs_vita_persone") q = supabase.from(t).select("*");
      if (t === "gs_controlli_valori") q = supabase.from(t).select("*").gte("giorno", new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10));
      if (t === "gs_spese") q = supabase.from(t).select("*").gte("data", new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10)).order("id");
      if (t === "gs_vita_budget") q = supabase.from(t).select("*");
      if (t === "gs_kpi_valori") q = supabase.from(t).select("*").gte("settimana", new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10)).order("settimana");
      return q;
    }));
    const out = {};
    TABELLE.forEach((t, i) => { out[t.replace("gs_", "")] = res[i].data || []; });
    // le abitudini dell'ultimo anno possono superare le 1000 righe che Supabase manda in una volta
    for (let da = 1000; out.vita_valori.length === da; da += 1000) {
      const { data: altro } = await supabase.from("gs_vita_valori").select("*").gte("giorno", new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10)).order("id").range(da, da + 999);
      if (!altro?.length) break; out.vita_valori = out.vita_valori.concat(altro);
    }
    for (let da = 1000; out.spese.length === da; da += 1000) {
      const { data: altro } = await supabase.from("gs_spese").select("*").gte("data", new Date(Date.now() - 400 * 86400000).toISOString().slice(0, 10)).order("id").range(da, da + 999);
      if (!altro?.length) break; out.spese = out.spese.concat(altro);
    }
    out.errore = res.find((r) => r.error)?.error?.message || "";
    setD(out);
  }, []);
  useEffect(() => { if (attivo) carica(); }, [attivo, carica]);
  // cambia subito i dati sullo schermo, senza riscaricare tutto (usato da "La mia vita")
  const aggiorna = useCallback((t, f) => setD((x) => ({ ...x, [t]: f(x[t] || []) })), []);
  return [d, carica, aggiorna];
}

function Login() {
  const [email, setEmail] = useState("");
  const [inviato, setInviato] = useState(false);
  const [lavoro, setLavoro] = useState(false);
  const google = async () => { setLavoro(true); await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } }); };
  const link = async () => {
    if (!/\S+@\S+\.\S+/.test(email)) return alert("Scrivi un'email valida");
    setLavoro(true);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: window.location.origin, shouldCreateUser: true } });
    setLavoro(false);
    if (error) return alert(error.message);
    setInviato(true);
  };
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <Card style={{ width: "100%", maxWidth: 380, padding: 32, textAlign: "center" }}>
        <Logo size={56} />
        <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: 3, marginTop: 12 }}>GROUP STATION</div>
        <div style={{ fontSize: 13.5, color: C.grey, margin: "6px 0 24px" }}>Tutte le aziende del gruppo in un posto solo</div>
        <Btn onClick={google} disabled={lavoro} style={{ width: "100%", padding: "13px 18px" }}>Accedi con Google</Btn>
        <div style={{ fontSize: 12, color: C.grey, margin: "18px 0 10px" }}>oppure ricevi un link via email</div>
        {inviato ? <div style={{ fontSize: 13.5, color: C.green }}>Ti abbiamo mandato un link a <b>{email}</b>: aprilo da questo dispositivo.</div> : <>
          <Field value={email} onChange={setEmail} placeholder="nome@azienda.it" type="email" />
          <Btn variant="soft" onClick={link} disabled={lavoro} style={{ width: "100%", marginTop: 10 }}>Mandami il link</Btn>
        </>}
      </Card>
    </div>
  );
}

export default function App() {
  const [sessione, setSessione] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessione(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSessione(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const [d, ricarica, aggiorna] = useDati(!!sessione);
  const [vista, setVista] = useState(() => { try { return JSON.parse(localStorage.getItem("gs_vista")) || { tipo: "home" }; } catch { return { tipo: "home" }; } });
  const vai = (v) => { setVista(v); try { localStorage.setItem("gs_vista", JSON.stringify(v)); } catch {} window.scrollTo(0, 0); };
  const mobile = useMobile();
  const [menu, setMenu] = useState(false);
  const [sett, setSett] = useState(settimanaScorsa());
  const [giorno, setGiorno] = useState(oggi());

  const email = sessione?.user?.email?.toLowerCase() || "";
  const mieiAccessi = useMemo(() => (d?.accessi || []).filter((a) => a.email.toLowerCase() === email), [d, email]);
  const admin = mieiAccessi.some((a) => a.ruolo === "admin" && !a.azienda_id);
  const puoScrivere = useCallback((aziendaId) => admin || mieiAccessi.some((a) => a.azienda_id === aziendaId && a.ruolo === "responsabile"), [admin, mieiAccessi]);

  if (sessione === undefined) return null;
  if (!sessione) return <Login />;
  if (!d) return <div style={{ padding: 40, color: C.grey, textAlign: "center" }}>Carico…</div>;

  const esci = () => supabase.auth.signOut();
  if (!admin && !mieiAccessi.length) return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <Card style={{ maxWidth: 420, textAlign: "center", padding: 32 }}>
        <Logo size={40} />
        <div style={{ fontSize: 18, fontWeight: 700, margin: "10px 0 6px" }}>Non hai ancora accesso</div>
        <div style={{ fontSize: 13.5, color: C.slate, lineHeight: 1.5 }}>Sei entrato come <b>{email}</b>. Chiedi a Fabio di inserirti nell'organigramma con questa email.</div>
        <Btn variant="ghost" onClick={esci} style={{ marginTop: 18 }}>Esci</Btn>
      </Card>
    </div>
  );

  const aziende = d.aziende;
  const visibili = aziende.filter((a) => admin || mieiAccessi.some((x) => x.azienda_id === a.id));
  const azienda = vista.tipo === "azienda" ? aziende.find((a) => a.id === vista.id) : null;
  const ctx = { d, ricarica, aggiorna, admin, puoScrivere, email, vai, mobile, sett, setSett, giorno, setGiorno, vista };
  const nome = (sessione.user.user_metadata?.full_name || sessione.user.user_metadata?.name || email.split("@")[0]).split(" ")[0];
  const nomeBello = nome.charAt(0).toUpperCase() + nome.slice(1);
  const scadVicine = scadenzeVicine(d);
  const haVita = (d.vita_persone || []).some((x) => x.email.toLowerCase() === email);
  const icone = {
    home: <path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z" />,
    oggi: <><rect x="4" y="5" width="16" height="15" rx="2.5" /><path d="M8 3v4M16 3v4M4 10h16" /></>,
    obiettivi: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="1" /></>,
    organigramma: <><rect x="9" y="3" width="6" height="5" rx="1.5" /><rect x="3" y="16" width="6" height="5" rx="1.5" /><rect x="15" y="16" width="6" height="5" rx="1.5" /><path d="M12 8v4M6 16v-4h12v4" /></>,
    bigliettini: <><path d="M5 4h14v11l-5 5H5z" /><path d="M14 20v-5h5M8 9h8M8 12.5h5" /></>,
    cruscotto: <><path d="M4 19h16" /><path d="M7 15l4-4 3 3 5-6" /><path d="M15 8h4v4" /></>,
    magazzino: <><path d="M3 9l9-5 9 5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19z" /><path d="M7 20.5V13h10v7.5M7 16.5h10" /></>,
    scadenze: <><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
    vita: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
    accessi: <><circle cx="9" cy="8" r="3.5" /><path d="M3 20c.5-3.5 3-5.5 6-5.5s5.5 2 6 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c1.7.6 2.8 2.4 3 5.5" /></>,
  };
  const Icona = ({ k, size = 17 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{icone[k]}</svg>;
  const voci = [["home", "Il gruppo"], ["cruscotto", "Spese e pareggio"], ["scadenze", "Scadenze"], ["bigliettini", "Bigliettini"], ["oggi", "Controlli di oggi"], ["obiettivi", "Obiettivi"], ["organigramma", "Organigramma"], ["magazzino", "Magazzino"]];
  const inVita = vista.tipo === "vita" && haVita, tabVita = vista.tab || "giornata";
  const vocePill = (attiva, onClick, contenuto, k) => (
    <button key={k} aria-current={attiva ? "page" : undefined} onClick={() => { onClick(); setMenu(false); }} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", border: "none", borderRadius: 14, minHeight: mobile ? 46 : 40, padding: "0 12px", fontSize: mobile ? 15 : 13.5, fontWeight: attiva ? 600 : 480, textAlign: "left", background: attiva ? C.text : "transparent", color: attiva ? C.su : C.slate }}>{contenuto}</button>
  );
  const titoloSez = (t) => <div style={{ fontSize: 12, fontWeight: 600, color: C.grey, margin: "20px 12px 6px" }}>{t}</div>;
  const barra = (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}>
      <button onClick={() => { vai({ tipo: "home" }); setMenu(false); }} style={{ display: "flex", alignItems: "center", gap: 10, border: "none", background: "none", padding: "4px 12px 16px" }}>
        <Logo size={30} /><span className="num" style={{ fontSize: 16.5, fontWeight: 650, color: C.text }}>Group Station</span>
      </button>
      {haVita && <>{titoloSez("La mia vita")}{SEZ_VITA.map(([k, l, ic]) => vocePill(inVita && tabVita === k, () => vai({ tipo: "vita", tab: k }), <>{ic(18)}{l}</>, "v" + k))}</>}
      {titoloSez("Gruppo")}
      {voci.map(([k, l]) => vocePill(vista.tipo === k, () => vai({ tipo: k }), <><Icona k={k} size={18} />{l}</>, k))}
      {titoloSez("Aziende")}
      {visibili.map((a) => vocePill(azienda?.id === a.id, () => vai({ tipo: "azienda", id: a.id, tab: "oggi" }), <><LogoAz a={a} size={22} /><span style={{ opacity: a.stato === "in pausa" ? .6 : 1 }}>{a.nome}</span></>, "a" + a.id))}
      {titoloSez("Impostazioni")}
      {admin && vocePill(vista.tipo === "accessi", () => vai({ tipo: "accessi" }), <><Icona k="accessi" size={18} />Accessi</>, "acc")}
      <SceltaTema />
      <button onClick={esci} style={{ display: "flex", alignItems: "center", gap: 12, border: "none", background: "none", minHeight: 44, padding: "0 12px", fontSize: mobile ? 15 : 13.5, color: C.slate, marginTop: 6 }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" /></svg>Esci
      </button>
    </div>
  );
  // Sul telefono la barra in basso cambia: dentro "La mia vita" ha le sue sezioni, fuori quelle del gruppo
  const altro = { k: "altro", label: "Menu", icon: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10" /></svg>, on: () => setMenu(true) };
  const nav = inVita
    ? BARRA_VITA.map(([k, l, ic]) => ({ k, label: l, icon: ic(21), qui: tabVita === k || (k === "soldi" && tabVita === "debiti"), on: () => vai({ tipo: "vita", tab: k }) }))
    : [["home", "Gruppo"], ["cruscotto", "Spese"], ["scadenze", "Scadenze"], haVita ? ["vita", "Mia vita"] : ["bigliettini", "Bigliettini"]].map(([k, l]) => ({ k, label: l, icon: <Icona k={k} size={21} />, badge: k === "scadenze" ? scadVicine : 0, qui: vista.tipo === k, on: () => vai({ tipo: k }) }));
  const voceNav = [...nav, altro], navAttiva = voceNav.findIndex((v) => v.qui);
  const bottomNav = mobile && (
    <BottomNav key={inVita ? "v" : "g"} voci={voceNav} attiva={navAttiva < 0 || menu ? voceNav.length - 1 : navAttiva}
      onSelect={(j) => { if (voceNav[j].k !== "altro") setMenu(false); voceNav[j].on(); }}
      colori={{ barra: "var(--barra)", pallino: C.rosso, iconaAttiva: "#fff", icona: C.grey, etichettaAttiva: C.text, badge: C.rosso, ombra: "0 -8px 22px rgba(0,0,0,.22)" }} />
  );
  const tondo = { width: 44, height: 44, borderRadius: "50%", border: "none", background: C.card, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", color: C.text, flexShrink: 0 };
  const nomi = Object.fromEntries([...voci, ["accessi", "Accessi"]]);
  const ora = new Date().getHours(), saluto = ora < 13 ? "Buongiorno" : ora < 18 ? "Buon pomeriggio" : "Buonasera";
  const titolo = azienda ? azienda.nome : inVita ? SEZ_VITA.find(([k]) => k === tabVita)?.[1] : vista.tipo === "home" ? `${saluto}, ${nomeBello}` : nomi[vista.tipo] || "Group Station";
  const sotto = inVita ? "La mia vita" : azienda ? "Azienda" : vista.tipo === "home" ? new Date().toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, (x) => x.toUpperCase()) : "Gruppo";

  return (
    <div style={{ minHeight: "100vh", display: "flex", maxWidth: 1480, margin: "0 auto" }}>
      {!mobile && <aside className="scorri" style={{ width: 236, flexShrink: 0, padding: "24px 12px", position: "sticky", top: 0, height: "100vh", overflowY: "auto", borderRight: `1px solid ${C.bordo}` }}>{barra}</aside>}
      {mobile && menu && <div onClick={() => setMenu(false)} style={{ position: "fixed", inset: 0, background: "var(--velo)", zIndex: 70 }}><div className="scorri" onClick={(e) => e.stopPropagation()} style={{ width: "min(310px, 86vw)", height: "100%", background: C.card, borderRadius: "0 28px 28px 0", padding: "calc(18px + env(safe-area-inset-top)) 10px calc(18px + env(safe-area-inset-bottom))", overflowY: "auto" }}>{barra}</div></div>}
      <main style={{ flex: 1, minWidth: 0, padding: mobile ? "calc(16px + env(safe-area-inset-top)) 16px calc(124px + env(safe-area-inset-bottom))" : "26px 32px 60px" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            {sotto && <div style={{ fontSize: 13, color: C.grey, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sotto}</div>}
            <h1 className="num" style={{ margin: "2px 0 0", fontSize: mobile ? 23 : 28, lineHeight: 1.15, fontWeight: 650, overflowWrap: "anywhere" }}>{titolo}</h1>
          </div>
          {!inVita && <button title="Scadenze vicine" aria-label={`Scadenze vicine: ${scadVicine}`} onClick={() => vai({ tipo: "scadenze" })} style={tondo}><Icona k="scadenze" size={19} />{scadVicine > 0 && <span style={{ position: "absolute", top: 10, right: 11, width: 9, height: 9, borderRadius: "50%", background: C.red, boxShadow: "0 0 0 2px var(--card)" }} />}</button>}
          {inVita ? <button onClick={() => vai({ tipo: "home" })} aria-label="Torna al gruppo" title="Torna al gruppo" style={tondo}><Logo size={24} /></button>
            : <button onClick={() => (haVita ? vai({ tipo: "vita", tab: "giornata" }) : setMenu(true))} aria-label={haVita ? "La mia vita" : "Menu"} title={haVita ? "La mia vita" : email} style={{ ...tondo, background: C.rosso, color: "#fff", fontWeight: 650, fontSize: 15 }}>{nomeBello[0]}</button>}
        </header>
        {d.errore && <Card style={{ color: C.red, marginBottom: 14 }}>Errore nel caricamento: {d.errore}</Card>}
        {vista.tipo === "accessi" && admin ? <Accessi ctx={ctx} />
          : azienda ? <Azienda ctx={ctx} azienda={azienda} tab={vista.tab || "oggi"} setTab={(t) => vai({ ...vista, tab: t })} />
          : vista.tipo === "azienda" ? <Vuoto>Azienda non trovata.</Vuoto>
          : vista.tipo === "oggi" ? <PaginaOggi ctx={ctx} />
          : vista.tipo === "obiettivi" ? <PaginaObiettivi ctx={ctx} />
          : vista.tipo === "organigramma" ? <PaginaOrg ctx={ctx} />
          : vista.tipo === "scadenze" ? <PaginaScadenze ctx={ctx} />
          : vista.tipo === "bigliettini" ? <PaginaBigliettini ctx={ctx} />
          : vista.tipo === "magazzino" ? <PaginaMagazzino ctx={ctx} />
          : vista.tipo === "cruscotto" ? <PaginaCruscotto ctx={ctx} />
          : inVita ? <PaginaVita ctx={ctx} tab={tabVita} setTab={(t) => vai({ tipo: "vita", tab: t })} />
          : <Dashboard ctx={ctx} />}
      </main>
      {bottomNav}
    </div>
  );
}

// Scuro, chiaro o come il telefono: la scelta resta su questo dispositivo
function SceltaTema() {
  const [t, setT] = useState(() => { try { return localStorage.getItem("gs_tema") || "scuro"; } catch { return "scuro"; } });
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: light)");
    const f = () => { const v = t === "auto" ? (mq.matches ? "chiaro" : "scuro") : t; document.documentElement.dataset.tema = v; const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = v === "chiaro" ? "#f1f1f3" : "#0c0c0d"; };
    f(); try { localStorage.setItem("gs_tema", t); } catch {}
    mq.addEventListener("change", f); return () => mq.removeEventListener("change", f);
  }, [t]);
  return <div role="group" aria-label="Tema" style={{ display: "flex", gap: 3, background: C.soft, borderRadius: 999, padding: 3, margin: "6px 8px 0" }}>{[["scuro", "Scuro"], ["chiaro", "Chiaro"], ["auto", "Auto"]].map(([k, l]) => <button key={k} aria-pressed={t === k} onClick={() => setT(k)} style={{ flex: 1, border: 0, borderRadius: 999, minHeight: 36, fontSize: 12.5, fontWeight: 600, background: t === k ? C.text : "transparent", color: t === k ? C.su : C.slate }}>{l}</button>)}</div>;
}

function useMobile() {
  const [m, setM] = useState(typeof window !== "undefined" && window.innerWidth < 860);
  useEffect(() => { const f = () => setM(window.innerWidth < 860); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  return m;
}
