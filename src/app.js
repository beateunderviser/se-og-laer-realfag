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
    if (eks) eksamen();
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

  // Eksamensmodus
  const eks = document.getElementById("eksamen");
  const valgte = new Set(les("sl-eksamen", []));
  const dato = document.getElementById("edato");
  function eksamen() {
    eks.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", valgte.has(c.dataset.tema)));
    const ids = [];
    eks.querySelectorAll(".gruppe").forEach((g) => {
      g.hidden = !valgte.has(g.dataset.gruppe);
      if (!g.hidden) g.querySelectorAll("li[data-id]").forEach((li) => ids.push(li.dataset.id));
    });
    document.getElementById("eks-tom").hidden = ids.length > 0;
    const fr = document.getElementById("eks-fremdrift");
    const n = ids.filter((i) => sett.has(i)).length, p = ids.length ? Math.round((100 * n) / ids.length) : 0;
    fr.innerHTML = ids.length ? `<div class="fremdrift"><div class="fremdrift-tekst"><span>${n} av ${ids.length} sett</span><span>${p} %</span></div><div class="linje"><i style="width:${p}%"></i></div></div>` : "";
    const ned = document.getElementById("nedtelling");
    ned.innerHTML = "";
    if (dato.value) {
      const dager = Math.ceil((new Date(dato.value + "T09:00") - new Date()) / 864e5);
      const igjen = ids.length - n;
      if (dager < 0) ned.innerHTML = `<p class="ingress">Datoen har passert.</p>`;
      else ned.innerHTML = `<div class="nedtelling">
        <div><div class="tall">${dager}</div><span>${dager === 1 ? "dag" : "dager"} til eksamen</span></div>
        ${ids.length ? `<div><div class="tall">${igjen}</div><span>videoer igjen</span></div>` : ""}
        ${ids.length && dager > 0 && igjen ? `<div><div class="tall">${Math.ceil(igjen / dager)}</div><span>videoer per dag</span></div>` : ""}
      </div>`;
    }
  }
  if (eks) {
    dato.value = les("sl-dato", "");
    eks.addEventListener("click", (e) => {
      const c = e.target.closest(".chip");
      if (!c) return;
      valgte.has(c.dataset.tema) ? valgte.delete(c.dataset.tema) : valgte.add(c.dataset.tema);
      lagre("sl-eksamen", [...valgte]);
      eksamen();
    });
    dato.addEventListener("change", () => { lagre("sl-dato", dato.value); eksamen(); });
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
    forsokBoks.checked = lagret.forsok !== false;
    const hash = location.hash.match(/tema=([\w-]+)/);
    if (hash && T[hash[1]]) { temaer.clear(); temaer.add(hash[1]); }

    let ko = [], pos = 0, svar = {};
    const rullTil = (el) => {
      const h = document.querySelector(".topp")?.offsetHeight || 0;
      window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - h - 12, behavior: "smooth" });
    };
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const passer = (q) => temaer.has(q.t) && (q.f ? forsokBoks.checked : nivaer.has(q.n));
    const utvalg = () => S.map((q, i) => i).filter((i) => passer(S[i]));

    function visValg() {
      valg.querySelectorAll("[data-mt-tema]").forEach((b) => b.setAttribute("aria-pressed", temaer.has(b.dataset.mtTema)));
      valg.querySelectorAll("[data-mt-niva]").forEach((b) => b.setAttribute("aria-pressed", nivaer.has(b.dataset.mtNiva)));
      document.getElementById("mt-alle").textContent = temaer.size === Object.keys(T).length ? "Fjern alle" : "Velg alle";
      const n = utvalg().length;
      start.disabled = !n;
      antall.textContent = !temaer.size ? "Velg minst ett tema." : n ? `${n} spørsmål` : "Ingen spørsmål med disse valgene.";
      lagre("sl-muntlig", { temaer: [...temaer], nivaer: [...nivaer], forsok: forsokBoks.checked });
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

    function startOkt(ider) {
      ko = ider; pos = 0; svar = {};
      valg.hidden = true; kort.hidden = false;
      visKort();
      rullTil(kort);
    }

    function visKort() {
      if (pos >= ko.length) return visSlutt();
      const i = ko[pos], q = S[i], t = T[q.t];
      const forrige = pos > 0 ? S[ko[pos - 1]] : null;
      const oppf = q.g && forrige && forrige.g === q.g;
      kort.innerHTML = `
        <div class="mt-topp"><span class="mt-tema" style="--c:${t.farge}">${esc(t.navn)}</span>
          <span class="mt-niva niva-${q.f ? "f" : q.n}">${q.f ? "Forsøk" : NIVA[q.n]}</span>
          <span class="mt-teller">Spørsmål ${pos + 1} av ${ko.length}</span></div>
        <div class="mt-linje"><i style="width:${(100 * pos) / ko.length}%"></i></div>
        ${oppf ? `<p class="mt-oppf">Oppfølgingsspørsmål</p>` : ""}
        <div class="mt-sporsmal" tabindex="-1">${q.h}</div>
        <div class="mt-knapper">
          <button type="button" class="knapp mt-kan" data-mt-svar="kan" aria-pressed="${svar[i] === "kan"}">Dette kan jeg</button>
          <button type="button" class="knapp mt-ov" data-mt-svar="ov" aria-pressed="${svar[i] === "ov"}">Må øve mer</button>
        </div>
        ${t.sti ? `<p class="mt-hjelp">Står du fast? <a href="${t.sti}">Se videoene i ${esc(t.navn)}</a></p>` : ""}
        <div class="mt-nav">
          <button type="button" class="lenkeknapp" data-mt="forrige" ${pos ? "" : "hidden"}>← Forrige</button>
          <button type="button" class="lenkeknapp" data-mt="endre">Endre valg</button>
        </div>`;
      kort.querySelector(".mt-sporsmal").focus({ preventScroll: true });
      if (kort.getBoundingClientRect().top < (document.querySelector(".topp")?.offsetHeight || 0)) rullTil(kort);
    }

    function visSlutt() {
      const ov = ko.filter((i) => svar[i] === "ov"), kan = ko.filter((i) => svar[i] === "kan").length;
      kort.innerHTML = `
        <h2>Ferdig!</h2>
        <div class="mt-resultat">
          <div class="kan"><div class="tall">${kan}</div><span>kan du</span></div>
          <div class="ov"><div class="tall">${ov.length}</div><span>må du øve mer på</span></div>
        </div>
        ${ov.length ? `<div><h3>Disse må du øve mer på</h3><ol class="mt-liste">${ov.map((i) => `<li>${S[i].h}<small>${esc(T[S[i].t].navn)}</small></li>`).join("")}</ol></div>` : `<p>Bra jobba! Du har svart «Dette kan jeg» på alle spørsmålene.</p>`}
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
      else if (b.id === "mt-alle") { const alle = temaer.size === Object.keys(T).length; temaer.clear(); if (!alle) Object.keys(T).forEach((t) => temaer.add(t)); }
      else if (b === start) return startOkt(stokk(utvalg()));
      visValg();
    });
    forsokBoks.addEventListener("change", visValg);

    kort.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.mtSvar) { svar[ko[pos]] = b.dataset.mtSvar; pos++; return visKort(); }
      const h = b.dataset.mt;
      if (h === "forrige") { pos = Math.max(0, pos - 1); visKort(); }
      else if (h === "ov") startOkt(kort._ov);
      else if (h === "nytt") startOkt(stokk(utvalg()));
      else if (h === "endre") { kort.hidden = true; valg.hidden = false; visValg(); rullTil(valg); }
    });

    visValg();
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
