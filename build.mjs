// Bygger nettsiden til mappen dist/.
// Videoene hentes fra Google Regneark (SHEET_CSV_URL) eller fra data/videoer.csv.
import { readFile, writeFile, mkdir, rm, cp } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import vm from "node:vm";
import katex from "katex";
import QRCode from "qrcode";
import { SITE, KURS, IKONER } from "./config.mjs";

const OUT = "dist";

// ---------- Hjelpefunksjoner ----------
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const slugify = (s) =>
  s.toLowerCase()
    .replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Matematikk: tekst mellom $ og $ skrives som formel (LaTeX). Resten er vanlig tekst.
const matteFeil = [];
const tex = (uttrykk, stor = false) => {
  try {
    return katex.renderToString((stor ? "\\displaystyle " : "") + uttrykk, { throwOnError: true, output: "htmlAndMathml", strict: "ignore" });
  } catch (e) {
    matteFeil.push(`«${uttrykk}»: ${e.message}`);
    return `<code>${esc(uttrykk)}</code>`;
  }
};
const matte = (s = "") => String(s).split(/(\$[^$]+\$)/g).map((del) => (/^\$[^$]+\$$/.test(del) ? tex(del.slice(1, -1)) : esc(del))).join("");

const norm = (s = "") => s.trim().toLowerCase().replace(/\s+/g, " ");

// ---------- Oppgavetrening ----------
// Kjernen (oppgavegeneratorene) kjøres her for å hente listen over områder og deltemaer.
const OT_DIR = "src/oppgavetrening";
const otKjerne = await readFile(path.join(OT_DIR, "kjerne.js"), "utf8");
const OT = vm.runInNewContext(otKjerne + "\n;({ AREAS, SUBCATS, taskCat, nullstill: () => { LASTCAT = null; } });");
// Laveste nivå der hvert deltema forekommer. Valgsiden viser deltemaer på høyere nivå som grå («fra nivå 2»).
function otNivaer() {
  const ut = {};
  for (const A of OT.AREAS) {
    const S = OT.SUBCATS[A.id];
    if (A.soon || !S || S.byLevel) continue;
    const min = {};
    for (let L = 1; L <= 3; L++) for (let i = 0; i < 300; i++) {
      OT.nullstill();
      const c = OT.taskCat(A.id, A.gen(L, { dir: "mix", method: "begge" }), L);
      if (!(c in min)) min[c] = L;
    }
    ut[A.id] = Object.fromEntries(S.order.map((c) => [c, min[c] || 1]));
  }
  return ut;
}
const otOmrade = (id) => OT.AREAS.find((a) => a.id === id && !a.soon);
// Områdene som hører til et tema på nettsiden: samme kurs og samme navn på gruppen som på temaet
const otForTema = (k, t) => OT.AREAS.filter((a) => !a.soon && (a.course || "Kjemi 1") === k.navn && norm(a.group) === norm(t.navn));
// «salter: Hydrater; stoffmengde» → [{ id, del }]
function otLenker(tekst, linje, advarsler) {
  return String(tekst || "").split(";").map((x) => x.trim()).filter(Boolean).map((x) => {
    const [id, ...rest] = x.split(":"), del = rest.join(":").trim(), A = otOmrade(id.trim().toLowerCase());
    if (!A) { advarsler.push(`Rad ${linje}: ukjent område «${id.trim()}» i kolonnen oppgavetrening`); return null; }
    const liste = OT.SUBCATS[A.id] ? OT.SUBCATS[A.id].order : [];
    const treff = del ? liste.find((d) => norm(d) === norm(del)) : null;
    if (del && !treff) { advarsler.push(`Rad ${linje}: ukjent deltema «${del}» i ${A.id} (kan være: ${liste.join(", ")})`); return { id: A.id, tittel: A.title }; }
    return { id: A.id, del: treff, tittel: A.title };
  }).filter(Boolean);
}
const otHref = (l) => `/oppgavetrening/#${l.id}${l.del ? "/" + encodeURIComponent(l.del) : ""}`;

function parseCSV(text) {
  const rows = [];
  let row = [], field = "", q = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift().map((h) => norm(h).replace(/ø/g, "o").replace(/[^a-z]/g, ""));
  return rows
    .filter((r) => r.some((x) => x.trim()))
    .map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] || "").trim()])));
}

const youtubeId = (s) => {
  const m = s.match(/(?:v=|youtu\.be\/|\/video\/|\/embed\/|\/shorts\/)([\w-]{11})/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(s) ? s : null;
};

const sekunder = (t) => t.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);
const tidstekst = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`;
};
function parseStempler(s) {
  return s.split(/[;\n]/).map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = x.match(/^(\d{1,2}(?::\d{1,2}){1,2})\s*[-–:]?\s*(.+)$/);
    return m ? { s: sekunder(m[1]), tekst: m[2] } : null;
  }).filter(Boolean);
}

const ja = (s) => /^(ja|x|yes|j|1|true)$/i.test(s.trim());

const ikon = (navn, cls = "ico") =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKONER[navn] || ""}</svg>`;

const kort = (s, n = 155) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1)) + " …");

