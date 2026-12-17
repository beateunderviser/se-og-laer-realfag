const state = { method:'begge', area:'', level:1, dir:'mix', task:null, wrong:0, done:false, right:0, total:0, streak:0, lenIdx:6, sess:null };
const MAX_WRONG = 5, HINT_AT = 3;

/* ---------- Tilpasning til nettsiden ---------- */
const OT_TEMA = window.OT_TEMA || {};          // områdeid → { navn, url } for temaet på nettsiden (settes av build.mjs)
function setTop(crumbs) {                      // crumbs: [[tekst, hash]] – tom liste = forsiden
  const topp = document.getElementById('ot-topp'), sm = document.getElementById('ot-smuler');
  if (topp) topp.hidden = crumbs.length > 0;
  if (sm) {
    sm.hidden = !crumbs.length;
    sm.innerHTML = '<a href="/">Forside</a> / <a href="#">Oppgavetrening</a>' + crumbs.map(([t, h], i) =>
      ' / ' + (i < crumbs.length - 1 ? `<a href="#${h}">${t}</a>` : `<span aria-current="page">${t}</span>`)).join('');
  }
  document.title = (crumbs.length ? crumbs[crumbs.length - 1][0] + ' – ' : '') + 'Oppgavetrening i kjemi | Se og lær realfag';
}

/* Laveste nivå der deltemaet forekommer. Regnes ut av build.mjs; ellers prøves noen oppgaver per nivå. */
const OT_NIVA = window.OT_NIVA || {};
function lowestLevel(A, cat) {
  if (OT_NIVA[A.id] && OT_NIVA[A.id][cat]) return OT_NIVA[A.id][cat];
  for (let L = 1; L <= 3; L++) for (let i = 0; i < 40; i++) {
    LASTCAT = null; const t = A.gen(L, { dir: 'mix', method: 'begge' });
    if (taskCat(A.id, t, L) === cat) return L;
  }
  return 3;
}

function renderHome() {
  state.task = null; state.done = false;
  setTop([]);
  const courseOf = a => a.course || 'Kjemi 1';
  const courses = [...new Set(AREAS.map(courseOf))];
  const tile = a => `<button class="tile" data-area="${a.id}" ${a.soon ? 'disabled' : ''}><b>${a.title}</b><span>${a.desc}</span>${a.soon ? '<br><em>Kommer</em>' : ''}</button>`;
  $('#ot-app').innerHTML = `<div class="mixintro"><p class="intro">Velg et område, eller øv på flere temaer om hverandre.</p>` +
    `<button class="btn mixbtn" id="mixBtn">Øv på flere temaer</button></div>` +
    courses.map(c => {
      const inC = AREAS.filter(a => courseOf(a) === c), groups = [...new Set(inC.map(a => a.group))];
      return `<section class="course"><h1>${c}</h1>` + groups.map(g => `<div class="group"><h2>${g}</h2><div class="grid">` +
        inC.filter(a => a.group === g).map(tile).join('') + '</div></div>').join('') + '</section>';
    }).join('');
  $('#ot-app').querySelectorAll('.tile[data-area]').forEach(b => b.onclick = () => { location.hash = b.dataset.area; });
  $('#mixBtn').onclick = () => { location.hash = 'bland'; };
  window.scrollTo(0, 0);
}

function route() {
  const parts = location.hash.slice(1).split('/'), id = decodeURIComponent(parts[0] || ''), extra = decodeURIComponent(parts.slice(1).join('/'));
  clearInterval(state.sessTimer); state.sess = null;
  if (id !== 'bland-okt') { state.mix = null; state.focus = null; }
  if (id !== 'bland' && id !== 'bland-okt' && !AREAS.some(a => a.id === id && !a.soon)) { renderHome(); return; }
  if (id === 'bland') {
    if (extra) {                                  // #bland/salter,molekyl – forhåndsvalgte temaer
      const ids = extra.split(',').filter(x => AREAS.some(a => a.id === x && !a.soon));
      state.mixSel = Object.assign(state.mixSel || { level: 1, len: 1, showTopic: true }, { areas: new Set(ids) });
    }
    renderMixSetup(); return;
  }
  if (id === 'bland-okt') { if (state.mixSel && state.mixSel.areas.size) startMix(); else location.hash = 'bland'; return; }
  const A = AREAS.find(a => a.id === id && !a.soon);
  if (extra === 'start') {                       // #salter/start – øvingen med valgene fra valgsiden
    if (state.setup && state.setup.id === id) startArea(); else location.hash = id;
    return;
  }
  const only = extra && SUBCATS[id] && SUBCATS[id].order.includes(extra) ? extra : null;   // #salter/Hydrater – bare ett deltema
  renderAreaSetup(A, only);
}
window.addEventListener('hashchange', route);

const CARD_HTML = `
    <div class="card">
      <div class="cardtop"><span id="attemptTxt"></span><div class="dots" id="dots"></div></div>
      <div class="topictag" id="topicTag"></div>
      <div class="prompt" id="prompt"></div>
      <div class="choices" id="choices"></div>
      <div class="answer" id="answerRow">
        <input id="inp" autocomplete="off" autocapitalize="off" spellcheck="false">
        <span class="unit" id="unit"></span>
        <button class="btn" id="checkBtn">Sjekk</button>
      </div>
      <div class="symbar" id="symbar"></div>
      <div class="exo" id="exo"></div>
      <div class="preview" id="preview"></div>
      <div class="help" id="help"></div>
      <div class="msg" id="msg"></div>
      <div class="hint" id="hint"></div>
      <div class="solution" id="solution"></div>
      <div id="solAfter"></div>
      <div class="next">
        <button class="btn ghost" id="nextBtn">Ny oppgave</button>
        <button class="btn ghost endbtn" id="endBtn" style="display:none">Avslutt og se resultat</button>
      </div>
    </div>
    <div class="score" id="score"></div>`;

