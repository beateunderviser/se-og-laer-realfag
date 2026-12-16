/* =========================================================
   Tabellpanel: verdiene oppgavene bruker (Udir-vedlegget «Tabeller og formler i kjemi»)
   ========================================================= */
const tbl = (head, rows, cls = '') => `<table class="tbl ${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>` +
  rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') + '</tbody></table>';
const dec = (x, d) => x.toFixed(d).replace('.', ',').replace('-', '−');
const TABS = [
  ['Grunnstoffer', () => {
    const syms = [...new Set([...ELS, ...Object.keys(AM)])];
    return '<p class="ot-tabnote">Molar masse og elektronegativitet (Paulings skala).</p>' +
      tbl(['Symbol', 'M (g/mol)', 'EN'], syms.map(s => { const i = ELS.indexOf(s); return [`<b>${s}</b>`, AM[s] ? dec(AM[s], AM[s] < 10 ? 3 : 2) : '–', i >= 0 && EN[i] != null ? dec(EN[i], 1) : '–']; }), 'ot-3');
  }],
  ['Syrer og baser', () => {
    const A = new Map(), add = (f, n, K) => { if (f && K && !A.has(f)) A.set(f, [n, K]); };
    WEAK_A.forEach(x => add(x.f, x.n, x.Ka));
    BSALT.forEach(x => add(x.HB, x.hn, x.Ka));
    AMFO.forEach(x => { add(x.acid, x.acn, x.KaA); add(x.ion, x.in, x.Ka); });
    BUF2.forEach(x => add(x.as, x.an, x.Ka));
    const B = new Map(); WEAK_B.forEach(x => B.set(x.f, [x.n, x.Kb])); ASALT.forEach(x => { if (!B.has(x.B)) B.set(x.B, [x.bn, x.Kb]); });
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    return '<p class="ot-tabnote">Syrekonstanter K<sub>a</sub> og basekonstanter K<sub>b</sub> ved 25 °C. K<sub>w</sub> = 1,0 · 10<sup>−14</sup>.</p>' +
      '<h4>Syrer</h4>' + tbl(['Navn', 'Formel', 'K<sub>a</sub>'], [...A].sort((a, b) => b[1][1] - a[1][1]).map(([f, [n, K]]) => [cap(n), fmtF(f), sci(K)]), 'ot-3') +
      '<h4>Baser</h4>' + tbl(['Navn', 'Formel', 'K<sub>b</sub>'], [...B].sort((a, b) => b[1][1] - a[1][1]).map(([f, [n, K]]) => [cap(n), fmtF(f), sci(K)]), 'ot-3') +
      '<p class="ot-tabnote">Sterke syrer (protolyseres fullstendig): HCl, HBr, HI, HNO<sub>3</sub>, H<sub>2</sub>SO<sub>4</sub> (første trinn).</p>';
  }],
  ['Spenningsrekka', () => '<p class="ot-tabnote">Standard reduksjonspotensialer ved 25 °C.</p>' +
    tbl(['Halvreaksjon', 'E° (V)'], [...COUPLES].sort((a, b) => a.E - b.E).map(c => [eqStrH(halfStr(c)).replace(/<div class="eq">|<\/div><br>/g, '').replace(/→/, '⇌'), Estr(c.E)]))],
  ['Termodynamikk', () => {
    const keys = [...new Set([...Object.keys(TD), ...Object.keys(FH)])].sort((a, b) => a.localeCompare(b, 'no'));
    const fs = k => { const m = /^(.*)\((\w+)\)$/.exec(k); return fmtF(m[1]) + `(${m[2]})`; };
    return '<p class="ot-tabnote">Standard dannelsesentalpi ΔH°<sub>f</sub> og standard entropi S° ved 25 °C.</p>' +
      tbl(['Stoff', 'ΔH°<sub>f</sub> (kJ/mol)', 'S° (J/(mol·K))'], keys.map(k => [fs(k), dec(TD[k] ? TD[k][0] : FH[k], 1), TD[k] ? dec(TD[k][1], 1) : '–']), 'ot-3');
  }],
  ['Bindingsentalpier', () => '<p class="ot-tabnote">Gjennomsnittlige bindingsentalpier (kJ/mol) som brukes i oppgavene.</p>' +
    tbl(['Binding', 'kJ/mol'], Object.entries(BOND).map(([b, v]) => [b, String(v)]))],
  ['Løselighet', () => {
    const ion = { Br: 'Br^-', Cl: 'Cl^-', CO3: 'CO3^2-', CrO4: 'CrO4^2-', I: 'I^-', OH: 'OH^-', S: 'S^2-', SO4: 'SO4^2-' };
    const cat = k => { const m = /^([A-Z][a-z]?)(\d)$/.exec(k); return fmtF(m[1] + '^' + (m[2] === '1' ? '' : m[2]) + '+'); };
    return '<p class="ot-tabnote">L = lettløselig, T = tungtløselig, U = uløselig, R = reagerer med vann, – = finnes ikke. Salter med Na<sup>+</sup>, K<sup>+</sup>, NH<sub>4</sub><sup>+</sup> og NO<sub>3</sub><sup>−</sup> er lettløselige.</p>' +
      `<div class="ot-scroll">` + tbl(['', ...SOLCOLS.map(c => fmtF(ion[c]))], Object.entries(SOLT).map(([k, v]) => [cat(k), ...[...v].map(x => x === '*' ? 'U' : x)]), 'ot-sol') + '</div>';
  }],
  ['Ksp', () => '<p class="ot-tabnote">Løselighetsprodukt ved 25 °C.</p>' +
    tbl(['Salt', 'Formel', 'K<sub>sp</sub>'], KSP.map(S => [S.n, fmtF(kspF(S)), sci(S.K, 3)]), 'ot-3')],
  ['Konstanter', () => tbl(['Størrelse', 'Verdi'], [
    ['Avogadros tall N<sub>A</sub>', '6,022 · 10<sup>23</sup> mol<sup>−1</sup>'], ['Molvolum gass V<sub>m</sub> (25 °C, 1 atm)', '24,5 L/mol'],
    ['Gasskonstanten R', '8,31 J/(mol·K)'], ['Faradays konstant F', '96 485 C/mol'], ['Vannets ioneprodukt K<sub>w</sub> (25 °C)', '1,0 · 10<sup>−14</sup>'],
    ['Spesifikk varmekapasitet, vann', '4,18 J/(g·K)'], ['Massetetthet, vann', '1,00 g/mL']])]
];
let tabIdx = 0;
function openTables() {
  let p = document.getElementById('ot-tab');
  if (!p) {
    p = document.createElement('aside'); p.id = 'ot-tab'; p.className = 'ot-tab'; p.setAttribute('aria-label', 'Tabeller');
    p.innerHTML = `<div class="ot-tabtop"><h3>Tabeller</h3><button type="button" class="ot-tabx" aria-label="Lukk tabellene">×</button></div>
      <div class="ot-tabs" role="tablist">${TABS.map(([n], i) => `<button type="button" role="tab" data-i="${i}">${n}</button>`).join('')}</div><div class="ot-tabbody"></div>`;
    document.getElementById('ot-app').appendChild(p);
    p.querySelector('.ot-tabx').onclick = closeTables;
    p.querySelectorAll('.ot-tabs button').forEach(b => b.onclick = () => showTab(+b.dataset.i));
  }
  p.hidden = false; showTab(tabIdx);
  document.getElementById('ot-tabbtn').setAttribute('aria-expanded', 'true');
}
function showTab(i) {
  tabIdx = i; const p = document.getElementById('ot-tab');
  p.querySelectorAll('.ot-tabs button').forEach((b, j) => { b.classList.toggle('active', j === i); b.setAttribute('aria-selected', j === i); });
  p.querySelector('.ot-tabbody').innerHTML = TABS[i][1](); p.querySelector('.ot-tabbody').scrollTop = 0;
}
function closeTables() {
  const p = document.getElementById('ot-tab'); if (p) p.hidden = true;
  const b = document.getElementById('ot-tabbtn'); if (b) b.setAttribute('aria-expanded', 'false');
}
function initTables() {
  const b = document.createElement('button');
  b.id = 'ot-tabbtn'; b.type = 'button'; b.className = 'ot-tabbtn'; b.setAttribute('aria-expanded', 'false');
  b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/></svg> Tabeller';
  b.onclick = () => { const p = document.getElementById('ot-tab'); p && !p.hidden ? closeTables() : openTables(); };
  document.body.appendChild(b);
}