// ---------- Hent data ----------
// Henter en fane fra regnearket (miljøvariabel) eller fra en lokal fil.
async function hentCSV(miljo, fil, kolonne, navn) {
  const url = process.env[miljo];
  if (url) {
    try {
      const res = await fetch(url, { redirect: "follow" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const tekst = await res.text();
      if (!new RegExp(kolonne, "i").test(tekst.split("\n")[0])) throw new Error(`fant ikke kolonnen «${kolonne}» i første rad`);
      console.log(`Hentet ${navn} fra Google Regneark.`);
      return tekst;
    } catch (e) {
      throw new Error(`Klarte ikke å hente ${navn} fra regnearket (${e.message}). Sjekk at ${miljo} er riktig og at regnearket er delt med «Alle med linken».`);
    }
  }
  console.log(`${miljo} er ikke satt. Bruker ${fil}.`);
  return readFile(fil, "utf8");
}

// Datoer fra regnearket kan komme som 2025-01-15, 15.01.2025 eller 15/01/2025. Gjør dem om til ÅÅÅÅ-MM-DD.
function dato(s) {
  s = (s || "").trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}
const DATO_NO = (iso) => new Date(iso + "T12:00").toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" });
// Dagens dato i norsk tid (Netlify bygger i UTC)
const IDAG = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Oslo" }).format(new Date());

function byggData(rader, huskelapp, muntlig = []) {
  const advarsler = [];
  const planlagteIder = new Set();
  const kurs = KURS.map((k) => ({ ...k, temaer: k.temaer.map((t) => ({ ...t, videoer: [], kommer: [] })) }));
  rader.forEach((r, i) => {
    const linje = i + 2;
    const k = kurs.find((x) => norm(x.navn) === norm(r.kurs || "Kjemi 1"));
    if (!k) return advarsler.push(`Rad ${linje}: ukjent kurs «${r.kurs}»`);
    const t = k.temaer.find((x) => norm(x.navn) === norm(r.tema));
    if (!t) return advarsler.push(`Rad ${linje}: ukjent tema «${r.tema}» (legg det til i config.mjs)`);
    const id = youtubeId(r.youtube || "");
    if (!r.tittel) return id ? advarsler.push(`Rad ${linje}: mangler tittel`) : undefined;
    const publisert = dato(r.publisert);
    if (r.publisert && !publisert) advarsler.push(`Rad ${linje}: skjønte ikke datoen «${r.publisert}» (skriv ÅÅÅÅ-MM-DD)`);
    // Planlagt video: ingen lenke ennå, eller publiseringsdato fram i tid
    if (!id || (publisert && publisert > IDAG)) {
      if (id) planlagteIder.add(id);
      t.kommer.push({ tittel: r.tittel, publisert, rekkefolge: parseFloat(r.rekkefolge) || 1000 + i });
      return;
    }
    t.videoer.push({
      id, tittel: r.tittel, beskrivelse: r.beskrivelse || "",
      rekkefolge: parseFloat(r.rekkefolge) || 1000 + i,
      stempler: parseStempler(r.tidsstempler || ""),
      eksamen: ja(r.eksamensrelevant || ""),
      oppgaver: r.oppgaver || "", publisert,
      ov: otLenker(r.oppgavetrening, linje, advarsler),
      stikkord: r.stikkord || "",
    });
  });
  for (const k of kurs) for (const t of k.temaer) {
    t.videoer.sort((a, b) => a.rekkefolge - b.rekkefolge);
    t.kommer.sort((a, b) => a.rekkefolge - b.rekkefolge);
    const brukt = new Set();
    for (const v of t.videoer) {
      let s = slugify(v.tittel) || v.id, n = 2;
      while (brukt.has(s)) s = `${slugify(v.tittel)}-${n++}`;
      brukt.add(s);
      v.slug = s;
      v.sti = `/${k.slug}/${t.slug}/${s}/`;
    }
    t.huskelapp = [];
  }

  // Huskelapp: én rad per formel, begrep eller tips
  huskelapp.forEach((r, i) => {
    const k = kurs.find((x) => norm(x.navn) === norm(r.kurs || "Kjemi 1"));
    const t = k?.temaer.find((x) => norm(x.navn) === norm(r.tema));
    if (!t) return advarsler.push(`Huskelapp rad ${i + 2}: ukjent tema «${r.tema}»`);
    if (!r.tittel && !r.innhold) return;
    const type = /formel/i.test(r.type) ? "formel" : /tips|feil|husk/i.test(r.type) ? "tips" : "begrep";
    t.huskelapp.push({ type, tittel: r.tittel, innhold: r.innhold, forklaring: r.forklaring || "" });
  });

  // Muntlig eksamen: én rad per spørsmål eller forsøk. Temaet «Praktisk arbeid» gjelder hele kurset.
  // Spørsmål med samme «gruppe» i samme tema holdes sammen i treneren,
  // og bare ett av spørsmålene med samme «variant» kommer med i hver runde.
  for (const k of kurs) k.muntlig = [];
  muntlig.forEach((r, i) => {
    const k = kurs.find((x) => norm(x.navn) === norm(r.kurs || "Kjemi 1"));
    if (!k) return advarsler.push(`Muntlig rad ${i + 2}: ukjent kurs «${r.kurs}»`);
    const praktisk = /praktisk/i.test(r.tema || "");
    const t = praktisk ? PRAKTISK : k.temaer.find((x) => norm(x.navn) === norm(r.tema));
    if (!t) return advarsler.push(`Muntlig rad ${i + 2}: ukjent tema «${r.tema}»`);
    if (!r.tekst) return;
    const forsok = /fors/i.test(r.type || "");
    const niva = forsok ? "" : /^h/i.test(r.niva || "") ? "h" : /^m/i.test(r.niva || "") ? "m" : "g";
    const html = forsok ? `<span class="fors-navn">Forklar forsøket: ${esc(r.tekst)}</span>${r.forklaring ? ` ${matte(r.forklaring)}` : ""}` : matte(r.tekst);
    const q = { t: t.slug, n: niva, f: forsok ? 1 : 0, g: r.gruppe ? `${t.slug}/${norm(r.gruppe)}` : "", h: html };
    if (r.variant) q.v = `${t.slug}/${norm(r.variant)}`;   // spørsmål med samme variant er alternativer: ett trekkes hver gang
    k.muntlig.push(q);
  });
  return { kurs, advarsler };
}

// ---------- Maler ----------
let CSS_V = "", JS_V = "", OT_CSS_V = "", OT_JS_V = "";

function side({ tittel, beskrivelse, sti, innhold, jsonld = [], bilde, type = "website", aktiv = "", hode = "", skript = "" }) {
  const url = SITE.url + sti;
  const ld = jsonld.map((x) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...x }).replace(/</g, "\\u003c")}</script>`).join("\n");
  const nav = (href, tekst, key) => `<a href="${href}"${aktiv === key ? ' aria-current="page" class="on"' : ""}>${tekst}</a>`;
  return `<!doctype html>
<html lang="nb">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(tittel)}</title>
<meta name="description" content="${esc(beskrivelse)}">
<link rel="canonical" href="${url}">
<meta property="og:site_name" content="${esc(SITE.navn)}">
<meta property="og:locale" content="nb_NO">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(tittel)}">
<meta property="og:description" content="${esc(beskrivelse)}">
<meta property="og:url" content="${url}">
${bilde ? `<meta property="og:image" content="${bilde}">\n<meta name="twitter:card" content="summary_large_image">` : ""}
<meta name="theme-color" content="#0E5A73">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700&family=Manrope:wght@400;500;600;700&family=JetBrains+Mono:wght@500&display=swap">
<link rel="stylesheet" href="/style.css?v=${CSS_V}">
${/class=\\?"katex\\?"/.test(innhold) ? '<link rel="stylesheet" href="/katex/katex.min.css">' : ""}
${ld}
${hode}
</head>
<body>
<a class="skip" href="#innhold">Hopp til innholdet</a>
<header class="topp">
  <div class="wrap bar">
    <a class="logo" href="/"><span class="logo-mark" aria-hidden="true">SL</span>${esc(SITE.navn)}</a>
    <nav aria-label="Hovedmeny">
      ${nav("/kjemi-1/", "Kjemi 1", "kjemi-1")}
      ${nav("/kjemi-2/", "Kjemi 2", "kjemi-2")}
      ${nav("/oppgavetrening/", "Oppgavetrening", "oppgavetrening")}
      ${nav("/eksamen/", "Øv til eksamen", "eksamen")}
      ${nav("/om/", "Om", "om")}
    </nav>
    <div class="sok" role="search">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="q" type="search" placeholder="Søk, f.eks. «entalpi» eller «mol»" autocomplete="off" aria-label="Søk i videoene">
      <div class="treff" id="treff" hidden></div>
    </div>
  </div>
</header>
<main id="innhold" class="wrap">
${innhold}
</main>
<footer class="bunn">
  <div class="wrap">
    <p><strong>${esc(SITE.navn)}</strong> · Gratis kjemivideoer for videregående skole, laget av <a href="/om/">${esc(SITE.forfatter)}</a>.</p>
    <p><a href="/laerer/">For lærere</a> · <a href="/privatist/">For privatister</a> · <a href="/eksamen/">Øv til eksamen</a> · <a href="${SITE.youtube}" rel="noopener">Følg kanalen på YouTube</a></p>
  </div>