const DIRS = { nf: 'Navn → formel', fn: 'Formel → navn', mix: 'Blandet' };
const lagret = () => { try { return JSON.parse(localStorage.getItem('sl-ot')) || {}; } catch { return {}; } };

/* Valgsiden for ett område: nivå, lengde, modus og deltemaer før man starter */
function renderAreaSetup(A, only) {
  state.task = null; state.done = false;
  setTop([[A.title, A.id]]);
  const S0 = SUBCATS[A.id], subs = S0 && !S0.byLevel ? S0.order : null, niv = OT_NIVA[A.id] || {};
  const lvlOf = c => niv[c] || 1;
  let S = state.setup;
  if (!S || S.id !== A.id || only) {
    const g = lagret()[A.id] || {};
    S = state.setup = { id: A.id, level: g.level || 1, lenIdx: g.lenIdx ?? 6, dir: g.dir || 'mix', cats: new Set(subs || []) };
    if (only) { S.cats = new Set([only]); S.level = lvlOf(only); }
  }
  let extra = '';
  if (A.type === 'naming') extra = `<div class="ctl"><span class="ctl-label">Retning</span><div class="seg segwrap" id="dirSeg">${Object.entries(DIRS).map(([k, l]) => `<button data-dir="${k}" class="${S.dir === k ? 'active' : ''}">${l}</button>`).join('')}</div></div>`;
  else if (A.type === 'calc' || A.type === 'enth') extra = `<label class="toggle"><input type="checkbox" id="strict" ${STRICT ? 'checked' : ''}> Streng modus: krev riktig antall gjeldende siffer</label>`;
  $('#ot-app').innerHTML = `<button class="back" id="backBtn">← Alle områder</button>
    <h2 class="area">${A.title}</h2>
    <p class="leveldesc">Velg hvordan du vil øve, og trykk «Start øving».</p>
    <div class="card mixsettings">
      <div class="ctl"><span class="ctl-label">Vanskelighetsgrad</span><div class="seg" id="lvlSeg">${A.levels.map((_, i) => `<button data-lvl="${i + 1}">Nivå ${i + 1}</button>`).join('')}</div></div>
      <p class="leveldesc setdesc" id="lvlDesc"></p>
      <div class="ctl"><span class="ctl-label">Lengde</span><div class="seg segwrap" id="lenSeg">${MIX_LEN.map((m, i) => `<button data-i="${i}" class="${S.lenIdx === i ? 'active' : ''}">${m[2]}</button>`).join('')}</div></div>
      ${extra}
      ${subs ? `<div class="subsel"><div class="ctl"><span class="ctl-label">Deltemaer</span><button class="linkbtn" data-all="1">Velg alle</button> · <button class="linkbtn" data-all="0">Fjern alle</button></div>
        <div class="mixgrid" id="subGrid">${subs.map(c => `<label class="mixopt"><input type="checkbox" value="${esc(c)}"> <span>${c}</span><em class="fra"></em></label>`).join('')}</div></div>` : ''}
    </div>
    <div class="mixstart"><button class="btn" id="goBtn">Start øving</button><span id="goCount" class="ctl-label"></span></div>
    ${OT_TEMA[A.id] ? `<p class="ot-video"><a href="${OT_TEMA[A.id].url}">Se videoene om ${OT_TEMA[A.id].navn.toLowerCase()} →</a></p>` : ''}`;

  const boxes = () => [...document.querySelectorAll('#subGrid input')];
  const avail = () => subs ? subs.filter(c => lvlOf(c) <= S.level) : [];
  const valgt = () => avail().filter(c => S.cats.has(c));
  const sync = () => {
    $('#lvlSeg').querySelectorAll('button').forEach(b => b.classList.toggle('active', +b.dataset.lvl === S.level));
    $('#lvlDesc').textContent = A.levels[S.level - 1] + (S.level > 1 ? ' – blandet med oppgaver fra lavere nivå' : '');
    boxes().forEach(x => {
      const L = lvlOf(x.value), ok = L <= S.level;
      x.checked = ok && S.cats.has(x.value); x.disabled = !ok;
      x.closest('.mixopt').classList.toggle('na', !ok);
      x.closest('.mixopt').querySelector('.fra').textContent = ok ? '' : `fra nivå ${L}`;
    });
    if (subs) {
      const n = valgt().length, m = avail().length;
      $('#goCount').textContent = n ? (n === m ? (m === 1 ? `1 deltema på nivå ${S.level}` : `Alle ${m} deltemaer på nivå ${S.level}`) : `${n} av ${m} deltemaer valgt`) : 'Velg minst ett deltema';
      $('#goBtn').disabled = !n;
    }
  };
  $('#lvlSeg').querySelectorAll('button').forEach(b => b.onclick = () => { S.level = +b.dataset.lvl; sync(); });
  $('#lenSeg').querySelectorAll('button').forEach(b => b.onclick = () => { S.lenIdx = +b.dataset.i; $('#lenSeg').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); });
  if ($('#dirSeg')) $('#dirSeg').querySelectorAll('button').forEach(b => b.onclick = () => { S.dir = b.dataset.dir; $('#dirSeg').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); });
  if ($('#strict')) $('#strict').onchange = e => { STRICT = e.target.checked; };
  boxes().forEach(x => x.onchange = () => { x.checked ? S.cats.add(x.value) : S.cats.delete(x.value); sync(); });
  document.querySelectorAll('[data-all]').forEach(b => b.onclick = () => { S.cats = new Set(b.dataset.all === '1' ? subs : []); sync(); });
  $('#backBtn').onclick = () => { location.hash = ''; };
  $('#goBtn').onclick = () => {
    const v = valgt();
    S.focus = subs && v.length < avail().length ? { [A.id]: v } : null;
    try { const g = lagret(); g[A.id] = { level: S.level, lenIdx: S.lenIdx, dir: S.dir }; localStorage.setItem('sl-ot', JSON.stringify(g)); } catch {}
    if (location.hash === '#' + A.id + '/start') startArea(); else location.hash = A.id + '/start';
  };
  sync(); window.scrollTo(0, 0);
}

