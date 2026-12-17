// Se og lær realfag – avhuking, fremdrift, videospiller, søk og eksamensmodus.
(() => {
  const les = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const lagre = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  const sett = new Set(les("sl-sett", []));

  function oppdater() {
    document.querySelectorAll("[data-sett]").forEach((b) => {
      const on = sett.has(b.dataset.sett);
      b.setAttribute("aria-pressed", on);
      const t = b.querySelector(".tekst");
      if (t) t.textContent = on ? "Sett" : "Marker som sett";
      if (b.classList.contains("dot")) b.setAttribute("aria-label", on ? "Sett – klikk for å fjerne" : "Marker som sett");
    });
    document.querySelectorAll(".fremdrift").forEach((el) => {
      let ids = el.dataset.ids ? el.dataset.ids.split(",").filter(Boolean) : [];
      const n = ids.filter((i) => sett.has(i)).length;
      const p = ids.length ? Math.round((100 * n) / ids.length) : 0;
      el.querySelector(".linje i").style.width = p + "%";
      const ant = el.querySelector(".ant"), pst = el.querySelector(".pst");
      if (ant) ant.textContent = `${n} av ${ids.length} sett`;
      if (pst) pst.textContent = p + " %";
    });
    document.querySelectorAll(".flis[data-ids]").forEach((f) => {
      const ids = f.dataset.ids.split(",");
      f.classList.toggle("fullfort", ids.every((i) => sett.has(i)));
    });
    if (planEl) visPlan();
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sett]");
    if (b) {
      e.preventDefault();
      const id = b.dataset.sett;
      sett.has(id) ? sett.delete(id) : sett.add(id);
      lagre("sl-sett", [...sett]);
      oppdater();
    }
  });

  // Videospiller: YouTube-spilleren ligger på siden fra start (slik at Google ser videoen).
  // YouTubes spillerstyring kobles på, slik at vi vet når videoen er ferdig og kan hoppe til tidsstempler.
  const skjerm = document.querySelector(".skjerm[data-yt]");
  const ramme = document.getElementById("yt-spiller");
  let spiller = null;
  function videoFerdig() {
    // Kryss av videoen som sett
    const id = skjerm.dataset.yt;
    if (!sett.has(id)) { sett.add(id); lagre("sl-sett", [...sett]); oppdater(); }
    // Vis veien videre til oppgavetreningen
    const ov = document.querySelector(".ov-video");
    if (!ov) return;
    ov.classList.add("fremhevet");
    ov.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function kobleTil() {
    spiller = new YT.Player(ramme, {
      events: { onStateChange: (e) => { if (e.data === YT.PlayerState.ENDED) videoFerdig(); } },
    });
  }
  function spill(start = 0) {
    if (spiller && spiller.seekTo) { spiller.seekTo(start, true); spiller.playVideo(); return; }
    // Reserve hvis YouTubes styring ikke er lastet: last spilleren på nytt fra riktig tidspunkt
    ramme.src = `https://www.youtube-nocookie.com/embed/${skjerm.dataset.yt}?rel=0&playsinline=1&enablejsapi=1&autoplay=1&start=${start}`;
  }
  if (skjerm && ramme) {
    const forrige = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (forrige) forrige(); kobleTil(); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
    document.querySelectorAll("a[data-t]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      spill(+a.dataset.t);
      skjerm.scrollIntoView({ behavior: "smooth", block: "center" });
    }));
  }

  // Søk
  const q = document.getElementById("q"), treff = document.getElementById("treff");
  let indeks = null, valgt = -1;
  const normal = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  async function hentIndeks() {
    if (!indeks) {
      try { indeks = (await (await fetch("/sok.json")).json()).map((v) => ({ ...v, n: normal(`${v.t} ${v.m}`), x: normal(v.s) })); }
      catch { indeks = []; }
    }
  }
  async function sok() {
    const s = normal(q.value.trim());
    if (!s) { treff.hidden = true; return; }
    await hentIndeks();
    const ord = s.split(/\s+/);
    const res = indeks
      .map((v) => {
        if (!ord.every((o) => v.n.includes(o) || v.x.includes(o))) return null;
        return { v, poeng: ord.reduce((a, o) => a + (normal(v.t).includes(o) ? 3 : v.n.includes(o) ? 2 : 1), 0) };
      })
      .filter(Boolean).sort((a, b) => b.poeng - a.poeng).slice(0, 12).map((x) => x.v);
    valgt = -1;
    treff.innerHTML = res.length
      ? res.map((v) => `<a href="${v.u}" style="--c:${v.f}"><i></i><span><b>${esc(v.t)}</b><small>${esc(v.m)} · ${esc(v.k)}</small></span></a>`).join("")
      : `<div class="ingen">Ingen videoer passer til «${esc(q.value)}».</div>`;
    treff.hidden = false;
  }
  if (q) {
    q.addEventListener("input", sok);
    q.addEventListener("focus", () => { hentIndeks(); if (q.value) sok(); });
    q.addEventListener("keydown", (e) => {
      const lenker = [...treff.querySelectorAll("a")];
      if (e.key === "Escape") { q.value = ""; treff.hidden = true; }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!lenker.length) return;
        e.preventDefault();
        valgt = (valgt + (e.key === "ArrowDown" ? 1 : -1) + lenker.length) % lenker.length;
        lenker.forEach((l, i) => l.classList.toggle("valgt", i === valgt));
      } else if (e.key === "Enter" && lenker.length) {
        location.href = lenker[Math.max(valgt, 0)].href;
      }
    });
    document.addEventListener("click", (e) => { if (!e.target.closest(".sok")) treff.hidden = true; });
  }

  // Repetisjonsplan: fordeler videoene på øvingsdagene fram til eksamen
  const planEl = document.getElementById("plan");
  let visPlan = () => {};
  if (planEl) {
    const D = JSON.parse(document.getElementById("plan-data").textContent);
    const T = D.temaer, ut = document.getElementById("plan-utdata");
    const dstr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const fraStr = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
    const pluss = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const idag = new Date(); idag.setHours(0, 0, 0, 0);
    const lang = new Intl.DateTimeFormat("nb-NO", { weekday: "long", day: "numeric", month: "long" });
    const kortD = new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "short" });
    const stor = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const ukenr = (d) => { const x = new Date(d); x.setDate(x.getDate() + 3 - ((x.getDay() + 6) % 7)); const j = new Date(x.getFullYear(), 0, 4); return 1 + Math.round(((x - j) / 864e5 - 3 + ((j.getDay() + 6) % 7)) / 7); };

    // Innstillinger (tar med valgene fra den gamle eksamenssiden)
    const st = Object.assign({ temaer: les("sl-eksamen", []), modus: "dato", dato: les("sl-dato", ""), uker: 2, dager: [1, 2, 3, 4, 5, 6, 0], rep: 2, gjort: [] }, les("sl-plan", {}));
    st.temaer = st.temaer.filter((id) => T.some((t) => t.id === id));
    const gjort = new Set(st.gjort);
    const lagreSt = () => { st.gjort = [...gjort]; lagre("sl-plan", st); };
    // Når innstillingene endres, starter planen på nytt fra i dag
    const nyStart = () => { st.start = dstr(idag); st.fast = null; st.basis = null; };
    if (!st.start) nyStart();

    const fordel = (liste, n) => { const ut = [], b = Math.floor(liste.length / n), r = liste.length % n; let p = 0; for (let i = 0; i < n; i++) { const k = b + (i < r ? 1 : 0); ut.push(liste.slice(p, p + k)); p += k; } return ut; };

    function lagPlan() {
      const valgte = T.filter((t) => st.temaer.includes(t.id));
      if (!valgte.length) return { feil: "Velg ett eller flere temaer, så lages planen her." };
      let slutt;
      if (st.modus === "dato") {
        if (!st.dato) return { feil: "Velg når du har eksamen, så lages planen her." };
        slutt = pluss(fraStr(st.dato), -1);
        if (fraStr(st.dato) < idag) return { feil: "Eksamensdatoen har passert. Velg en ny dato." };
      } else slutt = pluss(fraStr(st.start), st.uker * 7 - 1);
      if (slutt < idag) return { feil: st.modus === "dato" ? "Eksamen er i dag. Lykke til!" : "Planen er ferdig. Trykk «Lag ny plan» for å starte på nytt." };
      const dager = [];
      for (let d = new Date(idag); d <= slutt; d = pluss(d, 1)) if (st.dager.includes(d.getDay())) dager.push(new Date(d));
      if (!dager.length) return { feil: "Det er ingen øvingsdager før eksamen. Velg flere dager i uka." };
      const rep = Math.min(st.rep, dager.length - 1);
      const vd = dager.length - rep;
      const alle = valgte.flatMap((t) => t.videoer.map((v) => ({ ...v, tema: t })));
      const plan = dager.map((d, i) => ({ d, videoer: [], ekstra: [], rep: i >= vd }));
      const idagOv = +dager[0] === +idag;
      // Dagens videoer låses når dagen starter, så listen ikke endrer seg når du krysser av
      let fast = st.fast && st.fast.dato === dstr(idag) ? st.fast.ids : null;
      let igjen = alle.filter((v) => !sett.has(v.id));
      if (idagOv && !fast) { fast = fordel(igjen, vd)[0].map((v) => v.id); st.fast = { dato: dstr(idag), ids: fast }; lagreSt(); }
      if (idagOv) {
        plan[0].videoer = alle.filter((v) => fast.includes(v.id));
        igjen = igjen.filter((v) => !fast.includes(v.id));
        fordel(igjen, Math.max(vd - 1, 1)).forEach((l, i) => plan[Math.min(i + 1, vd - 1)].videoer.push(...l));
      } else fordel(igjen, vd).forEach((l, i) => plan[i].videoer.push(...l));
      // Når et tema er ferdig: huskelapp, oppgaver og muntlige spørsmål samme dag
      for (const t of valgte) {
        let dag = null;
        plan.forEach((p) => { if (p.videoer.some((v) => v.tema === t)) dag = p; });
        if (!dag) dag = plan[0];
        if (t.huske) dag.ekstra.push({ key: `${t.id}:huske`, tekst: `Les huskelappen i ${t.navn}`, href: t.huske, tema: t });
        if (t.ov) dag.ekstra.push({ key: `${t.id}:ov`, tekst: `Øv på oppgaver i ${t.navn}`, href: t.ov, tema: t });
        if (t.muntlig) dag.ekstra.push({ key: `${t.id}:muntlig`, tekst: `Øv på muntlige spørsmål i ${t.navn}`, href: `/muntlig-eksamen/#tema=${t.muntlig}`, tema: t });
      }
      // Repetisjonsdager
      const rd = plan.filter((p) => p.rep), mt = valgte.filter((t) => t.muntlig).map((t) => t.muntlig).join(","), ovId = valgte.flatMap((t) => t.ovId);
      const R = {
        huske: { key: "rep:huske", tekst: "Les gjennom huskelappene", lenker: valgte.filter((t) => t.huske).map((t) => [t.navn, t.huske]) },
        ov: ovId.length ? { key: "rep:ov", tekst: "Blandet oppgavetrening i alle temaene", href: `/oppgavetrening/#bland/${ovId.join(",")}` } : null,
        muntlig: mt ? { key: "rep:muntlig", tekst: "Øv på muntlige spørsmål i alle temaene", href: `/muntlig-eksamen/#tema=${mt}` } : null,
        prove: mt ? { key: "rep:prove", tekst: "Prøveeksamen: 30 minutter muntlig øving på tid", href: `/muntlig-eksamen/#tema=${mt}&lengde=t30` } : null,
      };
      const fyll = [[["huske", "ov", "muntlig"]], [["huske", "ov"], ["muntlig"]], [["huske", "ov"], ["muntlig"], ["prove"]]][rd.length - 1] || [];
      fyll.forEach((navn, i) => rd[i].ekstra.push(...navn.map((n) => R[n]).filter(Boolean)));
      // Ligger du etter? Sammenlign med planen slik den var da den ble laget.
      const usett = alle.filter((v) => !sett.has(v.id)).length;
      if (!st.basis) { st.basis = { total: usett, vd, start: dstr(idag) }; lagreSt(); }
      let etter = 0;
      if (st.basis.total && st.basis.vd) {
        let gaatt = 0;
        for (let d = fraStr(st.basis.start); d < idag; d = pluss(d, 1)) if (st.dager.includes(d.getDay())) gaatt++;
        const forventet = Math.round(st.basis.total * Math.min(1, gaatt / st.basis.vd));
        etter = forventet - (st.basis.total - usett);
      }
      return { plan, valgte, usett, vd, etter, slutt, eksamen: st.modus === "dato" ? fraStr(st.dato) : null };
    }

    const punkt = (x) => x.id
      ? `<li><button class="dot" type="button" data-sett="${x.id}" aria-pressed="${sett.has(x.id)}" aria-label="Marker som sett"></button><a href="${x.sti}">${esc(x.tittel)}</a><span class="p-tema" style="--c:${x.tema.farge}">${esc(x.tema.navn)}</span></li>`
      : `<li class="p-ekstra"><button class="dot" type="button" data-gjort="${x.key}" aria-pressed="${gjort.has(x.key)}" aria-label="Marker som gjort"></button><span>${x.href ? `<a href="${x.href}">${esc(x.tekst)}</a>` : esc(x.tekst)}${x.lenker ? `: ${x.lenker.map(([n, h]) => `<a href="${h}">${esc(n)}</a>`).join(", ")}` : ""}</span></li>`;
    const ferdig = (p) => p.videoer.every((v) => sett.has(v.id)) && p.ekstra.every((e) => gjort.has(e.key));
    const tittel = (p) => p.rep ? "Repetisjon" : p.videoer.length ? `${p.videoer.length} ${p.videoer.length === 1 ? "video" : "videoer"}` : "Øving";

    visPlan = function () {
      planEl.querySelectorAll("[data-tema]").forEach((c) => c.setAttribute("aria-pressed", st.temaer.includes(c.dataset.tema)));
      planEl.querySelectorAll("[data-dag]").forEach((c) => c.setAttribute("aria-pressed", st.dager.includes(+c.dataset.dag)));
      planEl.querySelectorAll("[data-rep]").forEach((c) => c.setAttribute("aria-pressed", +c.dataset.rep === st.rep));
      planEl.querySelectorAll('[name="pmodus"]').forEach((r) => { r.checked = r.value === st.modus; });
      document.getElementById("p-dato-felt").hidden = st.modus !== "dato";
      document.getElementById("p-uker-felt").hidden = st.modus !== "uker";
      const P = lagPlan();
      if (P.feil) { ut.innerHTML = `<div class="tom-tekst">${P.feil}</div>${st.modus === "uker" && P.feil.startsWith("Planen er ferdig") ? `<button type="button" class="knapp" data-p="ny">Lag ny plan</button>` : ""}`; return; }
      const { plan } = P, forste = plan[0], erIdag = +forste.d === +idag;
      const dagerTil = P.eksamen ? Math.round((P.eksamen - idag) / 864e5) : null;
      const html = [];
      html.push(`<div class="nedtelling">
        ${dagerTil !== null ? `<div><div class="tall">${dagerTil}</div><span>${dagerTil === 1 ? "dag" : "dager"} til eksamen</span></div>` : ""}
        <div><div class="tall">${P.usett}</div><span>${P.usett === 1 ? "video" : "videoer"} igjen</span></div>
        <div><div class="tall">${plan.length}</div><span>øvingsdager igjen</span></div>
      </div>`);
      if (P.etter >= 2) html.push(`<p class="p-melding">Du ligger ${P.etter} videoer etter planen. Planen er justert, så nå blir det ${Math.ceil(P.usett / P.vd)} videoer per øvingsdag.</p>`);
      else if (P.usett === 0) html.push(`<p class="p-melding ok">Du har sett alle videoene i planen. Bruk dagene som er igjen på repetisjon.</p>`);
      html.push(`<section class="p-idag"><h2>${erIdag ? "I dag" : "Neste øvingsdag"} · ${stor(lang.format(forste.d))}</h2>
        ${erIdag ? "" : `<p class="hjelp">I dag er ikke en øvingsdag i planen din.</p>`}
        ${forste.videoer.length + forste.ekstra.length ? `<ul class="p-liste">${[...forste.videoer, ...forste.ekstra].map(punkt).join("")}</ul>` : `<p>Ingen nye videoer denne dagen.</p>`}
        ${ferdig(forste) && erIdag ? `<p class="p-melding ok">Bra jobba! Du er ferdig for i dag.</p>` : ""}
      </section>`);
      // Resten av planen, gruppert per uke
      const uker = [];
      plan.slice(1).forEach((p) => { const n = ukenr(p.d); if (!uker.length || uker[uker.length - 1].n !== n) uker.push({ n, dager: [] }); uker[uker.length - 1].dager.push(p); });
      if (uker.length) html.push(`<h2 class="p-hele">Resten av planen</h2>` + uker.map((u, i) => `<details class="p-uke"${i === 0 ? " open" : ""}>
        <summary>Uke ${u.n} <span>${kortD.format(u.dager[0].d)}–${kortD.format(u.dager[u.dager.length - 1].d)} · ${u.dager.length} ${u.dager.length === 1 ? "dag" : "dager"}</span></summary>
        ${u.dager.map((p) => `<div class="p-dag${ferdig(p) ? " ferdig" : ""}"><h3>${stor(lang.format(p.d))} <small>${tittel(p)}</small></h3><ul class="p-liste">${[...p.videoer, ...p.ekstra].map(punkt).join("")}</ul></div>`).join("")}
      </details>`).join(""));
      html.push(`<div class="p-knapper"><button type="button" class="knapp primar" data-p="ics">Legg planen i kalenderen</button><button type="button" class="lenkeknapp" data-p="ny">Lag planen på nytt fra i dag</button></div>
        <p class="hjelp">Kalenderfila kan åpnes i Google Kalender, Outlook eller kalenderen på mobilen. Den oppdateres ikke automatisk hvis planen endres, så last den ned på nytt da.</p>`);
      ut.innerHTML = html.join("");
      ut._plan = P;
    };

    // Kalenderfil (.ics) med én heldagshendelse per øvingsdag
    function kalender(P) {
      const e = (t) => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
      const brett = (l) => { const ut = []; while (l.length > 60) { ut.push(l.slice(0, 60)); l = " " + l.slice(60); } ut.push(l); return ut.join("\r\n"); };
      const d8 = (d) => dstr(d).replace(/-/g, ""), naa = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
      const linjer = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Se og laer realfag//Repetisjonsplan//NO", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Repetisjonsplan kjemi"];
      P.plan.forEach((p, i) => {
        if (!p.videoer.length && !p.ekstra.length) return;
        const temaer = [...new Set(p.videoer.map((v) => v.tema.navn))].join(", ");
        const tekst = [...p.videoer.map((v) => `• ${v.tittel}: ${D.url}${v.sti}`), ...p.ekstra.map((x) => `• ${x.tekst}${x.href ? ": " + D.url + x.href : ""}`)].join("\n");
        linjer.push("BEGIN:VEVENT", `UID:plan-${d8(p.d)}-${i}@seoglaerrealfag.no`, `DTSTAMP:${naa}`, `DTSTART;VALUE=DATE:${d8(p.d)}`, `DTEND;VALUE=DATE:${d8(pluss(p.d, 1))}`,
          brett(`SUMMARY:${e(`Kjemi: ${tittel(p).toLowerCase()}${temaer ? ` (${temaer})` : ""}`)}`), brett(`DESCRIPTION:${e(tekst)}`), "END:VEVENT");
      });
      linjer.push("END:VCALENDAR");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([linjer.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" }));
      a.download = "repetisjonsplan-kjemi.ics";
      document.body.appendChild(a); a.click(); a.remove();
    }

    const endret = () => { nyStart(); lagreSt(); visPlan(); };
    planEl.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.tema) { const v = b.dataset.tema; st.temaer = st.temaer.includes(v) ? st.temaer.filter((x) => x !== v) : T.map((t) => t.id).filter((id) => id === v || st.temaer.includes(id)); endret(); }
      else if (b.dataset.dag) { const v = +b.dataset.dag; st.dager = st.dager.includes(v) ? st.dager.filter((x) => x !== v) : [...st.dager, v]; endret(); }
      else if (b.dataset.rep) { st.rep = +b.dataset.rep; endret(); }
      else if (b.dataset.gjort) { const k = b.dataset.gjort; gjort.has(k) ? gjort.delete(k) : gjort.add(k); lagreSt(); visPlan(); }
      else if (b.dataset.p === "ics" && ut._plan) kalender(ut._plan);
      else if (b.dataset.p === "ny") endret();
    });
    planEl.addEventListener("change", (e) => {
      if (e.target.name === "pmodus") st.modus = e.target.value;
      else if (e.target.id === "p-dato") st.dato = e.target.value;
      else if (e.target.id === "p-uker") st.uker = +e.target.value;
      else return;
      endret();
    });
    document.getElementById("p-dato").value = st.dato;
    document.getElementById("p-uker").value = String(st.uker);
    lagreSt();
  }

  // Øv på muntlig eksamen: ett spørsmål om gangen.
  const mt = document.getElementById("muntlig");
  if (mt) {
    const data = JSON.parse(document.getElementById("muntlig-data").textContent);
    const S = data.sporsmal, T = data.temaer;
    const NIVA = { g: "Grunnleggende", m: "Middels", h: "Høy" };
    const valg = document.getElementById("mt-valg"), kort = document.getElementById("mt-kort");
    const start = document.getElementById("mt-start"), antall = document.getElementById("mt-antall");
    const forsokBoks = document.getElementById("mt-forsok");
    const lagret = les("sl-muntlig", {});
    const temaer = new Set((lagret.temaer || []).filter((t) => T[t]));
    const nivaer = new Set(lagret.nivaer || ["g", "m", "h"]);
    let lengde = lagret.lengde || "alle";
    forsokBoks.checked = lagret.forsok !== false;
    const hash = location.hash.match(/tema=([\w,-]+)/), hlen = location.hash.match(/lengde=(\w+)/);
    if (hash) { const fra = hash[1].split(",").filter((t) => T[t]); if (fra.length) { temaer.clear(); fra.forEach((t) => temaer.add(t)); } }
    if (hlen && document.querySelector(`[data-mt-len="${hlen[1]}"]`)) lengde = hlen[1];

    // Økten: ko = spørsmålene i rekkefølge, pos = neste spørsmål, svar = siste vurdering per spørsmål.
    // grense = antall spørsmål (kan utvides med oppfølgingsspørsmål), slutt = klokkeslett når tiden er ute.
    let ko = [], pos = 0, svar = new Map(), grense = 0, slutt = 0, modus = "alle", klokke = null;
    const rullTil = (el) => {
      const h = document.querySelector(".topp:not(.skjult)")?.offsetHeight || 0;
      window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - h - 12, behavior: "smooth" });
    };
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const passer = (q) => temaer.has(q.t) && (q.f ? forsokBoks.checked : nivaer.has(q.n));
    const utvalg = () => S.map((q, i) => i).filter((i) => passer(S[i]));
    // Spørsmål med samme variant er alternativer med ulike eksempler: trekk ett av dem.
    function trekk(ider) {
      const valgt = {};
      for (const i of ider) { const v = S[i].v; if (v) (valgt[v] = valgt[v] || []).push(i); }
      for (const v in valgt) valgt[v] = valgt[v][Math.floor(Math.random() * valgt[v].length)];
      return ider.filter((i) => !S[i].v || valgt[S[i].v] === i);
    }
    const unike = (ider) => new Set(ider.map((i) => S[i].v || i)).size;
    const tidIgjen = () => Math.max(0, slutt - Date.now());
    const tidUte = () => modus === "tid" && !tidIgjen();
    const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
    // Hvor mange oppfølgingsspørsmål som kommer rett etter plass p
    const oppfolging = (p) => { let k = 0; while (p + k < ko.length && p + k > 0 && S[ko[p + k]].g && S[ko[p + k]].g === S[ko[p + k - 1]].g) k++; return k; };

    function visValg() {
      valg.querySelectorAll("[data-mt-tema]").forEach((b) => b.setAttribute("aria-pressed", temaer.has(b.dataset.mtTema)));
      valg.querySelectorAll("[data-mt-niva]").forEach((b) => b.setAttribute("aria-pressed", nivaer.has(b.dataset.mtNiva)));
      valg.querySelectorAll("[data-mt-len]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mtLen === lengde));
      document.getElementById("mt-alle").textContent = temaer.size === Object.keys(T).length ? "Fjern alle" : "Velg alle";
      const n = unike(utvalg());
      start.disabled = !n;
      antall.textContent = !temaer.size ? "Velg minst ett tema." : n ? `${n} spørsmål å velge mellom` : "Ingen spørsmål med disse valgene.";
      lagre("sl-muntlig", { temaer: [...temaer], nivaer: [...nivaer], forsok: forsokBoks.checked, lengde });
    }

    // Spørsmål i samme gruppe holdes sammen i rekkefølgen fra regnearket. Gruppene stokkes.
    function stokk(ider) {
      const enheter = [], gruppe = {};
      for (const i of ider) {
        const g = S[i].g;
        if (g && gruppe[g]) gruppe[g].push(i);
        else { const e = [i]; enheter.push(e); if (g) gruppe[g] = e; }
      }
      for (let i = enheter.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [enheter[i], enheter[j]] = [enheter[j], enheter[i]]; }
      return enheter.flat();
    }

    function startOkt(ider, len = lengde) {
      clearInterval(klokke);
      ko = ider; pos = 0; svar = new Map(); slutt = 0;
      modus = len === "alle" ? "alle" : len === "endelos" ? "endelos" : len[0] === "t" ? "tid" : "antall";
      grense = modus === "antall" ? Math.min(+len, ko.length) : ko.length;
      if (modus === "tid") { slutt = Date.now() + +len.slice(1) * 60000; klokke = setInterval(oppdaterKlokke, 1000); }
      valg.hidden = true; kort.hidden = false;
      visKort();
      rullTil(kort);
    }

    function oppdaterKlokke() {
      const el = kort.querySelector(".mt-tid");
      if (!el) return;
      const ms = tidIgjen();
      el.textContent = ms ? `${mmss(ms)} igjen` : "Tiden er ute";
      el.classList.toggle("ute", !ms);
      if (!ms) {
        clearInterval(klokke);
        const h = kort.querySelector(".mt-hjelp");
        if (h && !kort.querySelector(".mt-ute")) h.insertAdjacentHTML("beforebegin", `<p class="mt-ute">Tiden er ute. Svar ferdig på dette spørsmålet.</p>`);
      }
    }

    // Avgjør hva som kommer etter et svar: neste spørsmål, et valg, eller resultatet.
    function neste() {
      const k = pos < ko.length ? oppfolging(pos) : 0;
      if ((modus === "antall" && pos >= grense) || tidUte()) {
        if (k) return visStopp(k);
        return visSlutt();
      }
      if (pos >= ko.length) return modus === "endelos" || modus === "tid" ? visTomt() : visSlutt();
      visKort();
    }

    function teller() {
      if (modus === "antall") return `Spørsmål ${pos + 1} av ${grense}`;
      if (modus === "alle") return `Spørsmål ${pos + 1} av ${ko.length}`;
      return `Spørsmål ${pos + 1}`;
    }

    function visKort() {
      const i = ko[pos], q = S[i], t = T[q.t];
      const forrige = pos > 0 ? S[ko[pos - 1]] : null;
      const oppf = q.g && forrige && forrige.g === q.g;
      const andel = pos / (modus === "antall" ? grense : ko.length);
      kort.innerHTML = `
        <div class="mt-topp"><span class="mt-tema" style="--c:${t.farge}">${esc(t.navn)}</span>
          <span class="mt-niva niva-${q.f ? "f" : q.n}">${q.f ? "Forsøk" : NIVA[q.n]}</span>
          <span class="mt-teller">${teller()}${modus === "tid" ? ` · <span class="mt-tid"></span>` : ""}</span></div>
        ${modus === "antall" || modus === "alle" ? `<div class="mt-linje"><i style="width:${100 * andel}%"></i></div>` : ""}
        ${oppf ? `<p class="mt-oppf">Oppfølgingsspørsmål</p>` : ""}
        <div class="mt-sporsmal" tabindex="-1">${q.h}</div>
        <div class="mt-knapper">
          <button type="button" class="knapp mt-kan" data-mt-svar="kan" aria-pressed="${svar.get(i) === "kan"}">Dette kan jeg</button>
          <button type="button" class="knapp mt-ov" data-mt-svar="ov" aria-pressed="${svar.get(i) === "ov"}">Må øve mer</button>
        </div>
        ${t.sti ? `<p class="mt-hjelp">Står du fast? <a href="${t.sti}">Se videoene i ${esc(t.navn)}</a></p>` : `<p class="mt-hjelp"></p>`}
        <div class="mt-nav">
          <button type="button" class="lenkeknapp" data-mt="forrige" ${pos ? "" : "hidden"}>← Forrige</button>
          ${pos ? `<button type="button" class="lenkeknapp" data-mt="avslutt">Avslutt og se resultat</button>` : `<button type="button" class="lenkeknapp" data-mt="endre">Endre valg</button>`}
        </div>`;
      if (modus === "tid") oppdaterKlokke();
      kort.querySelector(".mt-sporsmal").focus({ preventScroll: true });
      if (kort.getBoundingClientRect().top < (document.querySelector(".topp")?.offsetHeight || 0)) rullTil(kort);
    }

    // Grensen er nådd midt i en gruppe: avslutt nå, eller ta med oppfølgingsspørsmålene.
    function visStopp(k) {
      kort.innerHTML = `
        <h2>${tidUte() ? "Tiden er ute" : `Du har svart på ${pos} spørsmål`}</h2>
        <p>Det er ${k === 1 ? "ett oppfølgingsspørsmål" : `${k} oppfølgingsspørsmål`} igjen til spørsmålet du nettopp svarte på.</p>
        <div class="mt-knapper">
          <button type="button" class="knapp primar" data-mt="oppf" data-k="${k}">Ta med ${k === 1 ? "oppfølgingsspørsmålet" : "oppfølgingsspørsmålene"}</button>
          <button type="button" class="knapp" data-mt="resultat">Avslutt og se resultat</button>
        </div>`;
    }

    // Alle spørsmålene er brukt i «Endeløs» eller på tid.
    function visTomt() {
      kort.innerHTML = `
        <h2>Du har svart på alle spørsmålene</h2>
        <p>Du har vært gjennom alle ${unike(utvalg())} spørsmålene med disse valgene. Vil du ta en ny runde, eller se resultatet?</p>
        <div class="mt-knapper">
          <button type="button" class="knapp primar" data-mt="runde">Ta en ny runde</button>
          <button type="button" class="knapp" data-mt="resultat">Se resultatet</button>
        </div>`;
    }

    function visSlutt() {
      clearInterval(klokke);
      const ov = [...svar].filter(([, s]) => s === "ov").map(([i]) => i), kan = [...svar.values()].filter((s) => s === "kan").length;
      kort.innerHTML = `
        <h2>Resultat</h2>
        ${svar.size ? `<div class="mt-resultat">
          <div class="kan"><div class="tall">${kan}</div><span>kan du</span></div>
          <div class="ov"><div class="tall">${ov.length}</div><span>må du øve mer på</span></div>
        </div>
        ${ov.length ? `<div><h3>Disse må du øve mer på</h3><ol class="mt-liste">${ov.map((i) => `<li>${S[i].h}<small>${T[S[i].t].sti ? `<a href="${T[S[i].t].sti}">Se videoene i ${esc(T[S[i].t].navn)}</a>` : esc(T[S[i].t].navn)}</small></li>`).join("")}</ol></div>` : `<p>Bra jobba! Du har svart «Dette kan jeg» på alle spørsmålene.</p>`}`
        : `<p>Du svarte ikke på noen spørsmål i denne økten.</p>`}
        <div class="mt-knapper">
          ${ov.length ? `<button type="button" class="knapp primar" data-mt="ov">Øv på de ${ov.length} du må øve mer på</button>` : ""}
          <button type="button" class="knapp" data-mt="nytt">Start på nytt</button>
          <button type="button" class="knapp" data-mt="endre">Endre valg</button>
        </div>`;
      kort._ov = ov;
      rullTil(kort);
    }

    valg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mtTema) { const v = b.dataset.mtTema; temaer.has(v) ? temaer.delete(v) : temaer.add(v); }
      else if (b.dataset.mtNiva) { const v = b.dataset.mtNiva; nivaer.has(v) ? nivaer.delete(v) : nivaer.add(v); }
      else if (b.dataset.mtLen) lengde = b.dataset.mtLen;
      else if (b.id === "mt-alle") { const alle = temaer.size === Object.keys(T).length; temaer.clear(); if (!alle) Object.keys(T).forEach((t) => temaer.add(t)); }
      else if (b === start) return startOkt(stokk(trekk(utvalg())));
      visValg();
    });
    forsokBoks.addEventListener("change", visValg);

    kort.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mtSvar) { svar.set(ko[pos], b.dataset.mtSvar); pos++; return neste(); }
      const h = b.dataset.mt;
      if (h === "forrige") { pos = Math.max(0, pos - 1); visKort(); }
      else if (h === "avslutt" || h === "resultat") visSlutt();
      else if (h === "oppf") { grense = pos + +b.dataset.k; slutt = 0; modus = "antall"; visKort(); }
      else if (h === "runde") { ko = ko.concat(stokk(trekk(utvalg()))); visKort(); }
      else if (h === "ov") startOkt(kort._ov, "alle");
      else if (h === "nytt") startOkt(stokk(trekk(utvalg())));
      else if (h === "endre") { clearInterval(klokke); kort.hidden = true; valg.hidden = false; visValg(); rullTil(valg); }
    });

    visValg();
  }

  // Mobil: skjul toppen når man blar ned, vis den igjen når man blar opp.
  const topp = document.querySelector(".topp");
  if (topp) {
    const smal = window.matchMedia("(max-width: 760px)");
    let forrigeY = window.scrollY, venter = false;
    const sjekk = () => {
      venter = false;
      const y = window.scrollY, d = y - forrigeY;
      if (!smal.matches || y < topp.offsetHeight || topp.contains(document.activeElement)) topp.classList.remove("skjult");
      else if (d > 6) topp.classList.add("skjult");
      else if (d < -6) topp.classList.remove("skjult");
      if (Math.abs(d) > 6) forrigeY = y;
    };
    window.addEventListener("scroll", () => { if (!venter) { venter = true; requestAnimationFrame(sjekk); } }, { passive: true });
    topp.addEventListener("focusin", () => topp.classList.remove("skjult"));
  }

  // Lærersiden: kopier lenker. Plakaten: skriv ut.
  document.addEventListener("click", async (e) => {
    const k = e.target.closest("[data-kopier]");
    if (k) {
      try { await navigator.clipboard.writeText(k.dataset.kopier); k.textContent = "Kopiert!"; }
      catch { k.textContent = "Marker og kopier adressen"; }
      setTimeout(() => { k.textContent = "Kopier lenke"; }, 2000);
    }
    if (e.target.closest("[data-skriv-ut]")) window.print();
  });

  oppdater();
})();