</footer>
<script src="/app.js?v=${JS_V}" defer></script>
${SITE.goatcounter && process.env.CONTEXT === "production" ? `<script data-goatcounter="${SITE.goatcounter}" async src="https://gc.zgo.at/count.js"></script>` : ""}
${skript}
</body>
</html>`;
}

const smuler = (ledd) =>
  `<nav class="smuler" aria-label="Brødsmuler">${ledd.map(([t, h], i) => (i < ledd.length - 1 ? `<a href="${h}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`)).join(" / ")}</nav>`;

const smulerLd = (ledd) => ({
  "@type": "BreadcrumbList",
  itemListElement: ledd.map(([t, h], i) => ({ "@type": "ListItem", position: i + 1, name: t, item: SITE.url + h })),
});

const fremdrift = (ids, tekst = true) =>
  `<div class="fremdrift" data-ids="${ids.join(",")}">${tekst ? `<div class="fremdrift-tekst"><span class="ant">0 av ${ids.length} sett</span><span class="pst">0 %</span></div>` : ""}<div class="linje"><i></i></div></div>`;

const thumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

const settKnapp = (id) => `<button class="dot" type="button" data-sett="${id}" aria-pressed="false" aria-label="Marker som sett"></button>`;

// Huskelapp: formler som kort, begreper som liste, tips til slutt
function huskelappHtml(t) {
  const formler = t.huskelapp.filter((x) => x.type === "formel");
  const begreper = t.huskelapp.filter((x) => x.type === "begrep");
  const tips = t.huskelapp.filter((x) => x.type === "tips");
  return `${formler.length ? `<div class="formler">${formler.map((f) => `<div class="formel${f.innhold.length > 45 ? " bred" : ""}"><span class="formel-navn">${esc(f.tittel)}</span><span class="formel-uttrykk">${tex(f.innhold.replace(/^\$|\$$/g, ""), true)}</span>${f.forklaring ? `<span class="formel-forkl">${matte(f.forklaring)}</span>` : ""}</div>`).join("")}</div>` : ""}
    ${begreper.length ? `<dl class="begreper">${begreper.map((b) => `<div><dt>${esc(b.tittel)}</dt><dd>${matte(b.innhold)}${b.forklaring ? ` <span class="dempet">${matte(b.forklaring)}</span>` : ""}</dd></div>`).join("")}</dl>` : ""}
    ${tips.length ? `<ul class="tips">${tips.map((x) => `<li><strong>${esc(x.tittel)}:</strong> ${matte(x.innhold)}${x.forklaring ? ` ${matte(x.forklaring)}` : ""}</li>`).join("")}</ul>` : ""}`;
}

const malFor = (k, t) => (t.mal || []).map((kode) => k.kompetansemal?.find((m) => m.kode === kode)).filter(Boolean);

function malHtml(k, t) {
  const mal = malFor(k, t);
  if (!mal.length) return "";
  return `<section class="blokk-seksjon" id="kompetansemal">
    <h2>Kompetansemål</h2>
    <p class="dempet">Temaet hjelper deg med disse målene i læreplanen. Eleven skal kunne …</p>
    <ul class="mal">${mal.map((m) => `<li>${esc(m.tekst)}</li>`).join("")}</ul>
    <p class="kilde">Kilde: <a href="${k.laereplan.url}" rel="noopener">${esc(k.laereplan.navn)}</a>, Utdanningsdirektoratet</p>
  </section>`;
}

// ---------- Sider ----------
function forside(data) {
  const kort = data.kurs.map((k) => {
    const ids = k.temaer.flatMap((t) => t.videoer.map((v) => v.id));
    if (!ids.length) {
      return `<div class="kurs-kort snart"><span class="eyebrow">Kurs</span><h2>${esc(k.navn)}</h2><p class="meta">Videoene kommer fortløpende.</p><a class="lenke" href="/${k.slug}/">Les mer</a></div>`;
    }
    const med = k.temaer.filter((t) => t.videoer.length).length;
    return `<a class="kurs-kort" href="/${k.slug}/">
      <span class="eyebrow">Kurs</span><h2>${esc(k.navn)}</h2>
      <div class="mini">${k.temaer.map((t) => `<span style="--c:${t.farge}" class="${t.videoer.length ? "" : "tom"}" title="${esc(t.navn)}">${ikon(t.ikon)}</span>`).join("")}</div>
      <p class="meta">${ids.length} videoer · ${med === k.temaer.length ? `${med} temaer` : `${med} av ${k.temaer.length} temaer`}</p>
      ${fremdrift(ids)}
    </a>`;
  }).join("");
  return side({
    tittel: `Gratis kjemivideoer til Kjemi 1 og Kjemi 2 | ${SITE.navn}`,
    beskrivelse: SITE.beskrivelse,
    sti: "/",
    jsonld: [{ "@type": "WebSite", name: SITE.navn, url: SITE.url + "/", inLanguage: "nb" },
             { "@type": "Organization", name: SITE.navn, url: SITE.url + "/", sameAs: [SITE.youtube] }],
    innhold: `<section class="hero">
      <span class="eyebrow">Kjemi 1 og Kjemi 2 · Videregående</span>
      <h1>Gratis kjemivideoer, forklart steg for steg</h1>
      <p class="ingress">For deg som har kjemi på skolen, øver til eksamen eller tar faget <a href="/privatist/">som privatist</a>. Videoene er sortert etter tema og læreplanen, og du trenger verken konto eller innlogging.</p>
    </section>
    <div class="kurs-rad">${kort}</div>
    <div class="fordeler">
      <div><h3>Sortert etter læreplanen</h3><p>Temaene følger kompetansemålene, og videoene ligger i den rekkefølgen de bygger på hverandre.</p></div>
      <div><h3>Kryss av det du har sett</h3><p>Fremdriften lagres i nettleseren din. Du trenger ingen konto.</p></div>
      <div><h3>Oppgavetrening</h3><p>Oppgaver i hvert tema som lages på nytt hver gang, med hint, løsning og resultat. <a href="/oppgavetrening/">Start å øve</a></p></div>
      <div><h3>Øv til eksamen</h3><p>Velg temaene du skal repetere og sett eksamensdato, så får du en plan. <a href="/eksamen/plan/">Lag planen din</a></p></div>
    </div>`,
  });
}

function kursside(k) {
  const ids = k.temaer.flatMap((t) => t.videoer.map((v) => v.id));
  const ledd = [["Forside", "/"], [k.navn, `/${k.slug}/`]];
  if (!ids.length) {
    return side({
      tittel: `${k.navn} – videoer | ${SITE.navn}`, beskrivelse: k.beskrivelse, sti: `/${k.slug}/`, aktiv: k.slug,
      jsonld: [smulerLd(ledd)],
      innhold: `${smuler(ledd)}<div class="seksjon-topp"><div><span class="eyebrow">Kurs</span><h1>${esc(k.navn)}</h1></div></div>
      <p class="ingress">Videoene til ${esc(k.navn)} kommer etter hvert. De vil ligge her, sortert etter tema på samme måte som i Kjemi 1. <a href="${SITE.youtube}" rel="noopener">Følg kanalen på YouTube</a> for å få beskjed når nye videoer kommer.</p>`,
    });
  }
  const fliser = k.temaer.map((t, i) => {
    if (!t.videoer.length) return t.kommer.length
      ? `<a class="flis tom" style="--c:${t.farge}" href="/${k.slug}/${t.slug}/"><span class="nr">${i + 1}</span>${ikon(t.ikon, "ico stor")}<span class="navn">${esc(t.navn)}</span><span class="ant">${t.kommer.length} kommer snart</span></a>`
      : `<div class="flis tom" style="--c:${t.farge}"><span class="nr">${i + 1}</span>${ikon(t.ikon, "ico stor")}<span class="navn">${esc(t.navn)}</span><span class="ant">Kommer</span></div>`;
    const tids = t.videoer.map((v) => v.id);
    return `<a class="flis" style="--c:${t.farge}" href="/${k.slug}/${t.slug}/" data-ids="${tids.join(",")}"><span class="nr">${i + 1}</span><span class="ferdig">✓ Fullført</span>${ikon(t.ikon, "ico stor")}<span class="navn">${esc(t.navn)}</span><span class="ant">${t.videoer.length} videoer${t.kommer.length ? ` · ${t.kommer.length} kommer` : ""}</span>${fremdrift(tids, false)}</a>`;
  }).join("");
  const alle = k.temaer.filter((t) => t.videoer.length).map((t) => `<section class="alle-gruppe" style="--c:${t.farge}">
      <h3><a href="/${k.slug}/${t.slug}/">${ikon(t.ikon)}${esc(t.navn)}</a></h3>
      <ol>${t.videoer.map((v) => `<li>${settKnapp(v.id)}<a href="${v.sti}">${esc(v.tittel)}</a></li>`).join("")}</ol>
    </section>`).join("");
  const malListe = (k.kompetansemal || []).length ? `<h2 class="under" id="kompetansemal">Kompetansemål i ${esc(k.navn)}</h2>
    <p class="ingress">Slik henger temaene sammen med kompetansemålene i læreplanen. Eleven skal kunne …</p>
    ${malOversikt(k)}` : "";
  return side({
    tittel: `${k.navn} – gratis videoer sortert etter tema | ${SITE.navn}`,
    beskrivelse: k.beskrivelse, sti: `/${k.slug}/`, aktiv: k.slug,
    jsonld: [smulerLd(ledd), {
      "@type": "Course", name: k.navn, description: k.beskrivelse, inLanguage: "nb",
      provider: { "@type": "Organization", name: SITE.navn, url: SITE.url + "/" },
      hasCourseInstance: { "@type": "CourseInstance", courseMode: "online", courseWorkload: "PT10H" },
      offers: { "@type": "Offer", price: 0, priceCurrency: "NOK", category: "Free" },
    }],
    innhold: `${smuler(ledd)}
    <div class="seksjon-topp"><div><span class="eyebrow">Kurs</span><h1>${esc(k.navn)}</h1></div><div class="seksjon-fremdrift">${fremdrift(ids)}</div></div>
    <p class="ingress">${esc(k.beskrivelse)}</p>
    <div class="fliser">${fliser}</div>
    <h2 class="under">Alle videoer i ${esc(k.navn)}</h2>
    <div class="alle">${alle}</div>
    ${malListe}`,
  });
}

function malOversikt(k) {
  return `<ul class="mal-oversikt">${k.kompetansemal.map((m) => {
      const temaer = m.gjennomgaende ? [] : k.temaer.filter((t) => (t.mal || []).includes(m.kode));
      const merke = m.gjennomgaende ? `<span class="mal-tema gjennom">Gjennomgående i alle temaer</span>`
        : temaer.map((t) => `<a class="mal-tema" style="--c:${t.farge}" href="/${k.slug}/${t.slug}/">${ikon(t.ikon)}${esc(t.navn)}</a>`).join("");
      return `<li><p>${esc(m.tekst)}</p><div class="mal-temaer">${merke}</div></li>`;
    }).join("")}</ul>
    <p class="kilde">Kilde: <a href="${k.laereplan.url}" rel="noopener">${esc(k.laereplan.navn)}</a>, Utdanningsdirektoratet</p>`;
}

function kommerHtml(t) {
  return t.kommer.map((v) => `<li class="vkort kommer">
      <div class="vbilde"><span>Kommer snart</span></div>
      <div class="vtekst"><h2>${esc(v.tittel)}</h2>
        <div class="merker"><span class="merke snart">${v.publisert ? `Kommer ${DATO_NO(v.publisert)}` : "Kommer snart"}</span></div></div>
    </li>`).join("");
}

// Boks på temasiden: lenker til oppgavetreningen for temaet
function muntligKnapp(k, t) {
  if (!k.muntlig?.some((m) => m.t === t.slug)) return "";
  return `<p class="muntlig-knapp"><a class="knapp" href="/muntlig-eksamen/#tema=${t.slug}">Øv på muntlige spørsmål i ${esc(t.navn)} →</a></p>`;
}

function ovBoks(k, t) {
  const omr = otForTema(k, t);
  if (!omr.length) return "";
  return `<section class="ov-boks" style="--c:${t.farge}">
    <div class="ov-topp"><h2>Øv på dette temaet</h2><p>Oppgaver som lages på nytt hver gang, med hint og løsning. Velg nivå 1–3.</p></div>
    <div class="ov-lenker">${omr.map((a) => `<a href="/oppgavetrening/#${a.id}"><strong>${esc(a.title)}</strong><span>${esc(a.desc)}</span></a>`).join("")}</div>
    ${omr.length > 1 ? `<p class="ov-blandet"><a href="/oppgavetrening/#bland/${omr.map((a) => a.id).join(",")}">Øv på alle ${omr.length} om hverandre →</a></p>` : ""}
  </section>`;
}

function temaside(k, t, nr) {
  const ledd = [["Forside", "/"], [k.navn, `/${k.slug}/`], [t.navn, `/${k.slug}/${t.slug}/`]];
  const sti = `/${k.slug}/${t.slug}/`;
  if (!t.videoer.length) {
    return side({
      tittel: `${t.navn} – ${k.navn} | ${SITE.navn}`, beskrivelse: `${t.beskrivelse} Videoer til ${k.navn}.`, sti, aktiv: k.slug,
      jsonld: [smulerLd(ledd)],
      innhold: `${smuler(ledd)}<div class="tema-topp" style="--c:${t.farge}"><div class="tema-ikon">${ikon(t.ikon)}</div><div><span class="eyebrow">Tema ${nr} · ${esc(k.navn)}</span><h1>${esc(t.navn)}</h1></div></div>
      <p class="ingress">${esc(t.beskrivelse)}</p><p class="ingress">Videoene til dette temaet kommer snart.</p>
      ${ovBoks(k, t)}
      ${muntligKnapp(k, t)}
      ${t.kommer.length ? `<ol class="vliste" style="--c:${t.farge}">${kommerHtml(t)}</ol>` : ""}`,
    });
  }
  const ids = t.videoer.map((v) => v.id);
  const liste = t.videoer.map((v, i) => `<li class="vkort">
      <a class="vbilde" href="${v.sti}" tabindex="-1" aria-hidden="true"><img src="${thumb(v.id)}" alt="" loading="lazy" width="480" height="360"><span class="vnr">${i + 1}</span></a>
      <div class="vtekst">
        <h2><a href="${v.sti}">${esc(v.tittel)}</a></h2>
        ${v.beskrivelse ? `<p>${esc(v.beskrivelse)}</p>` : ""}
        ${v.eksamen ? `<div class="merker"><span class="merke">Eksamensviktig</span></div>` : ""}
      </div>
      ${settKnapp(v.id)}
    </li>`).join("");
  return side({
    tittel: `${t.navn} – gratis videoer i ${k.navn} | ${SITE.navn}`,
    beskrivelse: kort(`${t.navn} i ${k.navn}: ${t.videoer.length} gratis videoer i anbefalt rekkefølge. ${t.beskrivelse}`),
    sti, aktiv: k.slug, bilde: thumb(t.videoer[0].id),
    jsonld: [smulerLd(ledd), {
      "@type": "ItemList", name: `${t.navn} – ${k.navn}`,
      itemListElement: t.videoer.map((v, i) => ({ "@type": "ListItem", position: i + 1, url: SITE.url + v.sti, name: v.tittel })),
    }],
    innhold: `${smuler(ledd)}
    <div class="tema-topp" style="--c:${t.farge}"><div class="tema-ikon">${ikon(t.ikon)}</div><div><span class="eyebrow">Tema ${nr} · ${esc(k.navn)} · ${t.videoer.length} videoer</span><h1>${esc(t.navn)}</h1></div></div>
    <div class="tema-intro"><p class="ingress">${esc(t.beskrivelse)}</p><div class="tema-fremdrift">${fremdrift(ids)}</div></div>
    ${t.huskelapp.length ? `<details class="huskelapp" style="--c:${t.farge}">
      <summary><span>Huskelapp</span><span class="dempet">Formler og begreper i ${esc(t.navn)}</span></summary>
      <div class="huskelapp-innhold">${huskelappHtml(t)}
        <p><a href="/${k.slug}/${t.slug}/huskelapp/">Åpne huskelappen på egen side for utskrift</a></p>
      </div>
    </details>` : ""}
    ${muntligKnapp(k, t)}
    ${ovBoks(k, t)}
    <ol class="vliste" style="--c:${t.farge}">${liste}${kommerHtml(t)}</ol>
    <p class="start-her"><a class="knapp primar" href="${t.videoer[0].sti}">Start med første video →</a></p>
    ${malHtml(k, t)}`,
  });
}

const PRAKTISK = { slug: "praktisk-arbeid", navn: "Praktisk arbeid", farge: "#0E5A73" };

function muntligside(data) {
  const k = data.kurs[0];
  const ledd = [["Forside", "/"], ["Øv til eksamen", "/eksamen/"], ["Muntlig eksamen", "/muntlig-eksamen/"]];
  const temaer = [...k.temaer, PRAKTISK].filter((t) => k.muntlig.some((m) => m.t === t.slug));
  const antall = new Set(k.muntlig.filter((m) => !m.f).map((m, i) => m.v || i)).size;
  const info = Object.fromEntries(temaer.map((t) => [t.slug, { navn: t.navn, farge: t.farge, sti: t === PRAKTISK ? "" : `/${k.slug}/${t.slug}/` }]));
  const json = JSON.stringify({ temaer: info, sporsmal: k.muntlig }).replace(/</g, "\\u003c");
  return side({
    tittel: `Øv til muntlig eksamen i Kjemi 1 – gratis øvingsspørsmål | ${SITE.navn}`,
    beskrivelse: kort(`Øv til muntlig-praktisk eksamen i Kjemi 1 med ${antall} gratis øvingsspørsmål. Velg temaer og nivå, og få ett spørsmål om gangen, med oppfølgingsspørsmål og forsøk du bør kunne forklare.`),
    sti: "/muntlig-eksamen/", aktiv: "eksamen",
    jsonld: [smulerLd(ledd)],
    innhold: `${smuler(ledd)}
    <section class="hero smal">
      <span class="eyebrow">${esc(k.navn)} · Muntlig-praktisk eksamen</span>
      <h1>Øv på muntlig eksamen</h1>
      <p class="ingress">Velg temaer og nivå, så får du ett spørsmål om gangen, slik som på eksamen. Svar høyt med egne ord, og vurder selv om du kan det. Spørsmålene passer også når du skal forberede deg til en fagsamtale.</p>
    </section>
    <div class="trener" id="muntlig">
      <div class="panel trener-valg" id="mt-valg">
        <div>
          <div class="trener-rad"><h2 class="steg">1. Velg temaer</h2><button type="button" class="lenkeknapp" id="mt-alle">Velg alle</button></div>
          <div class="chips">${temaer.map((t) => `<button type="button" class="chip" style="--c:${t.farge}" data-mt-tema="${t.slug}" aria-pressed="false">${t.ikon ? ikon(t.ikon) : ""}${esc(t.navn)}</button>`).join("")}</div>
        </div>
        <div>
          <h2 class="steg">2. Velg nivå</h2>
          <div class="chips">${[["g", "Grunnleggende"], ["m", "Middels"], ["h", "Høy"]].map(([n, navn]) => `<button type="button" class="chip niva-chip niva-${n}" data-mt-niva="${n}" aria-pressed="true">${navn}</button>`).join("")}</div>
        </div>
        <label class="avkryss"><input type="checkbox" id="mt-forsok" checked> Ta med forsøk du bør kunne forklare</label>
        <div>
          <h2 class="steg">3. Velg lengde</h2>
          <div class="chips">${[["5", "5 spørsmål"], ["10", "10 spørsmål"], ["20", "20 spørsmål"], ["alle", "Alle"], ["t10", "10 min"], ["t20", "20 min"], ["t30", "30 min"], ["endelos", "Endeløs"]].map(([v, navn]) => `<button type="button" class="chip" data-mt-len="${v}" aria-pressed="false">${navn}</button>`).join("")}</div>
        </div>
        <div class="trener-start"><button type="button" class="knapp primar" id="mt-start" disabled>Start</button><span class="dempet" id="mt-antall"></span></div>
      </div>
      <div class="panel trener-kort" id="mt-kort" hidden></div>
    </div>
    <noscript><p>Treneren trenger JavaScript.</p></noscript>
    <section class="blokk-seksjon">
      <h2>Slik øver du</h2>
      <ul class="steg-liste">
        <li><strong>Svar høyt.</strong> Si svaret med egne ord, som om du sitter på eksamen. Det er noe helt annet enn å lese det.</li>
        <li><strong>Vær ærlig med deg selv.</strong> Trykk «Må øve mer» hvis du er usikker. Til slutt kan du øve bare på de spørsmålene.</li>
        <li><strong>Bruk fagbegreper og tegninger.</strong> Tegn modeller, energidiagrammer og strukturformler når du forklarer.</li>
        <li><strong>Øv sammen med noen.</strong> La noen andre lese spørsmålene for deg, slik som en sensor.</li>
        <li><strong>Står du fast?</strong> Se videoene i temaet og bruk huskelappen, og prøv spørsmålet på nytt.</li>
      </ul>
    </section>
    <script type="application/json" id="muntlig-data">${json}</script>`,
  });
}

function eksamenvalg() {
  const ledd = [["Forside", "/"], ["Øv til eksamen", "/eksamen/"]];
  const valg = [
    ["/muntlig-eksamen/", "Øv på muntlig eksamen", "Velg temaer og nivå, og svar på ett spørsmål om gangen, slik som på en muntlig-praktisk eksamen.", "Start muntlig øving", '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'],
    ["/eksamen/plan/", "Lag en repetisjonsplan", "Velg temaer, eksamensdato og øvingsdager, så får du en plan for hver dag med videoer, oppgaver og muntlig øving.", "Lag planen din", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9v6l5-3z"/>'],
    ["/oppgavetrening/", "Øv med oppgaver", "Regn oppgaver som lages på nytt hver gang, med hint, løsning og tre nivåer.", "Gå til oppgavetreningen", '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'],
  ];
  return side({
    tittel: `Øv til eksamen i kjemi – muntlig, videoer og oppgaver | ${SITE.navn}`,
    beskrivelse: "Øv gratis til eksamen i kjemi: øvingsspørsmål til muntlig eksamen, en repetisjonsplan med videoer, og oppgavetrening med hint og løsning.",
    sti: "/eksamen/", aktiv: "eksamen",
    jsonld: [smulerLd(ledd)],
    innhold: `${smuler(ledd)}
    <section class="hero smal">
      <span class="eyebrow">Repetisjon</span>
      <h1>Øv til eksamen</h1>
      <p class="ingress">Velg hvordan du vil øve. Alt er gratis, og du trenger ingen konto. Tar du faget som privatist? <a href="/privatist/">Les mer her</a>.</p>
    </section>
    <div class="valgkort">${valg.map(([href, tittel, tekst, knapp, svg]) => `<a class="valg" href="${href}">
        <svg class="valg-ikon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg}</svg>
        <h2>${tittel}</h2><p>${tekst}</p><span class="knapp primar">${knapp} →</span></a>`).join("")}</div>`,
  });
}

function huskelappside(k, t) {
  const sti = `/${k.slug}/${t.slug}/huskelapp/`;
  const ledd = [["Forside", "/"], [k.navn, `/${k.slug}/`], [t.navn, `/${k.slug}/${t.slug}/`], ["Huskelapp", sti]];
  return side({
    tittel: `Huskelapp: ${t.navn} – ${k.navn} | ${SITE.navn}`,
    beskrivelse: kort(`Huskelapp i ${t.navn} for ${k.navn}: de viktigste formlene, begrepene og tipsene samlet på én side.`),
    sti, aktiv: k.slug,
    jsonld: [smulerLd(ledd)],
    innhold: `${smuler(ledd)}
    <article class="huskelapp-side" style="--c:${t.farge}">
      <div class="tema-topp"><div class="tema-ikon">${ikon(t.ikon)}</div><div><span class="eyebrow">Huskelapp · ${esc(k.navn)}</span><h1>${esc(t.navn)}</h1></div></div>
      ${huskelappHtml(t)}
      <p class="skjul-utskrift"><a href="/${k.slug}/${t.slug}/">← Tilbake til videoene i ${esc(t.navn)}</a></p>
      <p class="kun-utskrift">${esc(SITE.navn)} · ${SITE.url.replace(/^https?:\/\//, "")}</p>
    </article>`,
  });
}

function omside() {
  const ledd = [["Forside", "/"], ["Om", "/om/"]];
  return side({
    tittel: `Om ${SITE.navn} og ${SITE.forfatter}`,
    beskrivelse: `${SITE.navn} er laget av ${SITE.forfatter}, kjemilærer ved Sandefjord videregående skole. Videoene er en støtte til undervisningen i Kjemi 1 og Kjemi 2.`,
    sti: "/om/", aktiv: "om", bilde: SITE.bilde ? SITE.url + SITE.bilde : undefined,
    jsonld: [smulerLd(ledd), {
      "@type": "AboutPage", name: `Om ${SITE.navn}`, url: SITE.url + "/om/",
      mainEntity: {
        "@type": "Person", name: SITE.forfatter, jobTitle: "Lærer",
        ...(SITE.bilde ? { image: SITE.url + SITE.bilde } : {}),
        worksFor: { "@type": "EducationalOrganization", name: "Sandefjord videregående skole" },
        alumniOf: { "@type": "CollegeOrUniversity", name: "OsloMet – storbyuniversitetet" },
        knowsAbout: ["Kjemi", "Naturfag", "Matematikk"], sameAs: [SITE.youtube],
      },
    }],
    innhold: `${smuler(ledd)}
    <div class="om">
      <div class="om-bilde">${SITE.bilde ? `<img src="${SITE.bilde}" alt="${esc(SITE.forfatter)}" width="640" height="800">` : `<span aria-hidden="true">BT</span>`}</div>
      <div class="om-tekst">
        <span class="eyebrow">Om meg</span>
        <h1>Hei, jeg heter ${esc(SITE.forfatter)}</h1>
        <p class="ingress">Jeg er lærer ved Sandefjord videregående skole, der jeg underviser i Kjemi 1, Kjemi 2, naturfag og matematikk. Jeg er utdannet ingeniør i kjemi og bioteknologi ved OsloMet.</p>
        <h2>Hvorfor jeg lager videoene</h2>
        <p>Videoene er laget som en ressurs til min egen kjemiundervisning. De er ment som en støtte til undervisningen og fungerer best sammen med andre måter å lære på, som å jobbe med oppgaver og å samarbeide med andre.</p>
        <h2>Slik kan du bruke siden</h2>
        <ul>
          <li>Følg videoene i hvert tema i anbefalt rekkefølge, eller bruk søket for å finne akkurat det du trenger.</li>
          <li>Bruk huskelappen for hvert tema når du repeterer formler og begreper.</li>
          <li>Bruk oppgavetreningen for å øve på det du har sett i videoene.</li>
          <li>Bruk <a href="/eksamen/plan/">repetisjonsplanen</a> for å lage en plan før prøver og eksamen.</li>
        </ul>
        <p><a class="knapp primar" href="${SITE.youtube}" rel="noopener">Se kanalen på YouTube</a></p>
      </div>
    </div>`,
  });
}

function videoside(k, t, v, i) {
  const ledd = [["Forside", "/"], [k.navn, `/${k.slug}/`], [t.navn, `/${k.slug}/${t.slug}/`], [v.tittel, v.sti]];
  const forrige = t.videoer[i - 1], neste = t.videoer[i + 1];
  const watch = `https://www.youtube.com/watch?v=${v.id}`;
  const desc = v.beskrivelse || `${v.tittel} – video ${i + 1} av ${t.videoer.length} i temaet ${t.navn}, ${k.navn}.`;
  const videoLd = {
    "@type": "VideoObject", name: `${v.tittel} – ${t.navn} – ${k.navn}`, description: desc,
    thumbnailUrl: [thumb(v.id)], embedUrl: `https://www.youtube.com/embed/${v.id}`, url: SITE.url + v.sti,
    inLanguage: "nb", isFamilyFriendly: true, educationalLevel: "Videregående skole",
    learningResourceType: "Video", about: [t.navn, k.navn, "Kjemi"],
    publisher: { "@type": "Organization", name: SITE.navn, url: SITE.url + "/" },
  };
  if (v.publisert) videoLd.uploadDate = v.publisert;
  if (v.stempler.length) {
    videoLd.hasPart = v.stempler.map((s, j) => ({
      "@type": "Clip", name: s.tekst, startOffset: s.s,
      ...(v.stempler[j + 1] ? { endOffset: v.stempler[j + 1].s } : {}),
      url: `${watch}&t=${s.s}s`,
    }));
  }
  const stempler = v.stempler.length
    ? `<ul class="stempler">${v.stempler.map((s) => `<li><a href="${watch}&t=${s.s}s" data-t="${s.s}"><code>${tidstekst(s.s)}</code>${esc(s.tekst)}</a></li>`).join("")}</ul>`
    : "";
  return side({
    tittel: `${v.tittel} – ${t.navn} – ${k.navn} | ${SITE.navn}`,
    beskrivelse: kort(desc), sti: v.sti, aktiv: k.slug, bilde: thumb(v.id), type: "video.other",
    jsonld: [smulerLd(ledd), videoLd],
    innhold: `${smuler(ledd)}
    <div class="video-side" style="--c:${t.farge}">
      <article class="spiller">
        <div class="skjerm" data-yt="${v.id}">
          <iframe id="yt-spiller" src="https://www.youtube-nocookie.com/embed/${v.id}?rel=0&amp;playsinline=1&amp;enablejsapi=1" title="${esc(v.tittel)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
        </div>
        <div class="spiller-tekst">
          <span class="eyebrow">${esc(t.navn)} · Video ${i + 1} av ${t.videoer.length}</span>
          <div class="spiller-topp">
            <h1>${esc(v.tittel)}</h1>
            <button class="sett-knapp" type="button" data-sett="${v.id}" aria-pressed="false"><span class="dot-ikon"></span><span class="tekst">Marker som sett</span></button>
          </div>
          ${v.beskrivelse ? `<p class="beskr">${esc(v.beskrivelse)}</p>` : ""}
          ${v.eksamen ? `<p><span class="merke">Eksamensviktig</span></p>` : ""}
          ${stempler ? `<section class="blokk"><h2>Innhold i videoen</h2>${stempler}</section>` : ""}
          ${v.ov.length ? `<section class="blokk ov-video"><h2>Oppgavetrening</h2>${v.ov.map((l) => `<a class="knapp" href="${otHref(l)}">Øv på ${esc((l.del || l.tittel).charAt(0).toLowerCase() + (l.del || l.tittel).slice(1))} →</a>`).join(" ")}</section>` : ""}
          ${v.oppgaver ? `<section class="blokk"><h2>Oppgaver</h2><a class="oppgave" href="${esc(v.oppgaver)}" rel="noopener">Åpne oppgaver til denne videoen</a></section>` : ""}
          <div class="navrad">
            ${forrige ? `<a class="knapp" href="${forrige.sti}" rel="prev">← Forrige</a>` : `<span></span>`}
            ${neste ? `<a class="knapp primar" href="${neste.sti}" rel="next">Neste video →</a>` : `<a class="knapp primar" href="/${k.slug}/">Tilbake til ${esc(k.navn)}</a>`}
          </div>
          <p class="yt-lenke"><a href="${watch}" rel="noopener">Se videoen på YouTube</a></p>
        </div>
      </article>
      <aside class="sideliste" aria-label="Videoer i ${esc(t.navn)}">
        <div class="sideliste-topp"><a href="/${k.slug}/${t.slug}/"><strong>${esc(t.navn)}</strong></a>${fremdrift(t.videoer.map((x) => x.id))}</div>
        <ol>${t.videoer.map((x, j) => `<li class="${x.id === v.id ? "her" : ""}"><span class="n">${j + 1}</span><a href="${x.sti}"${x.id === v.id ? ' aria-current="page"' : ""}>${esc(x.tittel)}</a>${settKnapp(x.id)}</li>`).join("")}</ol>
      </aside>
    </div>`,
  });
}

function laererside(data, qr) {
  const ledd = [["Forside", "/"], ["For lærere", "/laerer/"]];
  const lenke = (navn, sti, farge, ikonNavn) => `<li style="--c:${farge}">${ikonNavn ? ikon(ikonNavn) : "<span></span>"}<a href="${sti}">${esc(navn)}</a><code>${esc(SITE.url.replace(/^https?:\/\//, "") + sti)}</code><button type="button" class="knapp liten" data-kopier="${SITE.url + sti}">Kopier lenke</button></li>`;
  const kurs = data.kurs.filter((k) => k.temaer.some((t) => t.videoer.length));
  const deling = kurs.map((k) => `<h3>${esc(k.navn)}</h3><ul class="del-liste">
      ${lenke(`Alle temaene i ${k.navn}`, `/${k.slug}/`, "var(--aksent)")}
      ${k.temaer.filter((t) => t.videoer.length).map((t) => lenke(t.navn, `/${k.slug}/${t.slug}/`, t.farge, t.ikon)).join("")}
    </ul>`).join("");
  return side({
    tittel: `For lærere – gratis kjemivideoer til undervisningen | ${SITE.navn}`,
    beskrivelse: "Gratis kjemivideoer, oppgavetrening og huskelapper til Kjemi 1 og Kjemi 2. Del lenker med elevene, bruk ressursene i undervisningen og skriv ut en plakat med QR-kode.",
    sti: "/laerer/", aktiv: "laerer",
    jsonld: [smulerLd(ledd)],
    innhold: `${smuler(ledd)}
    <section class="hero smal">
      <span class="eyebrow">For lærere</span>
      <h1>Bruk videoene gratis i undervisningen</h1>
      <p class="ingress">Jeg lager videoene til min egen kjemiundervisning ved Sandefjord videregående skole. Du er hjertelig velkommen til å bruke dem med dine elever også. Alt er gratis, og elevene trenger ingen konto.</p>
    </section>

    <section class="blokk-seksjon">
      <h2>Slik kan du bruke siden</h2>
      <div class="bruk">
        <div><h3>Omvendt undervisning</h3><p>Elevene ser videoen hjemme, og dere bruker timen på oppgaver, forsøk og samtale.</p></div>
        <div><h3>Repetisjon</h3><p>Før prøver og eksamen kan elevene lage sin egen <a href="/eksamen/plan/">repetisjonsplan</a> med videoer, huskelapper, oppgaver og muntlig øving for hver dag.</p></div>
        <div><h3>Elever som har vært borte</h3><p>Send lenken til temaet, så kan eleven ta igjen det de gikk glipp av.</p></div>
        <div><h3>Eget tempo</h3><p>Elevene kan pause, spole tilbake og se videoene så mange ganger de trenger.</p></div>
        <div><h3>Oppgavetrening i timen</h3><p><a href="/oppgavetrening/">Oppgavetreningen</a> lager nye oppgaver hver gang, med hint og løsning. Den passer godt til mengdetrening i timen.</p></div>
        <div><h3>Fagsamtaler</h3><p><a href="/muntlig-eksamen/">Øv på muntlig eksamen</a> passer også når elevene skal forberede seg til fagsamtaler. De kan velge tema og nivå og øve på å forklare med egne ord, alene eller to og to.</p></div>
      </div>
      <p class="merknad">Videoene er ment som en støtte til undervisningen. De fungerer best sammen med andre måter å lære på, som oppgaveregning og samarbeid.</p>
    </section>

    <section class="blokk-seksjon">
      <h2>Del lenker med elevene</h2>
      <p>Lim lenkene inn i Itslearning, Canvas, Teams eller en ukeplan. Hvert tema har sin egen side med videoene i anbefalt rekkefølge.</p>
      ${deling}
      <h3>Annet</h3>
      <ul class="del-liste">
        ${lenke("Oppgavetrening", "/oppgavetrening/", "var(--aksent)")}
        ${lenke("Øv til eksamen", "/eksamen/", "var(--aksent)")}
        ${lenke("Øv til muntlig eksamen", "/muntlig-eksamen/", "var(--aksent)")}
        ${lenke("For privatister", "/privatist/", "var(--aksent)")}
      </ul>
    </section>

    <section class="blokk-seksjon plakat-omtale">
      <div class="plakat-mini">${qr}</div>
      <div>
        <h2>Plakat til klasserommet</h2>
        <p>Skriv ut en A4-plakat med QR-kode, så finner elevene siden rett fra mobilen.</p>
        <p><a class="knapp primar" href="/laerer/plakat/">Åpne plakaten</a></p>
      </div>
    </section>

    <section class="blokk-seksjon">
      <h2>Personvern</h2>
      <p>Elevene trenger ingen konto eller innlogging. Det de krysser av som sett, lagres bare i nettleseren deres og sendes ikke til noen. Videoene spilles av fra YouTube med YouTubes personvernvennlige avspiller. Besøk på siden telles anonymt med GoatCounter, uten informasjonskapsler og uten at personopplysninger lagres.</p>
    </section>

    <section class="blokk-seksjon">
      <h2>Tilbakemeldinger</h2>
      <p>Har du forslag, eller har du funnet en feil? Skriv gjerne en kommentar på <a href="${SITE.youtube}" rel="noopener">YouTube-kanalen</a>.</p>
    </section>`,
  });
}

function plakatside(qr) {
  const adresse = SITE.url.replace(/^https?:\/\//, "");
  return side({
    tittel: `Plakat med QR-kode | ${SITE.navn}`,
    beskrivelse: "Plakat med QR-kode til Se og lær realfag, til å skrive ut og henge opp i klasserommet.",
    sti: "/laerer/plakat/", aktiv: "laerer",
    jsonld: [smulerLd([["Forside", "/"], ["For lærere", "/laerer/"], ["Plakat", "/laerer/plakat/"]])],
    innhold: `${smuler([["Forside", "/"], ["For lærere", "/laerer/"], ["Plakat", "/laerer/plakat/"]])}
    <p class="skjul-utskrift plakat-hjelp">Plakaten passer på ett A4-ark. <button type="button" class="knapp primar" data-skriv-ut>Skriv ut plakaten</button></p>
    <article class="plakat">
      <div class="plakat-logo"><span class="logo-mark" aria-hidden="true">SL</span>${esc(SITE.navn)}</div>
      <h1>Gratis<br>kjemivideoer</h1>
      <p class="plakat-under">Kjemi 1 og Kjemi 2 · videregående</p>
      <div class="plakat-qr">${qr}</div>
      <p class="plakat-adresse">${esc(adresse)}</p>
      <ul class="plakat-punkter">
        <li>Videoer sortert etter tema</li><li>Oppgavetrening</li><li>Huskelapper</li><li>Øv til eksamen</li><li>Ingen innlogging</li>
      </ul>
      <p class="plakat-fot">Skann koden med kameraet på mobilen</p>
    </article>`,
  });
}

function privatistside(data) {
  const k = data.kurs[0]; // Kjemi 1
  const ledd = [["Forside", "/"], ["For privatister", "/privatist/"]];
  const antall = k.temaer.reduce((a, t) => a + t.videoer.length, 0);
  const temaListe = k.temaer.map((t, i) => {
    const status = t.videoer.length
      ? `${t.videoer.length} videoer${t.kommer.length ? ` · ${t.kommer.length} kommer` : ""}`
      : t.kommer.length ? `${t.kommer.length} kommer snart` : "Kommer";
    const navn = t.videoer.length || t.kommer.length ? `<a href="/${k.slug}/${t.slug}/">${esc(t.navn)}</a>` : esc(t.navn);
    return `<li class="${t.videoer.length ? "" : "ikke-klar"}" style="--c:${t.farge}"><span class="nr">${i + 1}</span>${ikon(t.ikon)}<span class="navn">${navn}</span><span class="status">${status}</span></li>`;
  }).join("");
  const sporsmal = [
    ["Koster det noe?", "Nei. Alle videoene, huskelappene og oppgavetreningen er gratis. Videoene spilles av fra YouTube, så det kan komme reklame i dem."],
    ["Må jeg lage konto eller logge inn?", "Nei. Det du krysser av som sett, lagres bare i nettleseren på maskinen eller mobilen du bruker."],
    ["Dekker videoene hele Kjemi 1?", "Ja. Videoene går gjennom alle temaene i Kjemi 1, i den rekkefølgen stoffet bygger på hverandre. Under ser du temaene og hvilke kompetansemål hvert tema hører til."],
    ["Holder det å se videoene?", "Videoene er laget som en støtte. Du lærer mest hvis du også regner oppgaver og øver på å forklare stoffet med egne ord. Siden eksamen er muntlig-praktisk, bør du også øve på å forklare forsøk og hva som skjer i dem."],
  ];
  return side({
    tittel: `Privatisteksamen i Kjemi 1 – gratis videoer | ${SITE.navn}`,
    beskrivelse: kort(`Skal du ta Kjemi 1 som privatist? Her er ${antall} gratis videoer sortert etter tema og læreplanen, med huskelapper, oppgavetrening og en egen repetisjonsplan. Ingen innlogging.`),
    sti: "/privatist/", aktiv: "privatist",
    jsonld: [smulerLd(ledd), {
      "@type": "FAQPage",
      mainEntity: sporsmal.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    }],
    innhold: `${smuler(ledd)}
    <section class="hero smal">
      <span class="eyebrow">For privatister</span>
      <h1>Privatisteksamen i Kjemi 1? Øv gratis her</h1>
      <p class="ingress">Når du tar faget som privatist, må du lære stoffet på egen hånd. Her finner du ${antall} gratis videoer som går gjennom Kjemi 1 tema for tema, i den rekkefølgen stoffet bygger på hverandre.</p>
      <ul class="punkter">
        <li>Gratis</li><li>Ingen konto eller innlogging</li><li>Sortert etter læreplanen</li><li>Huskelapper og oppgavetrening</li>
      </ul>
      <p><a class="knapp primar" href="/${k.slug}/">Gå til videoene i Kjemi 1</a> <a class="knapp" href="/muntlig-eksamen/">Øv til muntlig eksamen</a> <a class="knapp" href="/eksamen/plan/">Lag en repetisjonsplan</a></p>
    </section>

    <section class="blokk-seksjon">
      <h2>Om eksamen i Kjemi 1</h2>
      <p>Eksamen i Kjemi 1 er muntlig-praktisk, både for elever og for privatister. Du må altså kunne forklare kjemien muntlig og vise at du forstår praktisk arbeid og forsøk. Hvordan eksamen er lagt opp, kan variere litt mellom fylkene. Les derfor informasjonen fra privatistkontoret i fylket ditt, og se <a href="${k.laereplan.url}" rel="noopener">læreplanen og vurderingsordningen hos Udir</a>.</p>
    </section>

    <section class="blokk-seksjon">
      <h2>Slik bruker du siden</h2>
      <ol class="steg-liste">
        <li><strong>Lag en plan.</strong> Gå til <a href="/eksamen/plan/">repetisjonsplanen</a>, velg temaene, eksamensdatoen og hvilke dager du vil øve. Da får du en plan for hver dag, og du kan legge den i kalenderen.</li>
        <li><strong>Ta ett tema om gangen.</strong> Se videoene i rekkefølge og kryss dem av etter hvert.</li>
        <li><strong>Øv på oppgaver.</strong> Bruk <a href="/oppgavetrening/">oppgavetreningen</a> etter videoene, og huskelappen når du repeterer formler og begreper.</li>
        <li><strong>Øv på å forklare.</strong> Bruk <a href="/muntlig-eksamen/">øvingsspørsmålene til muntlig eksamen</a>, og svar høyt med egne ord.</li>
      </ol>
    </section>

    <section class="blokk-seksjon">
      <h2>Temaene i Kjemi 1</h2>
      <p>Kjemi 1 har ${k.temaer.length} temaer. Trykk på et tema for å se videoene.</p>
      <ol class="tema-status">${temaListe}</ol>
    </section>

    <section class="blokk-seksjon">
      <h2>Spørsmål og svar</h2>
      <div class="faq">${sporsmal.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
    </section>

    <section class="blokk-seksjon">
      <h2>Kompetansemålene i Kjemi 1</h2>
      <p>Dette er målene du blir vurdert etter. Trykk på et tema for å se videoene som hører til. Eleven skal kunne …</p>
      ${malOversikt(k)}
    </section>`,
  });
}

function eksamensside(data) {
  const k = data.kurs.filter((x) => x.temaer.some((t) => t.videoer.length));
  const chips = k.map((kk) => `<div class="chip-gruppe"><h3>${esc(kk.navn)}</h3><div class="chips">${kk.temaer.map((t) =>
    `<button type="button" class="chip" style="--c:${t.farge}" data-tema="${kk.slug}/${t.slug}" aria-pressed="false" ${t.videoer.length ? "" : "disabled"}>${ikon(t.ikon)}${esc(t.navn)}</button>`).join("")}</div></div>`).join("");
  // Data til planen: temaene i anbefalt rekkefølge med videoer, huskelapp, oppgavetrening og muntlige spørsmål
  const temaer = k.flatMap((kk) => kk.temaer.filter((t) => t.videoer.length).map((t) => {
    const ov = otForTema(kk, t).map((a) => a.id);
    return {
      id: `${kk.slug}/${t.slug}`, navn: t.navn, farge: t.farge, sti: `/${kk.slug}/${t.slug}/`,
      huske: t.huskelapp.length ? `/${kk.slug}/${t.slug}/huskelapp/` : "",
      ov: ov.length ? `/oppgavetrening/#${ov.length > 1 ? "bland/" + ov.join(",") : ov[0]}` : "", ovId: ov,
      muntlig: kk.muntlig?.some((m) => m.t === t.slug) ? t.slug : "",
      videoer: t.videoer.map((v) => ({ id: v.id, tittel: v.tittel, sti: v.sti })),
    };
  }));
  const json = JSON.stringify({ url: SITE.url, temaer }).replace(/</g, "\\u003c");
  const dager = ["Man", "Tir", "Ons", "Tor", "Fre", "Lør", "Søn"];
  const ledd = [["Forside", "/"], ["Øv til eksamen", "/eksamen/"], ["Repetisjonsplan", "/eksamen/plan/"]];
  return side({
    tittel: `Lag en repetisjonsplan til kjemieksamen – gratis | ${SITE.navn}`,
    beskrivelse: "Lag din egen gratis repetisjonsplan til eksamen i kjemi. Velg temaer, eksamensdato og øvingsdager, og få en plan for hver dag med videoer, huskelapper, oppgaver og muntlig øving. Legg planen i kalenderen.",
    sti: "/eksamen/plan/", aktiv: "eksamen",
    jsonld: [smulerLd(ledd)],
    innhold: `${smuler(ledd)}
    <div class="seksjon-topp"><div><span class="eyebrow">Øv til eksamen</span><h1>Lag en repetisjonsplan</h1></div></div>
    <p class="ingress">Velg temaer, når du har eksamen og hvilke dager du vil øve. Da får du en plan for hver dag med videoer, huskelapper, oppgaver og muntlig øving. Planen justeres automatisk hvis du ligger etter.</p>
    <div class="eksamen plan" id="plan">
      <div class="panel">
        <div><h2 class="steg">1. Velg temaer</h2>${chips}</div>
        <div>
          <h2 class="steg">2. Når er eksamen?</h2>
          <div class="seg-valg" role="radiogroup">
            <label><input type="radio" name="pmodus" value="dato" checked> Jeg vet datoen</label>
            <label><input type="radio" name="pmodus" value="uker"> Jeg vet ikke datoen</label>
          </div>
          <div id="p-dato-felt"><input type="date" id="p-dato" aria-label="Eksamensdato"></div>
          <div id="p-uker-felt" hidden><label class="felt">Fordel planen over
            <select id="p-uker">${[1, 2, 3, 4, 6, 8].map((u) => `<option value="${u}"${u === 2 ? " selected" : ""}>${u} ${u === 1 ? "uke" : "uker"}</option>`).join("")}</select></label></div>
        </div>
        <div>
          <h2 class="steg">3. Hvilke dager vil du øve?</h2>
          <div class="chips">${dager.map((d, i) => `<button type="button" class="chip dag-chip" style="--c:var(--aksent)" data-dag="${(i + 1) % 7}" aria-pressed="true">${d}</button>`).join("")}</div>
        </div>
        <div>
          <h2 class="steg">4. Repetisjonsdager til slutt</h2>
          <p class="hjelp">De siste øvingsdagene før eksamen brukes på huskelapper, oppgaver og muntlig øving, uten nye videoer.</p>
          <div class="chips">${[0, 1, 2, 3].map((n) => `<button type="button" class="chip dag-chip" style="--c:var(--aksent)" data-rep="${n}" aria-pressed="${n === 2}">${n}</button>`).join("")}</div>
        </div>
      </div>
      <div class="panel plan-utdata" id="plan-utdata">
        <div class="tom-tekst">Velg ett eller flere temaer og når du har eksamen, så lages planen her.</div>
      </div>
    </div>
    <noscript><p>Planen trenger JavaScript.</p></noscript>
    <p class="dempet">Du kan også <a href="/muntlig-eksamen/">øve på muntlig eksamen</a> eller <a href="/oppgavetrening/">øve med oppgaver</a> når som helst. Planen og avkrysningene lagres bare i nettleseren din.</p>
    <script type="application/json" id="plan-data">${json}</script>`,
  });
}

function oppgavetreningside(data) {
  const tema = {};
  for (const k of data.kurs) for (const t of k.temaer) for (const a of otForTema(k, t)) tema[a.id] = { navn: t.navn, url: `/${k.slug}/${t.slug}/` };
  return side({
    tittel: `Oppgavetrening i kjemi – Kjemi 1 og Kjemi 2 | ${SITE.navn}`,
    beskrivelse: "Gratis oppgavetrening i kjemi: navnsetting, støkiometri, pH, likevekt, redoks og organisk kjemi. Oppgavene lages på nytt hver gang, med hint, løsning og resultat.",
    sti: "/oppgavetrening/", aktiv: "oppgavetrening",
    hode: `<link rel="stylesheet" href="/oppgavetrening.css?v=${OT_CSS_V}">`,
    skript: `<script>window.OT_TEMA = ${JSON.stringify(tema).replace(/</g, "\\u003c")};\nwindow.OT_NIVA = ${JSON.stringify(otNivaer()).replace(/</g, "\\u003c")};</script>\n<script src="/oppgavetrening.js?v=${OT_JS_V}" defer></script>`,
    innhold: `<nav class="smuler" id="ot-smuler" aria-label="Brødsmuler" hidden></nav>
    <div id="ot-topp">
      ${smuler([["Forside", "/"], ["Oppgavetrening", "/oppgavetrening/"]])}
      <span class="eyebrow">Kjemi 1 og Kjemi 2</span>
      <h1>Oppgavetrening</h1>
      <p class="ingress">Øv så mye du vil. Oppgavene lages på nytt hver gang, og du får hint etter tre feil og løsningen etter fem. Velg nivå, lengde og deltemaer før du starter, og se resultatet per deltema til slutt.</p>
    </div>
    <div id="ot-app"><noscript><p>Oppgavetreningen trenger JavaScript.</p></noscript></div>`,
  });
}

function ikkeFunnet() {
  return side({
    tittel: `Fant ikke siden | ${SITE.navn}`, beskrivelse: "Siden finnes ikke.", sti: "/404.html",
    innhold: `<section class="hero"><span class="eyebrow">404</span><h1>Fant ikke siden</h1><p class="ingress">Siden kan ha blitt flyttet. Prøv søket øverst, eller gå til <a href="/kjemi-1/">Kjemi 1</a>.</p></section>`,
  });
}

// ---------- Bygg ----------
async function skriv(fil, innhold) {
  const p = path.join(OUT, fil);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, innhold);
}

const hash = (s) => createHash("md5").update(s).digest("hex").slice(0, 8);

async function main() {
  const [videoer, huskelapp, muntlig] = await Promise.all([
    hentCSV("SHEET_CSV_URL", "data/videoer.csv", "tittel", "videoene"),
    hentCSV("HUSKELAPP_CSV_URL", "data/huskelapp.csv", "innhold", "huskelappene"),
    hentCSV("MUNTLIG_CSV_URL", "data/muntlig.csv", "tekst", "spørsmålene til muntlig eksamen"),
  ]);
  const { kurs, advarsler } = byggData(parseCSV(videoer), parseCSV(huskelapp), parseCSV(muntlig));
  advarsler.forEach((a) => console.warn("Advarsel: " + a));
  const data = { kurs };

  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const css = await readFile("src/style.css", "utf8");
  const js = await readFile("src/app.js", "utf8");
  CSS_V = hash(css); JS_V = hash(js);
  await skriv("style.css", css);
  await skriv("app.js", js);
  // Oppgavetrening: kjerne + tabeller + grensesnitt i én fil, pakket inn så navnene ikke kolliderer med app.js
  const otJs = "/* Oppgavetrening – Se og lær realfag */\n(() => {\n" + otKjerne + "\n" +
    (await readFile(path.join(OT_DIR, "tabeller.js"), "utf8")) + "\n" + (await readFile(path.join(OT_DIR, "grensesnitt.js"), "utf8")) + "\n})();\n";
  const otCss = await readFile(path.join(OT_DIR, "stil.css"), "utf8");
  OT_JS_V = hash(otJs); OT_CSS_V = hash(otCss);
  await skriv("oppgavetrening.js", otJs);
  await skriv("oppgavetrening.css", otCss);
  await cp("src/favicon.svg", path.join(OUT, "favicon.svg"));
  await cp("node_modules/katex/dist/katex.min.css", path.join(OUT, "katex/katex.min.css"));
  await cp("node_modules/katex/dist/fonts", path.join(OUT, "katex/fonts"), { recursive: true });

  const sider = ["/"];
  await skriv("index.html", forside(data));
  for (const k of kurs) {
    await skriv(`${k.slug}/index.html`, kursside(k));
    sider.push(`/${k.slug}/`);
    for (const [ti, t] of k.temaer.entries()) {
      await skriv(`${k.slug}/${t.slug}/index.html`, temaside(k, t, ti + 1));
      sider.push(`/${k.slug}/${t.slug}/`);
      if (t.huskelapp.length) {
        await skriv(`${k.slug}/${t.slug}/huskelapp/index.html`, huskelappside(k, t));
        sider.push(`/${k.slug}/${t.slug}/huskelapp/`);
      }
      for (const [i, v] of t.videoer.entries()) {
        await skriv(`${k.slug}/${t.slug}/${v.slug}/index.html`, videoside(k, t, v, i));
        sider.push(v.sti);
      }
    }
  }
  await skriv("oppgavetrening/index.html", oppgavetreningside(data));
  sider.push("/oppgavetrening/");
  await skriv("eksamen/index.html", eksamenvalg());
  await skriv("eksamen/plan/index.html", eksamensside(data));
  sider.push("/eksamen/", "/eksamen/plan/");
  await skriv("muntlig-eksamen/index.html", muntligside(data));
  sider.push("/muntlig-eksamen/");
  await skriv("privatist/index.html", privatistside(data));
  sider.push("/privatist/");
  const qr = await QRCode.toString(SITE.url + "/", { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#13202B", light: "#0000" } });
  await skriv("laerer/index.html", laererside(data, qr));
  await skriv("laerer/plakat/index.html", plakatside(qr));
  sider.push("/laerer/", "/laerer/plakat/");
  await skriv("om/index.html", omside());
  sider.push("/om/");
  if (SITE.bilde) await cp(path.join("src", path.basename(SITE.bilde)), path.join(OUT, path.basename(SITE.bilde)));
  await skriv("404.html", ikkeFunnet());

  // Søkeindeks for søkefeltet
  const indeks = kurs.flatMap((k) => k.temaer.flatMap((t) => t.videoer.map((v) => ({
    t: v.tittel, u: v.sti, k: k.navn, m: t.navn, f: t.farge, s: `${v.stikkord} ${v.beskrivelse}`,
  }))));
  await skriv("sok.json", JSON.stringify(indeks));

  // Nettstedskart og robots.txt
  const idag = new Date().toISOString().slice(0, 10);
  await skriv("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sider.map((s) => `  <url><loc>${SITE.url}${s}</loc><lastmod>${idag}</lastmod></url>`).join("\n")}
</urlset>
`);
  await skriv("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);

  matteFeil.forEach((f) => console.warn("Advarsel: kunne ikke skrive formelen " + f));
  const antall = indeks.length;
  console.log(`Ferdig: ${antall} videoer, ${sider.length} sider i ${OUT}/`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