function startArea() {
  const S = state.setup;
  state.area = S.id; state.level = S.level; state.lenIdx = S.lenIdx; state.dir = S.dir; state.method = 'begge';
  state.focus = S.focus;
  renderMain(); startRound(); window.scrollTo(0, 0);
}

function renderMain() {
  const A = AREAS.find(a => a.id === state.area);
  setTop([[A.title, A.id], ['Øving', A.id + '/start']]);
  const f = state.focus && state.focus[A.id];
  const info = [`Nivå ${state.level}`, MIX_LEN[state.lenIdx][2]];
  if (A.type === 'naming') info.push(DIRS[state.dir]);
  if (f) info.push(f.length === 1 ? f[0] : `${f.length} deltemaer`);
  $('#ot-app').innerHTML = `
    <button class="back" id="backBtn">← Avslutt</button>
    <div class="mixhead"><h2 class="area">${A.title}</h2><span class="mixprog" id="prog"></span></div>
    <p class="leveldesc">${info.join(' · ')}${f && f.length > 1 ? `<br><span class="deltema-liste">${f.join(', ')}</span>` : ''}</p>
    ${CARD_HTML}
    ${OT_TEMA[A.id] ? `<p class="ot-video"><a href="${OT_TEMA[A.id].url}">Se videoene om ${OT_TEMA[A.id].navn.toLowerCase()} →</a></p>` : ''}`;
  $('#backBtn').onclick = () => { if (state.sess && state.sess.count) renderSummary(); else location.hash = A.id; };
  wireCard();
  updateScore();
}
function wireCard() {
  $('#checkBtn').onclick = () => doCheck();
  $('#nextBtn').onclick = newTask;
  $('#endBtn').onclick = () => renderSummary();
  $('#inp').addEventListener('input', updatePreview);
  $('#inp').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (state.done) newTask(); else doCheck(); }
  });
}

/* Høyere nivåer blander inn oppgaver fra lavere nivåer */
function effectiveLevel(L) {
  const r = Math.random();
  if (L === 2) return r < 0.7 ? 2 : 1;
  if (L === 3) return r < 0.6 ? 3 : r < 0.85 ? 2 : 1;
  return 1;
}

/* Lag en oppgave – i fokusøving bare fra de valgte deltemaene */
function genTask(A, level, opts) {
  const allow = state.focus && state.focus[A.id], tries = allow ? 150 : 1;
  for (let i = 0; i < tries; i++) {
    const L = effectiveLevel(level); LASTCAT = null;
    const t = A.gen(L, opts), c = taskCat(A.id, t, L);
    if (!allow || allow.includes(c) || i === tries - 1) { state.taskLevel = L; state.task = t; state.taskCat = c; return; }
  }
}
function focusBar() {
  const f = state.focus && !state.mix && state.focus[state.area];
  return f ? `<div class="focusbar">Fokusøving: <b>${f.join(', ')}</b> <button class="linkbtn" id="focusOff">Øv på alt igjen</button></div>` : '';
}

function newTask() {
  let A;
  if (sessOver()) { renderSummary(); return; }
  if (state.mix) {
    const M = state.mix;
    if (state.focus) M.areas = Object.keys(state.focus);
    let cands = M.areas.filter(id => id !== M.last || M.areas.length === 1);
    const min = Math.min(...cands.map(id => M.served[id] || 0));
    cands = cands.filter(id => (M.served[id] || 0) === min);
    const id = pick(cands); M.last = id; M.served[id] = (M.served[id] || 0) + 1; M.current = id;
    A = AREAS.find(a => a.id === id);
    $('#topicTag').innerHTML = M.showTopic ? A.title : '';
    genTask(A, M.level, { dir: 'mix', method: 'begge' });
    if (M.showTopic && state.focus) $('#topicTag').innerHTML = A.title + ' · ' + state.taskCat;
  } else {
    A = AREAS.find(a => a.id === state.area);
    genTask(A, state.level, { dir: state.dir, method: state.method });
  }
  state.wrong = 0; state.done = false; state.hinted = false; state.anyWrong = false;
  updateProg();
  const t = state.task;
  state.stage = t.pre ? 'pre' : 'main';
  ['#msg', '#hint', '#solution'].forEach(s => { $(s).className = s.slice(1) === 'msg' ? 'msg' : s.slice(1); $(s).innerHTML = ''; });
  $('#solAfter').innerHTML = '';
  $('#nextBtn').textContent = 'Hopp over';
  setupStage();
}

const cur = () => state.stage === 'pre' ? state.task.pre : state.task;

function setupStage() {
  const t = cur(), T = state.task;
  $('#prompt').innerHTML = !T.pre ? T.prompt
    : state.stage === 'pre' ? T.prompt + '<p><b>Steg 1:</b> Skriv den balanserte reaksjonslikningen.</p>'
    : T.prompt + '<p><b>Steg 2:</b> Svar på spørsmålet. Reaksjonslikningen er</p>' + T.eqShow;
  const isChoice = t.kind === 'choice', isCoef = t.kind === 'coef';
  $('#answerRow').style.display = isChoice || isCoef ? 'none' : '';
  $('#choices').innerHTML = isChoice ? t.options.map((o, i) => `<button class="choice" data-i="${i}">${o.html}</button>`).join('') : '';
  $('#choices').classList.toggle('wide', !!t.wide);
  $('#choices').classList.toggle('stack', !!t.stack);
  if (isCoef) {
    $('#choices').innerHTML = '<div class="coefrow">' + t.terms.map((f, i) =>
      (i === t.nL ? '<span class="op">→</span>' : i > 0 ? '<span class="op">+</span>' : '') +
      `<span class="term"><input class="coef" data-i="${i}" inputmode="numeric" autocomplete="off"> ${fmtF(f)}</span>`).join('') +
      '</div><button class="btn" id="coefCheck">Sjekk</button>';
    const read = () => [...$('#choices').querySelectorAll('.coef')].map(x => { const v = x.value.trim(); return v === '' ? 1 : /^\d+$/.test(v) ? +v : null; });
    $('#coefCheck').onclick = () => doCheck(read());
    $('#choices').querySelectorAll('.coef').forEach(x => x.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (state.done) newTask(); else doCheck(read()); }
    }));
  }
  if (isChoice) $('#choices').querySelectorAll('.choice').forEach(b => b.onclick = () => {
    if (state.done) return;
    const o = t.options[+b.dataset.i];
    const good = t.check(o.value).ok;
    b.classList.add(good ? 'right' : 'wrong'); if (!good) b.disabled = true;
    doCheck(o.value);
  });
  $('#unit').innerHTML = t.kind === 'number' ? t.unit : '';
  $('#exo').innerHTML = t.ex ? '<span class="ctl-label">Reaksjonen er</span>' +
    '<label><input type="radio" name="exo" value="exo"> eksoterm</label><label><input type="radio" name="exo" value="endo"> endoterm</label>' : '';
  const inp = $('#inp');
  inp.value = ''; inp.disabled = false;
  inp.placeholder = t.kind === 'formula' ? 'f.eks. Fe2(SO4)3' : t.kind === 'name' ? 'Skriv navnet' : t.kind === 'equation' ? 'f.eks. 2H2 + O2 -> 2H2O' : t.kind === 'conf' ? 'f.eks. 1s2 2s2 2p6 eller [Ne] 3s1' : 'Svar';
  inp.inputMode = 'text';
  $('#help').innerHTML = t.kind === 'formula'
    ? 'Skriv tall som vanlig – de blir senket automatisk. Krystallvann: bruk * eller punktum, f.eks. CuSO4*5H2O.'
    : t.kind === 'number' ? 'Bruk komma eller punktum. Tierpotens: 6,02e23 eller 6,02*10^23. Ikke skriv enhet.'
    : t.kind === 'conf' ? 'Skriv orbitalene med mellomrom, f.eks. 1s2 2s2 2p6. Antall elektroner blir hevet automatisk. Kortform som [Ne] 3s1 er også lov.'
    : t.kind === 'equation' ? 'Skriv koeffisienten foran formelen. Bruk + mellom stoffer og -> eller = som pil. Ladning skrives med ^, f.eks. Ag^+ og SO4^2-.' : '';
  setupSymbar(t.kind);
  $('#checkBtn').style.display = '';
  updatePreview(); updateAttempts();
  if (isChoice) $('#choices button').focus(); else if (isCoef) $('#choices .coef').focus(); else inp.focus();
}

/* Symbolknapper over svarfeltet (nyttig på mobil og Chromebook) */
const SYMS = {
  equation: [['X⁺', '^+'], ['X⁻', '^-'], ['X²⁺', '^2+'], ['X²⁻', '^2-'], ['X³⁺', '^3+'], ['X³⁻', '^3-'], ['+', ' + '], ['→', ' -> '], ['⇌', ' <=> '], ['(s)', '(s)'], ['(l)', '(l)'], ['(g)', '(g)'], ['(aq)', '(aq)']],
  formula: [['( )', '()', -1], ['·', '*']],
  number: [['· 10ˣ', '*10^'], ['−', '-']]
};
function setupSymbar(kind) {
  const bar = $('#symbar'), list = SYMS[kind];
  bar.innerHTML = list ? list.map(([l], i) => `<button type="button" data-i="${i}">${l}</button>`).join('') : '';
  bar.style.display = list ? '' : 'none';
  bar.querySelectorAll('button').forEach(b => {
    b.onmousedown = e => e.preventDefault();          // behold markøren i svarfeltet
    b.onclick = () => {
      const inp = $('#inp'); if (inp.disabled) return;
      const [, ins, back = 0] = list[+b.dataset.i];
      const a = inp.selectionStart ?? inp.value.length, z = inp.selectionEnd ?? a;
      inp.value = inp.value.slice(0, a) + ins + inp.value.slice(z);
      const p = a + ins.length + back; inp.setSelectionRange(p, p); inp.focus(); updatePreview();
    };
  });
}

function updatePreview() {
  const t = state.task && cur(), v = $('#inp').value;
  if (!t || !v.trim()) { $('#preview').innerHTML = ''; return; }
  if (t.kind === 'formula') $('#preview').innerHTML = 'Forhåndsvisning: <b>' + fmtF(normFormulaInput(v)) + '</b>';
  else if (t.kind === 'conf') $('#preview').innerHTML = 'Forhåndsvisning: <b>' + esc(v).replace(/\^/g, '').replace(/(\d[spdf])(\d{1,2})/gi, '$1<sup>$2</sup>') + '</b>';
  else if (t.kind === 'equation') {
    const prot = v.trim().replace(/\^(\d*)([+\-])/g, (m, d, s) => '^' + d + (s === '+' ? '\u0001' : '\u0002'));
    $('#preview').innerHTML = 'Forhåndsvisning: <b>' + prot.replace(/\s*(<=+>|<-+>|⇌)\s*/g, ' ⇌ ').replace(/\s*(-+>|=>|→|=)\s*/g, ' → ').replace(/\s*\+\s*/g, ' + ').split(' ')
      .map(w => w === '→' || w === '⇌' || w === '+' ? w : fmtF(normFormulaInput(w.replace(/\u0001/g, '+').replace(/\u0002/g, '-')))).join(' ') + '</b>';
  }
  else if (t.kind === 'number') {
    const p = parseNumber(v);
    $('#preview').innerHTML = p ? 'Tolket som: <b>' + fmtNumRaw(v) + '</b>' : '';
  } else $('#preview').innerHTML = '';
}
/* Vis tallet slik eleven skrev det, men pent formatert */
function fmtNumRaw(v) {
  const n = v.trim().replace(/\s+/g, '').replace(/−/g, '-').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, c => SUP[c]);
  const m = /^([+-]?)([\d.,]+)(?:[eE]([+-]?\d+)|[*x×·]10\^?([+-]?\d+))?$/.exec(n);
  if (!m) return esc(v);
  const mant = (m[1] === '-' ? '−' : '') + m[2].replace('.', ',');
  const exp = m[3] ?? m[4];
  return exp != null ? `${mant} · 10<sup>${exp.replace('-', '−').replace('+', '')}</sup>` : mant;
}

function checkEx(t, v) {
  const sel = document.querySelector('input[name=exo]:checked');
  const r = t.check(v);
  if (r.noCount) return r;
  if (!sel) return { ok: false, noCount: true, msg: 'Kryss av for om reaksjonen er eksoterm eller endoterm.' };
  const exOk = sel.value === t.ex;
  if (r.ok && exOk) return r;
  if (r.ok) return { ok: false, msg: 'Tallet er riktig, men sjekk om reaksjonen er eksoterm eller endoterm.' };
  return exOk ? r : { ok: false, msg: r.msg + ' Sjekk også om reaksjonen er eksoterm eller endoterm.' };
}

function showMsg(cls, html) { const m = $('#msg'); m.className = 'msg show ' + cls; m.innerHTML = html; }

function doCheck(override) {
  if (state.done) return;
  const t = cur(), v = override ?? $('#inp').value;
  const r = t.ex ? checkEx(t, v) : t.check(v);
  if (r.noCount) { showMsg('info', r.msg); return; }
  if (state.stage === 'pre' && (r.ok || state.wrong + 1 >= MAX_WRONG)) {
    const msg = r.ok ? '<b>Riktig likning!</b> Gå videre til steg 2.' : `${r.msg}<br>Riktig likning: <b>${t.answerHTML}</b>. Gå videre til steg 2.`;
    if (!r.ok) state.hinted = true;   // likningen ble gitt
    state.stage = 'main'; state.wrong = 0;
    $('#hint').className = 'hint'; $('#hint').innerHTML = '';
    setupStage();
    showMsg(r.ok ? 'ok' : 'bad', msg);
    return;
  }
  if (r.ok) {
    state.done = true; state.right++; state.total++; state.streak++; record(true);
    showMsg('ok', '<b>Riktig!</b>' + (t.kind === 'number' ? ' ' + t.answerHTML : '') + (r.note ? '<br>' + r.note : ''));
    $('#solAfter').innerHTML = `<details class="sol"><summary>Se løsningsforslag</summary><div class="solution show">${t.solution}</div></details>`;
    finish();
    return;
  }
  state.wrong++; state.anyWrong = true;
  updateAttempts();
  if (state.wrong >= (t.maxWrong || MAX_WRONG)) {
    state.done = true; state.total++; state.streak = 0; record(false);
    showMsg('bad', `${r.msg}<br>Fasit: <b>${t.answerHTML}</b>`);
    $('#solution').className = 'solution show';
    $('#solution').innerHTML = '<h4>Løsning</h4>' + t.solution;
    finish();
    return;
  }
  showMsg('bad', r.msg);
  if (state.wrong >= HINT_AT) {
    let h = t.hint;
    if (t.sigInfo && STRICT) h += ` Svaret skal ha like mange gjeldende siffer som den oppgitte verdien med færrest gjeldende siffer.`;
    if (t.pHdec && STRICT) h += ` pH skal ha like mange desimaler som antall gjeldende siffer i konsentrasjonen (${t.pHdec}).`;
    state.hinted = true;
    $('#hint').className = 'hint show';
    $('#hint').innerHTML = '<h4>Hint</h4>' + h;
  }
  $('#inp').select();
}

function finish() {
  $('#inp').disabled = true;
  document.querySelectorAll('input[name=exo]').forEach(x => x.disabled = true);
  const t = state.task;
  if (t.kind === 'coef') { $('#choices').querySelectorAll('input').forEach(x => x.disabled = true); $('#coefCheck').style.display = 'none'; }
  if (t.kind === 'choice') $('#choices').querySelectorAll('.choice').forEach(b => {
    b.disabled = true;
    if (t.check(t.options[+b.dataset.i].value).ok) b.classList.add('right');
  });
  $('#checkBtn').style.display = 'none';
  $('#nextBtn').textContent = sessOver() ? 'Se resultatet →' : 'Neste oppgave →';
  $('#nextBtn').focus();
  updateScore();
}

function updateAttempts() {
  const max = (state.task && cur().maxWrong) || MAX_WRONG;
  $('#attemptTxt').textContent = state.wrong && max > 1 ? `Feil forsøk: ${state.wrong} av ${max}` : '';
  $('#dots').innerHTML = max === 1 ? '' : Array.from({ length: max }, (_, i) => `<span class="${i < state.wrong ? 'x' : ''}"></span>`).join('');
}
function updateScore() { updateProg(); }

/* =========================================================
   Blandet øving: flere temaer i tilfeldig rekkefølge
   ========================================================= */
const MIX_LEN = [['n', 10, '10 oppgaver'], ['n', 20, '20 oppgaver'], ['n', 30, '30 oppgaver'], ['t', 10, '10 min'], ['t', 20, '20 min'], ['t', 30, '30 min'], ['e', 0, 'Endeløs']];
function renderMixSetup() {
  state.task = null;
  setTop([['Øv på flere temaer', 'bland']]);
  const S = state.mixSel = state.mixSel || { areas: new Set(), level: 1, len: 1, showTopic: true };
  const courseOf = a => a.course || 'Kjemi 1', open = AREAS.filter(a => !a.soon);
  const courses = [...new Set(open.map(courseOf))];
  $('#ot-app').innerHTML = `<button class="back" id="backBtn">← Alle områder</button><h2 class="area">Øv på flere temaer</h2>
    <p class="leveldesc">Velg innstillinger og temaene du vil øve på. Du får oppgaver fra temaene i tilfeldig rekkefølge.</p>
    <div class="card mixsettings">
      <div class="ctl"><span class="ctl-label">Vanskelighetsgrad</span><div class="seg" id="mixLvl">${[1, 2, 3].map(l => `<button data-l="${l}" class="${S.level === l ? 'active' : ''}">Nivå ${l}</button>`).join('')}</div></div>
      <div class="ctl"><span class="ctl-label">Lengde</span><div class="seg segwrap" id="mixLen">${MIX_LEN.map((m, i) => `<button data-i="${i}" class="${S.len === i ? 'active' : ''}">${m[2]}</button>`).join('')}</div></div>
      <label class="toggle"><input type="checkbox" id="mixTopic" ${S.showTopic ? 'checked' : ''}> Vis temaet over hver oppgave</label>
      <label class="toggle"><input type="checkbox" id="mixStrict" ${STRICT ? 'checked' : ''}> Streng modus: krev riktig antall gjeldende siffer</label>
    </div>
    <div class="mixall"><button class="linkbtn" data-all="1">Velg alle</button> · <button class="linkbtn" data-all="0">Fjern alle</button></div>` +
    courses.map(c => {
      const inC = open.filter(a => courseOf(a) === c), groups = [...new Set(inC.map(a => a.group))];
      return `<section class="course mixcourse"><h1>${c} <button class="linkbtn" data-course="${c}">velg alle i ${c}</button></h1>` + groups.map(g => `<div class="group"><h2>${g} <button class="linkbtn" data-grp="${c}|${g}">velg alle</button></h2><div class="mixgrid">` +
        inC.filter(a => a.group === g).map(a => `<label class="mixopt"><input type="checkbox" value="${a.id}" ${S.areas.has(a.id) ? 'checked' : ''}> ${a.title}</label>`).join('') + '</div></div>').join('') + '</section>';
    }).join('') +
    `<div class="mixstart"><button class="btn" id="mixGo">Start øving</button><span id="mixCount" class="ctl-label"></span></div>`;
  const sync = () => {
    S.areas = new Set([...document.querySelectorAll('.mixopt input:checked')].map(x => x.value));
    $('#mixCount').textContent = S.areas.size ? `${S.areas.size} tema${S.areas.size > 1 ? 'er' : ''} valgt` : 'Velg minst ett tema';
    $('#mixGo').disabled = !S.areas.size;
  };
  document.querySelectorAll('.mixopt input').forEach(x => x.onchange = sync);
  document.querySelectorAll('[data-all]').forEach(b => b.onclick = () => { document.querySelectorAll('.mixopt input').forEach(x => x.checked = b.dataset.all === '1'); sync(); });
  document.querySelectorAll('[data-course]').forEach(b => b.onclick = () => {
    const ids = open.filter(a => courseOf(a) === b.dataset.course).map(a => a.id);
    const boxes = [...document.querySelectorAll('.mixopt input')].filter(x => ids.includes(x.value)), allOn = boxes.every(x => x.checked);
    boxes.forEach(x => x.checked = !allOn); sync();
  });
  document.querySelectorAll('[data-grp]').forEach(b => b.onclick = () => {
    const [c, g] = b.dataset.grp.split('|'), ids = open.filter(a => courseOf(a) === c && a.group === g).map(a => a.id);
    const boxes = [...document.querySelectorAll('.mixopt input')].filter(x => ids.includes(x.value)), allOn = boxes.every(x => x.checked);
    boxes.forEach(x => x.checked = !allOn); sync();
  });
  $('#mixLvl').querySelectorAll('button').forEach(b => b.onclick = () => { S.level = +b.dataset.l; $('#mixLvl').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); });
  $('#mixLen').querySelectorAll('button').forEach(b => b.onclick = () => { S.len = +b.dataset.i; $('#mixLen').querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b)); });
  $('#mixTopic').onchange = e => { S.showTopic = e.target.checked; };
  $('#mixStrict').onchange = e => { STRICT = e.target.checked; };
  $('#backBtn').onclick = () => { location.hash = ''; };
  $('#mixGo').onclick = () => { if (location.hash === '#bland-okt') startMix(); else location.hash = 'bland-okt'; };
  sync(); window.scrollTo(0, 0);
}
function startMix() {
  setTop([['Øv på flere temaer', 'bland'], ['Blandet øving', 'bland']]);
  const S = state.mixSel, L = MIX_LEN[S.len];
  state.mix = { areas: [...S.areas], level: S.level, showTopic: S.showTopic, served: {}, last: null };
  $('#ot-app').innerHTML = `<button class="back" id="backBtn">← Avslutt</button>
    <div class="mixhead"><h2 class="area">Blandet øving</h2><span class="mixprog" id="prog"></span></div>
    <p class="leveldesc">Nivå ${S.level} · ${state.focus ? Object.keys(state.focus).length : state.mix.areas.length} temaer${S.level > 1 ? ' · blandet med oppgaver fra lavere nivå' : ''}</p>
    ${state.focus ? `<div class="focusbar">Fokusøving på deltemaene du bommet på <button class="linkbtn" id="focusOff">Øv på alt igjen</button></div>` : ''}
    ${CARD_HTML}`;
  if ($('#focusOff')) $('#focusOff').onclick = () => { state.focus = null; if (state.sess && state.sess.count) renderSummary(); else startMix(); };
  $('#backBtn').onclick = () => { if (state.sess && state.sess.count) renderSummary(); else location.hash = 'bland'; };
  wireCard();
  newSession(S.len);
  newTask(); window.scrollTo(0, 0);
}
/* =========================================================
   Runder: antall/tid/endeløs, kategorier og resultatside
   (felles for enkeltområder og blandet øving)
   ========================================================= */
const CATS = [['first', 'Første forsøk'], ['several', 'Flere forsøk, uten hint'], ['hint', 'Med hint'], ['fasit', 'Fasit vist']];
function newSession(lenIdx) {
  clearInterval(state.sessTimer);
  const L = MIX_LEN[lenIdx];
  state.sess = { mode: L[0], n: L[0] === 'n' ? L[1] : 0, end: L[0] === 't' ? Date.now() + L[1] * 60000 : 0,
    count: 0, right: 0, cats: { first: 0, several: 0, hint: 0, fasit: 0 }, res: {} };
  if (L[0] === 't') state.sessTimer = setInterval(updateProg, 1000);
}
function startRound() { newSession(state.lenIdx); newTask(); }
function sessOver() {
  const S = state.sess; if (!S) return false;
  if (S.mode === 'n') return S.count >= S.n;
  if (S.mode === 't') return Date.now() >= S.end && (state.done || !state.task);
  return false;
}
function record(ok) {
  const S = state.sess; if (!S) return;
  const cat = !ok ? 'fasit' : state.hinted ? 'hint' : state.anyWrong ? 'several' : 'first';
  const z = () => ({ first: 0, several: 0, hint: 0, fasit: 0, total: 0 });
  const key = state.mix ? state.mix.current : state.taskCat;
  const r = S.res[key] = S.res[key] || z();
  r[cat]++; r.total++; S.cats[cat]++; S.count++; if (ok) S.right++;
  if (state.mix) { r.sub = r.sub || {}; const s = r.sub[state.taskCat] = r.sub[state.taskCat] || z(); s[cat]++; s.total++; }
  updateProg();
}
function updateProg() {
  const S = state.sess, el = $('#prog'); if (!S || !el) return;
  const tail = S.count ? ` · ${S.right} riktige, ${S.cats.first} på første forsøk` : '';
  if (S.mode === 'n') el.textContent = `Oppgave ${Math.min(S.count + (state.done ? 0 : 1), S.n)} av ${S.n}` + tail;
  else if (S.mode === 't') {
    const left = Math.max(0, S.end - Date.now()), m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
    el.textContent = (left > 0 ? `Tid igjen: ${m}:${String(s).padStart(2, '0')}` : 'Tiden er ute – fullfør oppgaven') + tail;
    if (!left && state.done && $('#nextBtn')) $('#nextBtn').textContent = 'Se resultatet →';
  } else el.textContent = S.count ? `${S.count} oppgave${S.count > 1 ? 'r' : ''}` + tail : '';
  const eb = $('#endBtn'); if (eb) eb.style.display = S.count ? '' : 'none';
}
function renderSummary(changed) {
  clearInterval(state.sessTimer);
  const S = state.sess, isMix = !!state.mix, A = !isMix && AREAS.find(a => a.id === state.area);
  state.task = null; state.done = false;
  const mast = r => (r.first + r.several) / r.total;
  const ord = id => (SUBCATS[id] ? SUBCATS[id].order : ['Nivå 1', 'Nivå 2', 'Nivå 3']);
  const sortCats = (id, keys) => keys.sort((x, y) => { const o = ord(id), i = o.indexOf(x), j = o.indexOf(y); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
  let rows;
  if (isMix) rows = Object.entries(S.res).map(([k, r]) => ({ k, r, label: AREAS.find(a => a.id === k).title })).sort((a, b) => mast(a.r) - mast(b.r));
  else rows = sortCats(A.id, Object.keys(S.res)).map(k => ({ k, r: S.res[k], label: k }));
  const pct = x => Math.round(100 * x);
  const bar = r => '<div class="otbar stack">' + CATS.filter(([c]) => r[c]).map(([c, l]) =>
    `<span class="c-${c}" style="width:${100 * r[c] / r.total}%" title="${l}: ${r[c]}"></span>`).join('') + '</div>';
  const weak = rows.filter(x => mast(x.r) < 0.6).map(x => x.label);
  const hinted = rows.filter(x => mast(x.r) >= 0.6 && (x.r.hint || x.r.fasit)).map(x => x.label);
  let advice = '';
  if (weak.length) advice = `Øv mer på: <b>${weak.join(', ')}</b>. Her trengte du ofte hint eller måtte se fasit.`;
  if (hinted.length) advice += (advice ? '<br>' : 'Bra jobbet! ') + `Noen oppgaver i <b>${hinted.join(', ')}</b> klarte du bare med hint eller fasit – det kan lønne seg å øve litt mer på dem.`;
  if (!advice && S.count) advice = 'Veldig bra – du klarte alle oppgavene uten hint!';
  const rowHTML = (x, i) => {
    const subs = isMix && x.r.sub ? sortCats(x.k, Object.keys(x.r.sub)) : [];
    const main = `<tr${subs.length ? ` class="expand" data-i="${i}" title="Trykk for å se deltemaer"` : ''}><td>${subs.length ? '<span class="arr">▸</span> ' : ''}${x.label}</td><td>${x.r.total - x.r.fasit} av ${x.r.total}</td><td>${bar(x.r)}</td></tr>`;
    return main + subs.map(k => { const s = x.r.sub[k]; return `<tr class="subrow" data-of="${i}" hidden><td>${k}</td><td>${s.total - s.fasit} av ${s.total}</td><td>${bar(s)}</td></tr>`; }).join('');
  };
  const C = S.cats, bad = r => r.hint + r.fasit > 0, focus = {};
  if (isMix) Object.entries(S.res).forEach(([id, r]) => { const cs = Object.entries(r.sub || {}).filter(([, x]) => bad(x)).map(([c]) => c); if (cs.length) focus[id] = cs; });
  else { const cs = Object.entries(S.res).filter(([, x]) => bad(x)).map(([c]) => c); if (cs.length) focus[A.id] = cs; }
  const hasFocus = Object.keys(focus).length > 0;
  const focusBtn = hasFocus ? `<button class="btn" id="focusBtn">Øv mer på det du bommet på</button>` : '';
  $('#ot-app').innerHTML = `<button class="back" id="backBtn">← Alle områder</button>
    <h2 class="area">Resultat${A ? ' – ' + A.title : ''}</h2>
    ${changed ? '<p class="leveldesc">Du endret innstillingene. Her er resultatet fra runden du hadde – trykk «Start ny runde» for å fortsette.</p>' : ''}
    <div class="card">` + (S.count ? `<p class="mixtotal">Du fikk <b>${S.right} av ${S.count}</b> riktige (${pct(S.right / S.count)} %).</p>
    <p class="cattxt">${CATS.map(([c, l]) => `<span class="lg"><i class="c-${c}"></i>${l}: <b>${C[c]}</b></span>`).join('')}</p>
    <table class="tbl mixres"><thead><tr><th>${isMix ? 'Tema' : 'Deltema'}</th><th>Riktige</th><th>Hvordan det gikk</th></tr></thead><tbody>` +
    rows.map(rowHTML).join('') +
    `</tbody></table>
    ${isMix ? '<p class="leveldesc">Trykk på et tema for å se hvordan det gikk på deltemaene.</p>' : ''}
    <p class="mixadvice">${advice}</p>` : '<p class="mixtotal">Du svarte ikke på noen oppgaver i denne runden.</p>') +
    (hasFocus ? `<p class="leveldesc">«Øv mer på det du bommet på» gir en ny runde med bare de deltemaene der du trengte hint eller måtte se fasit: <b>${[...new Set(Object.values(focus).flat())].join(', ')}</b>.</p>` : '') +
    (isMix ? `<div class="next">${focusBtn}<button class="btn ${hasFocus ? 'ghost' : ''}" id="againBtn">Øv på nytt med samme valg</button><button class="btn ghost" id="editBtn">Endre valg</button></div>`
           : `<div class="next">${focusBtn}<button class="btn ${hasFocus ? 'ghost' : ''}" id="againBtn">Øv på nytt med samme valg</button><button class="btn ghost" id="editBtn">Endre innstillinger</button></div>`) +
    `</div>`;
  $('#backBtn').onclick = () => { location.hash = ''; };
  document.querySelectorAll('tr.expand').forEach(tr => tr.onclick = () => {
    const open = tr.classList.toggle('open');
    document.querySelectorAll(`tr.subrow[data-of="${tr.dataset.i}"]`).forEach(s => s.hidden = !open);
  });
  if (isMix) {
    $('#againBtn').onclick = () => { state.focus = null; startMix(); };
    $('#editBtn').onclick = () => { location.hash = 'bland'; };
    if (hasFocus) $('#focusBtn').onclick = () => { state.focus = focus; startMix(); };
  } else {
    $('#againBtn').onclick = () => { startArea(); };
    $('#editBtn').onclick = () => { location.hash = A.id; };
    if (hasFocus) $('#focusBtn').onclick = () => { state.focus = focus; renderMain(); startRound(); window.scrollTo(0, 0); };
  }
  (hasFocus ? $('#focusBtn') : $('#againBtn')).focus();
  window.scrollTo(0, 0);
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeTables();
  if (e.target.closest && e.target.closest('.sok, .ot-tab')) return;   // søkefeltet og tabellpanelet
  if (e.key === 'Enter' && state.task && state.done && document.activeElement !== $('#nextBtn')) newTask();
});

function $(s) { return document.querySelector(s); }
initTables();
route();
