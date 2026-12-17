
/* =========================================================
   Mengdetrening i kjemi – én fil, ingen eksterne avhengigheter
   ========================================================= */

/* ---------- Hjelpefunksjoner ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pick = a => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => a + Math.random() * (b - a);
const roundSig = (x, k) => Number(Number(x).toPrecision(k));
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

const SUB = {'₀':'0','₁':'1','₂':'2','₃':'3','₄':'4','₅':'5','₆':'6','₇':'7','₈':'8','₉':'9'};
const SUP = {'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁺':'+','⁻':'-'};

/* Formel som tekst -> HTML med senket/hevet skrift.
   Tall etter bokstav eller ")" senkes, "^2-" heves. */
function fmtF(s) {
  let out = '', i = 0, prev = '';
  while (i < s.length) {
    const ch = s[i];
    if (ch === '^') {
      let j = i + 1, t = '';
      while (j < s.length && /[0-9+\-−]/.test(s[j])) { t += s[j]; j++; }
      out += '<sup>' + esc(t.replace(/-/g, '−')) + '</sup>';
      i = j; prev = '^'; continue;
    }
    if (/[0-9]/.test(ch)) {
      let j = i, t = '';
      while (j < s.length && /[0-9]/.test(s[j])) { t += s[j]; j++; }
      out += /[A-Za-z)\]]/.test(prev) ? '<sub>' + t + '</sub>' : t;
      i = j; prev = '9'; continue;
    }
    out += esc(ch); prev = ch; i++;
  }
  return out;
}

/* Normaliser elevens formel-input: fjern mellomrom, gjør unicode senket/hevet om til vanlig */
function normFormulaInput(s) {
  return s.replace(/\s+/g, '')
    .replace(/[*.•∙⋅]/g, '·')
    .replace(/[₀-₉]/g, c => SUB[c])
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, m => '^' + [...m].map(c => SUP[c]).join(''));
}
/* Kanonisk form: parentes rundt én enkelt gruppe fjernes, f.eks. Na(NO3) -> NaNO3 */
function canonFormula(s) {
  return normFormulaInput(s).replace(/\(([A-Za-z0-9]+)\)(?![0-9])/g, '$1');
}

/* Tell atomer i en formel. Returnerer {Fe:2,S:3,O:12} eller null */
function parseFormula(s) {
  let i = 0;
  function num() { const m = /^\d+/.exec(s.slice(i)); if (!m) return 1; i += m[0].length; return +m[0]; }
  function group() {
    const m = {};
    while (i < s.length && s[i] !== ')') {
      if (s[i] === '(') {
        i++; const g = group();
        if (s[i] !== ')') throw 0;
        i++; const k = num();
        for (const e in g) m[e] = (m[e] || 0) + g[e] * k;
      } else {
        const mm = /^[A-Z][a-z]?/.exec(s.slice(i));
        if (!mm) throw 0;
        i += mm[0].length; const k = num();
        m[mm[0]] = (m[mm[0]] || 0) + k;
      }
    }
    return m;
  }
  try { const r = group(); return i === s.length ? r : null; } catch (e) { return null; }
}
const sameCounts = (a, b) => {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => a[k] === b[k]);
};

/* ---------- Tall ---------- */
/* Formater tall med k gjeldende siffer, norsk desimalkomma, tierpotens ved behov */
function fmtNum(x, k) {
  if (x === 0) return '0';
  const r = roundSig(x, k);
  const e = Math.floor(Math.log10(Math.abs(r)));
  if (e >= -3 && e < 5 && e + 1 <= k) {
    return r.toFixed(Math.max(0, k - 1 - e)).replace('.', ',').replace('-', '−');
  }
  const m = r / Math.pow(10, e);
  return m.toFixed(k - 1).replace('.', ',').replace('-', '−') + ' · 10<sup>' + (e < 0 ? '−' + (-e) : e) + '</sup>';
}
const fmt2 = x => x.toFixed(2).replace('.', ',');

/* Lag en "målt" verdi med k gjeldende siffer som kan vises entydig */
function genGiven(min, max, k) {
  for (let t = 0; t < 100; t++) {
    const v = roundSig(rnd(min, max), k);
    const digits = Math.floor(Math.log10(Math.abs(v))) + 1;
    if (digits <= k && v >= min && v <= max) return v;
  }
  return roundSig(min, k);
}

function countSig(mant) {
  const hasDot = mant.includes('.');
  let d = mant.replace('.', '').replace(/^0+/, '');
  if (d === '') return { min: 1, max: 1 };
  if (hasDot) return { min: d.length, max: d.length };
  const tz = (d.match(/0+$/) || [''])[0].length;
  return { min: d.length - tz, max: d.length };
}

/* Les elevens tall: 0,125 · 1.25e-3 · 6,02*10^23 · 6,02·10²³ */
function parseNumber(str) {
  const n = str.trim().replace(/\s+/g, '').replace(/−/g, '-').replace(/,/g, '.')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, c => SUP[c]);
  const m = /^([+-]?)(\d+\.?\d*|\.\d+)(?:[eE]([+-]?\d+)|[*x×·]10\^?([+-]?\d+))?$/.exec(n);
  if (!m) return null;
  const exp = m[3] ?? m[4] ?? '0';
  const value = Number(m[1] + m[2] + 'e' + exp);
  if (!isFinite(value)) return null;
  return { value, sig: countSig(m[2]) };
}

let STRICT = false;

function checkNumber(inp, e, sig, sigCheck, tol, unit, absTol = 0) {
  const p = parseNumber(inp);
  if (!p) return { ok: false, noCount: true, msg: 'Klarte ikke å lese tallet. Skriv f.eks. 0,125 eller 6,02e23 – uten enhet.' };
  const s = p.value;
  const rel = Math.abs(s - e) / Math.abs(e);
  if (!sigCheck) return rel <= tol || Math.abs(s - e) <= absTol ? { ok: true } : wrongMsg(s, e, rel);

  const lo = Math.min(e * 0.995, e * 1.005), hi = Math.max(e * 0.995, e * 1.005);
  const eps = Math.abs(e) * 1e-9;
  const vOk = k => { const a = roundSig(lo, k), b = roundSig(hi, k); return s >= Math.min(a, b) - eps && s <= Math.max(a, b) + eps; };
  const ks = []; for (let k = p.sig.min; k <= p.sig.max; k++) ks.push(k);
  const sigMatch = sig >= p.sig.min && sig <= p.sig.max;
  const valueRight = rel <= 0.01 || ks.some(k => k >= 2 && vOk(k));

  if (STRICT) {
    if (sigMatch && vOk(sig)) return { ok: true };
    if (valueRight && !sigMatch) return { ok: false, msg: `Verdien er riktig, men svaret skal ha ${sig} gjeldende siffer.` };
    return wrongMsg(s, e, rel);
  }
  if (valueRight) {
    return { ok: true, note: sigMatch ? '' : `Med riktig antall gjeldende siffer (${sig}) skrives svaret ${fmtNum(e, sig)} ${unit}.` };
  }
  return wrongMsg(s, e, rel);
}
function wrongMsg(s, e, rel) {
  const r = Math.abs(s / e);
  if (Math.abs(r / 1000 - 1) < 0.02 || Math.abs(r * 1000 - 1) < 0.02)
    return { ok: false, msg: 'Svaret er en faktor 1000 feil – sjekk enhetene (mL og L, g og mg).' };
  if (Math.abs(r - 1) < 0.01 && s * e < 0)
    return { ok: false, msg: 'Sjekk fortegnet.' };
  return { ok: false, msg: rel < 0.1 ? 'Nesten! Sjekk utregningen og avrundingen.' : 'Feil – prøv igjen.' };
}

/* Fabrikk for regneoppgaver */
function numTask({ prompt, expected, sig, unit, hint, solution, sigCheck = true, tol = 0.01, answer, absTol = 0 }) {
  return {
    kind: 'number', prompt, unit, hint, solution,
    answerHTML: answer || (fmtNum(expected, sig) + ' ' + unit),
    sigInfo: sigCheck ? sig : null,
    check: inp => checkNumber(inp, expected, sig, sigCheck, tol, unit, absTol)
  };
}

/* ---------- Atommasser og stoffer ---------- */
const AM = {H:1.008,Li:6.941,C:12.01,N:14.01,O:16.00,F:19.00,Na:22.99,Mg:24.31,Al:26.98,P:30.97,S:32.07,
  Cl:35.45,K:39.10,Ca:40.08,Cr:52.00,Mn:54.94,Fe:55.85,Co:58.93,Ni:58.69,Cu:63.55,Zn:65.38,Br:79.90,
  Ag:107.87,Sn:118.71,I:126.90,Ba:137.33,Hg:200.59,Pb:207.20};

function molarMass(f) {
  const m = parseFormula(f); let M = 0;
  for (const e in m) M += m[e] * AM[e];
  return Math.round(M * 100) / 100;
}
function mLine(f) {
  const m = parseFormula(f);
  const parts = Object.entries(m).map(([el, n]) => (n > 1 ? n + ' · ' : '') + fmt2(AM[el]));
  return `M(${fmtF(f)}) = ${parts.join(' + ')} = ${fmt2(molarMass(f))} g/mol`;
}

/* t: mol = molekyl, ion = ionisk, el = grunnstoff (atomer). sol = løselig (brukes i konsentrasjon) */
const SUBST = [
  {f:'H2O', n:'vann', t:'mol'}, {f:'CO2', n:'karbondioksid', t:'mol'}, {f:'NaCl', n:'natriumklorid', t:'ion', sol:1},
  {f:'C6H12O6', n:'glukose', t:'mol', sol:1}, {f:'CaCO3', n:'kalsiumkarbonat', t:'ion'}, {f:'NaOH', n:'natriumhydroksid', t:'ion', sol:1},
  {f:'H2SO4', n:'svovelsyre', t:'mol', sol:1}, {f:'NH3', n:'ammoniakk', t:'mol', sol:1}, {f:'CuSO4', n:'kobber(II)sulfat', t:'ion', sol:1},
  {f:'KMnO4', n:'kaliumpermanganat', t:'ion', sol:1}, {f:'Fe2O3', n:'jern(III)oksid', t:'ion'}, {f:'C2H5OH', n:'etanol', t:'mol', sol:1},
  {f:'O2', n:'oksygen', t:'mol'}, {f:'Mg', n:'magnesium', t:'el'}, {f:'Al2(SO4)3', n:'aluminiumsulfat', t:'ion', sol:1},
  {f:'Ca(OH)2', n:'kalsiumhydroksid', t:'ion'}, {f:'KNO3', n:'kaliumnitrat', t:'ion', sol:1}, {f:'C12H22O11', n:'sukrose', t:'mol', sol:1},
  {f:'Na2CO3', n:'natriumkarbonat', t:'ion', sol:1}, {f:'HCl', n:'hydrogenklorid', t:'mol', sol:1}, {f:'CH4', n:'metan', t:'mol'},
  {f:'Fe', n:'jern', t:'el'}, {f:'NH4NO3', n:'ammoniumnitrat', t:'ion', sol:1}, {f:'MgCl2', n:'magnesiumklorid', t:'ion', sol:1}
];
const word = s => s.t === 'mol' ? 'molekyler' : s.t === 'el' ? 'atomer' : 'formelenheter';
const sname = s => `${s.n} (${fmtF(s.f)})`;
const U = { mol:'mol', g:'g', gmol:'g/mol', c:'mol/L', L:'L', mL:'mL' };
const NA_HTML = '6,022 · 10<sup>23</sup> mol<sup>−1</sup>';
const NA = 6.022e23;
const kPick = () => pick([2, 3, 3, 3, 4]);

/* =========================================================
   OMRÅDE: Salter
   ========================================================= */
const CATIONS = [
  {f:'Li', n:'litium', q:1, lvl:1}, {f:'Na', n:'natrium', q:1, lvl:1}, {f:'K', n:'kalium', q:1, lvl:1},
  {f:'Mg', n:'magnesium', q:2, lvl:1}, {f:'Ca', n:'kalsium', q:2, lvl:1}, {f:'Ba', n:'barium', q:2, lvl:1},
  {f:'Al', n:'aluminium', q:3, lvl:1},
  {f:'Zn', n:'sink', q:2, lvl:2, optRoman:1}, {f:'Ag', n:'sølv', q:1, lvl:2, optRoman:1},
  {f:'NH4', n:'ammonium', q:1, lvl:2, poly:1},
  {f:'Fe', n:'jern', q:2, lvl:3, v:1}, {f:'Fe', n:'jern', q:3, lvl:3, v:1},
  {f:'Cu', n:'kobber', q:1, lvl:3, v:1}, {f:'Cu', n:'kobber', q:2, lvl:3, v:1},
  {f:'Pb', n:'bly', q:2, lvl:3, v:1}, {f:'Pb', n:'bly', q:4, lvl:3, v:1},
  {f:'Sn', n:'tinn', q:2, lvl:3, v:1}, {f:'Sn', n:'tinn', q:4, lvl:3, v:1},
  {f:'Mn', n:'mangan', q:2, lvl:3, v:1}, {f:'Cr', n:'krom', q:3, lvl:3, v:1},
  {f:'Co', n:'kobolt', q:2, lvl:3, v:1}, {f:'Ni', n:'nikkel', q:2, lvl:3, v:1},
  {f:'Hg', n:'kvikksølv', q:2, lvl:3, v:1}
];
const ANIONS = [
  {f:'F', n:'fluorid', q:1, lvl:1}, {f:'Cl', n:'klorid', q:1, lvl:1}, {f:'Br', n:'bromid', q:1, lvl:1},
  {f:'I', n:'jodid', alt:['iodid'], q:1, lvl:1}, {f:'O', n:'oksid', q:2, lvl:1}, {f:'S', n:'sulfid', q:2, lvl:1},
  {f:'N', n:'nitrid', q:3, lvl:1}, {f:'P', n:'fosfid', q:3, lvl:1},
  {f:'OH', n:'hydroksid', q:1, lvl:2, poly:1}, {f:'NO3', n:'nitrat', q:1, lvl:2, poly:1},
  {f:'SO4', n:'sulfat', q:2, lvl:2, poly:1}, {f:'CO3', n:'karbonat', q:2, lvl:2, poly:1},
  {f:'PO4', n:'fosfat', q:3, lvl:2, poly:1}, {f:'HCO3', n:'hydrogenkarbonat', q:1, lvl:2, poly:1},
  {f:'HPO4', n:'hydrogenfosfat', q:2, lvl:3, poly:1}, {f:'H2PO4', n:'dihydrogenfosfat', q:1, lvl:3, poly:1}
];

/* Hydrater (ekte stoffer). Salt-delen bygges fra ione-listene. */
const HYDRATES = [
  ['Cu',2,'SO4',5], ['Ca',2,'SO4',2], ['Mg',2,'SO4',7], ['Na',1,'CO3',10], ['Co',2,'Cl',6],
  ['Fe',2,'SO4',7], ['Ba',2,'Cl',2], ['Ca',2,'Cl',2], ['Na',1,'SO4',10], ['Mg',2,'Cl',6],
  ['Ni',2,'SO4',6], ['Zn',2,'SO4',7], ['Cu',2,'Cl',2], ['Fe',3,'Cl',6], ['Al',3,'SO4',18],
  ['Al',3,'Cl',6], ['Co',2,'NO3',6], ['Ni',2,'NO3',6], ['Mg',2,'NO3',6], ['Ca',2,'NO3',4],
  ['Zn',2,'NO3',6], ['Fe',3,'NO3',9], ['Cu',2,'NO3',3]
];
const H2O_PREFIX = {1:'mono',2:'di',3:'tri',4:'tetra',5:'penta',6:'heksa',7:'hepta',8:'okta',9:'nona',10:'deka',18:'oktadeka'};

/* Utelukk kombinasjoner som ikke finnes / er urealistiske */
function saltAllowed(c, a) {
  const k = c.f + c.q;
  if (a.f === 'N' || a.f === 'P') return ['Li','Na','K','Mg','Ca','Ba','Al'].includes(c.f);
  if (c.f === 'NH4' && ['O','S','OH'].includes(a.f)) return false;
  if ((c.f === 'Ag' || c.f === 'Hg') && a.f === 'OH') return false;
  if (c.q === 4) return ['O','Cl','F'].includes(a.f);
  if (k === 'Cu1') return ['Cl','Br','I','O','S','CN'].includes(a.f);
  if (a.f === 'I' && (k === 'Fe3' || k === 'Cu2')) return false;
  if (['CO3','HCO3','SO3','NO2','CH3COO'].includes(a.f) && c.q === 3) return false;
  if (a.f === 'HCO3' && !['Li','Na','K','NH4','Mg','Ca'].includes(c.f)) return false;
  return true;
}

const ionStr = (ion, sign) => ion.f + '^' + (ion.q > 1 ? ion.q : '') + sign;
const normName = s => s.toLowerCase().replace(/[\s\-–]/g, '');
let recentSalts = [];

function genSalt(level, opts) {
  if (level === 3 && Math.random() < 0.4) return genHydrate(opts);
  let c, a, t = 0;
  do {
    if (level === 1) c = pick(CATIONS.filter(x => x.lvl === 1));
    else if (level === 2) c = pick(CATIONS.filter(x => x.lvl <= 2));
    else c = Math.random() < 0.6 ? pick(CATIONS.filter(x => x.v)) : pick(CATIONS.filter(x => x.lvl <= 2));
    if (level === 1) a = pick(ANIONS.filter(x => x.lvl === 1));
    else a = Math.random() < 0.6 ? pick(ANIONS.filter(x => x.poly && x.lvl <= level)) : pick(ANIONS.filter(x => !x.poly));
    t++;
  } while ((!saltAllowed(c, a) || recentSalts.includes(c.f + c.q + a.f)) && t < 300);
  recentSalts = [c.f + c.q + a.f, ...recentSalts].slice(0, 6);
  LASTCAT = c.v || c.optRoman ? 'Innskuddsmetaller' : a.poly || c.poly ? 'Sammensatte ioner' : 'Metaller med fast ladning';

  const g = gcd(c.q, a.q), nc = a.q / g, na = c.q / g;
  const part = (ion, n) => n > 1 ? (ion.poly ? `(${ion.f})${n}` : ion.f + n) : ion.f;
  const formula = part(c, nc) + part(a, na);
  const accF = [formula];
  if (a.f === 'CH3COO') accF.push(part(a, na) + part(c, nc));
  const accFc = accF.map(canonFormula);

  const cNames = c.v ? [c.n + '(' + ROMAN[c.q] + ')'] : c.optRoman ? [c.n, c.n + '(' + ROMAN[c.q] + ')'] : [c.n];
  const aNames = [a.n, ...(a.alt || [])];
  const names = [];
  cNames.forEach(x => aNames.forEach(y => names.push(x + y)));
  const name = names[0];
  const accN = names.map(normName);

  const cIon = fmtF(ionStr(c, '+')), aIon = fmtF(ionStr(a, '-'));
  const solution =
    `<p>Ionene er ${cIon} og ${aIon}.</p>` +
    `<p>${nc} × ${cIon} gir +${nc * c.q}, og ${na} × ${aIon} gir −${na * a.q}. Summen blir null.</p>` +
    `<p>Formel: <b>${fmtF(formula)}</b> &nbsp;·&nbsp; Navn: <b>${esc(name)}</b></p>` +
    (c.v ? `<p>${esc(c.n[0].toUpperCase() + c.n.slice(1))} kan ha flere ladninger, så ladningen angis med romertall: ${ROMAN[c.q]}.</p>` : '');

  const dir = opts.dir === 'mix' ? pick(['nf', 'fn']) : opts.dir;

  if (dir === 'nf') {
    const target = parseFormula(formula);
    return {
      kind: 'formula',
      prompt: `Skriv den kjemiske formelen for <b>${esc(name)}</b>.`,
      answerHTML: fmtF(formula),
      hint: `Ionene er ${cIon} og ${aIon}. Kombiner dem slik at summen av ladningene blir null.` +
        (a.poly || c.poly ? ' Sett parentes rundt et sammensatt ion når det er flere enn ett av det.' : ''),
      solution,
      check(inp) {
        const cf = canonFormula(inp);
        if (!cf) return { ok: false, noCount: true, msg: 'Skriv inn en formel.' };
        if (accFc.includes(cf)) return { ok: true };
        if (accFc.some(x => x.toLowerCase() === cf.toLowerCase())) return { ok: false, msg: 'Sjekk store og små bokstaver.' };
        if (cf.includes('^')) return { ok: false, msg: 'Formelen for et salt skrives uten ladninger.' };
        const pm = parseFormula(cf);
        if (pm && sameCounts(pm, target)) return { ok: false, msg: 'Riktige atomer i riktig antall, men formelen er skrevet feil. Skriv kationet først, og sett parentes rundt sammensatte ioner.' };
        return { ok: false, msg: 'Feil – prøv igjen.' };
      }
    };
  }
  return {
    kind: 'name',
    prompt: `Hva heter saltet <b>${fmtF(formula)}</b>?`,
    answerHTML: esc(name),
    hint: `Saltet er bygd opp av ionene ${cIon} og ${aIon}.` +
      (c.v ? ` Metallet kan ha flere ladninger – angi ladningen med romertall i parentes rett etter metallnavnet.` : ''),
    solution,
    check(inp) {
      const n = normName(inp);
      if (!n) return { ok: false, noCount: true, msg: 'Skriv inn et navn.' };
      if (accN.includes(n)) return c.optRoman && n.includes('(')
        ? { ok: true, note: `Ladningen trenger du ikke å skrive – ${c.n} har bare én vanlig ladning (+${c.q}).` } : { ok: true };
      if (/\(\d+\)/.test(n)) return { ok: false, msg: 'Bruk romertall i parentesen: I, II, III, IV.' };
      if (c.v && aNames.some(y => normName(c.n + y) === n)) return { ok: false, msg: `Husk å angi ladningen til metallet med romertall, f.eks. ${c.n}(…).` };
      if (c.v && n.startsWith(c.n + '(') && aNames.some(y => n.endsWith(normName(y)))) return { ok: false, msg: 'Sjekk ladningen til metallionet.' };
      if (cNames.some(x => n.startsWith(normName(x)))) return { ok: false, msg: 'Første del er riktig – sjekk navnet på anionet.' };
      if (aNames.some(y => n.endsWith(normName(y)))) return { ok: false, msg: 'Siste del er riktig – sjekk navnet på kationet.' };
      return { ok: false, msg: 'Feil – prøv igjen.' };
    }
  };
}

/* Atomtelling som også håndterer krystallvann: CuSO4·5H2O */
function parseHydrate(s) {
  const parts = s.split('·'), tot = {};
  for (let i = 0; i < parts.length; i++) {
    let p = parts[i], k = 1;
    if (i > 0) { const m = /^\d+/.exec(p); if (m) { k = +m[0]; p = p.slice(m[0].length); } }
    const pm = parseFormula(p); if (!pm) return null;
    for (const e in pm) tot[e] = (tot[e] || 0) + pm[e] * k;
  }
  return tot;
}

function genHydrate(opts) {
  let h, t = 0;
  do { h = pick(HYDRATES); t++; } while (recentSalts.includes('H' + h.join('')) && t < 50);
  recentSalts = ['H' + h.join(''), ...recentSalts].slice(0, 6);
  LASTCAT = 'Hydrater';
  const [cf, cq, af, w] = h;
  const c = CATIONS.find(x => x.f === cf && x.q === cq), a = ANIONS.find(x => x.f === af);
  const g = gcd(c.q, a.q), nc = a.q / g, na = c.q / g;
  const part = (ion, n) => n > 1 ? (ion.poly ? `(${ion.f})${n}` : ion.f + n) : ion.f;
  const salt = part(c, nc) + part(a, na);
  const saltAlts = [salt]; if (a.f === 'CH3COO') saltAlts.push(part(a, na) + part(c, nc));
  const water = (w > 1 ? w : '') + 'H2O';
  const formula = salt + '·' + water;
  const accF = saltAlts.map(x => canonFormula(x + '·' + water));
  const saltC = saltAlts.map(canonFormula);

  const cNames = c.v ? [c.n + '(' + ROMAN[c.q] + ')'] : c.optRoman ? [c.n, c.n + '(' + ROMAN[c.q] + ')'] : [c.n];
  const aNames = [a.n, ...(a.alt || [])];
  const saltNames = []; cNames.forEach(x => aNames.forEach(y => saltNames.push(x + y)));
  const hyd = H2O_PREFIX[w] + 'hydrat';
  const name = saltNames[0] + hyd;
  const accN = saltNames.map(x => normName(x + hyd));
  const saltN = saltNames.map(normName);

  const cIon = fmtF(ionStr(c, '+')), aIon = fmtF(ionStr(a, '-'));
  const solution =
    `<p>Saltdelen: ionene ${cIon} og ${aIon} gir ${fmtF(salt)}.</p>` +
    `<p>Krystallvann: «${H2O_PREFIX[w]}» betyr ${w}, altså ${w} H<sub>2</sub>O per formelenhet.</p>` +
    `<p>Formel: <b>${fmtF(formula)}</b> &nbsp;·&nbsp; Navn: <b>${esc(name)}</b></p>`;
  const dir = opts.dir === 'mix' ? pick(['nf', 'fn']) : opts.dir;

  if (dir === 'nf') {
    const target = parseHydrate(formula);
    return {
      kind: 'formula',
      prompt: `Skriv den kjemiske formelen for <b>${esc(name)}</b>.`,
      answerHTML: fmtF(formula),
      hint: `Saltdelen er bygd opp av ${cIon} og ${aIon}. Prefikset «${H2O_PREFIX[w]}» forteller hvor mange vannmolekyler det er per formelenhet. Skriv krystallvannet etter en prikk – du kan bruke * eller punktum, f.eks. CuSO4*5H2O.`,
      solution,
      check(inp) {
        const cf = canonFormula(inp);
        if (!cf) return { ok: false, noCount: true, msg: 'Skriv inn en formel.' };
        if (accF.includes(cf)) return { ok: true };
        if (accF.some(x => x.toLowerCase() === cf.toLowerCase())) return { ok: false, msg: 'Sjekk store og små bokstaver.' };
        const [sp, wp] = cf.split('·');
        if (wp === undefined) return saltC.includes(sp)
          ? { ok: false, msg: 'Saltdelen er riktig – husk krystallvannet. Skriv det etter en prikk (* eller .).' }
          : { ok: false, msg: 'Husk krystallvannet. Skriv det etter en prikk (* eller .).' };
        if (saltC.includes(sp)) return { ok: false, msg: 'Saltdelen er riktig – sjekk antall vannmolekyler.' };
        if ('·' + wp === '·' + water) {
          const pm = parseFormula(sp);
          if (pm && sameCounts(pm, parseFormula(salt))) return { ok: false, msg: 'Krystallvannet er riktig. Saltdelen har riktige atomer, men er skrevet feil – husk parentes rundt sammensatte ioner.' };
          return { ok: false, msg: 'Krystallvannet er riktig – sjekk saltdelen.' };
        }
        const pm = parseHydrate(cf);
        if (pm && sameCounts(pm, target)) return { ok: false, msg: 'Riktige atomer, men formelen er skrevet feil.' };
        return { ok: false, msg: 'Feil – prøv igjen.' };
      }
    };
  }
  return {
    kind: 'name',
    prompt: `Hva heter <b>${fmtF(formula)}</b>?`,
    answerHTML: esc(name),
    hint: `Saltdelen er bygd opp av ${cIon} og ${aIon}.` + (c.v ? ' Metallet kan ha flere ladninger – bruk romertall.' : '') +
      ` Antall vannmolekyler angis med et gresk tallprefiks foran «hydrat» (mono, di, tri, tetra, penta, heksa, hepta, okta, nona, deka).`,
    solution,
    check(inp) {
      const n = normName(inp);
      if (!n) return { ok: false, noCount: true, msg: 'Skriv inn et navn.' };
      if (accN.includes(n)) return c.optRoman && n.includes('(')
        ? { ok: true, note: `Ladningen trenger du ikke å skrive – ${c.n} har bare én vanlig ladning (+${c.q}).` } : { ok: true };
      if (/\(\d+\)/.test(n)) return { ok: false, msg: 'Bruk romertall i parentesen: I, II, III, IV.' };
      if (saltN.includes(n)) return { ok: false, msg: 'Saltdelen er riktig – husk krystallvannet (…hydrat).' };
      const sOk = saltN.some(x => n.startsWith(x)), hOk = n.endsWith(hyd);
      if (sOk && n.endsWith('hydrat')) return { ok: false, msg: 'Saltdelen er riktig – sjekk tallprefikset for antall vannmolekyler.' };
      if (hOk && c.v && aNames.some(y => n === normName(c.n + y + hyd))) return { ok: false, msg: `Husk å angi ladningen til metallet med romertall, f.eks. ${c.n}(…).` };
      if (hOk) return { ok: false, msg: 'Krystallvannet er riktig – sjekk navnet på saltet.' };
      return { ok: false, msg: 'Feil – prøv igjen.' };
    }
  };
}

/* =========================================================
   OMRÅDE: Molekylære stoffer
   ========================================================= */
const PREF = {1:'mono',2:'di',3:'tri',4:'tetra',5:'penta',6:'heksa',7:'hepta',8:'okta',9:'nona',10:'deka'};
const EL1 = {C:['karbon'],N:['nitrogen'],S:['svovel'],P:['fosfor'],Cl:['klor'],B:['bor'],O:['oksygen'],Xe:['xenon'],I:['jod','iod'],Br:['brom'],Si:['silisium']};
const EL2 = {O:['oksid'],S:['sulfid'],Cl:['klorid'],F:['fluorid'],Br:['bromid'],I:['jodid','iodid'],N:['nitrid']};

/* [formel, grunnstoff 1, antall, grunnstoff 2, antall, nivå] */
const SYS = [
  ['CO','C',1,'O',1,1], ['CO2','C',1,'O',2,1], ['SO2','S',1,'O',2,1], ['SO3','S',1,'O',3,1],
  ['NO','N',1,'O',1,1], ['NO2','N',1,'O',2,1], ['CCl4','C',1,'Cl',4,1], ['PCl3','P',1,'Cl',3,1],
  ['PCl5','P',1,'Cl',5,1], ['SF6','S',1,'F',6,1], ['CS2','C',1,'S',2,1], ['SiCl4','Si',1,'Cl',4,1],
  ['BF3','B',1,'F',3,1], ['NF3','N',1,'F',3,1], ['ClO2','Cl',1,'O',2,1], ['OF2','O',1,'F',2,1],
  ['SCl2','S',1,'Cl',2,1], ['PBr3','P',1,'Br',3,1], ['XeF4','Xe',1,'F',4,1], ['BrF3','Br',1,'F',3,1],
  ['N2O','N',2,'O',1,2], ['N2O3','N',2,'O',3,2], ['N2O4','N',2,'O',4,2], ['N2O5','N',2,'O',5,2],
  ['P4O10','P',4,'O',10,2], ['P4O6','P',4,'O',6,2], ['Cl2O7','Cl',2,'O',7,2], ['Cl2O','Cl',2,'O',1,2],
  ['S2Cl2','S',2,'Cl',2,2], ['P2O5','P',2,'O',5,2], ['B2O3','B',2,'O',3,2], ['N2F4','N',2,'F',4,2],
  ['I2O5','I',2,'O',5,2], ['P4S3','P',4,'S',3,2], ['Br2O','Br',2,'O',1,2]
];
/* Nivå 3: trivialnavn, syrer og grunnstoffer. names[0] vises i fasit. */
const TRIV = [
  {f:'H2O', names:['vann','dihydrogenmonoksid','dihydrogenmonooksid'], hint:'Dette er et svært vanlig stoff med trivialnavn.'},
  {f:'NH3', names:['ammoniakk'], hint:'Dette er en vanlig base med trivialnavn. Den består av nitrogen og hydrogen.'},
  {f:'H2O2', names:['hydrogenperoksid'], hint:'Peroksid inneholder to oksygenatomer bundet til hverandre.'},
  {f:'O3', names:['ozon'], hint:'Dette er en form av grunnstoffet oksygen med tre atomer i hvert molekyl.'},
  {f:'HCl', names:['hydrogenklorid','saltsyre'], ask:['hydrogenklorid','saltsyre'], hint:'Hydrogen bundet til et halogen. I vannløsning kalles den saltsyre.'},
  {f:'HF', names:['hydrogenfluorid','flussyre'], ask:['hydrogenfluorid','flussyre'], hint:'Hydrogen bundet til et halogen.'},
  {f:'HBr', names:['hydrogenbromid'], hint:'Hydrogen bundet til et halogen.'},
  {f:'H2S', names:['hydrogensulfid','dihydrogensulfid'], hint:'Hydrogen bundet til svovel. Svovel har ladning 2− som sulfid.'},
  {f:'H2SO4', names:['svovelsyre'], hint:'Syren er bygd opp av hydrogen og sulfationet, SO<sub>4</sub><sup>2−</sup>.'},
  {f:'HNO3', names:['salpetersyre'], hint:'Syren er bygd opp av hydrogen og nitrationet, NO<sub>3</sub><sup>−</sup>.'},
  {f:'H3PO4', names:['fosforsyre'], hint:'Syren er bygd opp av hydrogen og fosfationet, PO<sub>4</sub><sup>3−</sup>.'},
  {f:'H2CO3', names:['karbonsyre'], hint:'Syren er bygd opp av hydrogen og karbonationet, CO<sub>3</sub><sup>2−</sup>.'},
  {f:'H2', names:['hydrogengass','hydrogen','dihydrogen'], el:'H', hint:'Grunnstoffet finnes som toatomige molekyler.'},
  {f:'O2', names:['oksygengass','oksygen','dioksygen'], el:'O', hint:'Grunnstoffet finnes som toatomige molekyler.'},
  {f:'N2', names:['nitrogengass','nitrogen','dinitrogen'], el:'N', hint:'Grunnstoffet finnes som toatomige molekyler.'},
  {f:'Cl2', names:['klorgass','klor','diklor'], el:'Cl', hint:'Grunnstoffet finnes som toatomige molekyler.'},
  {f:'F2', names:['fluorgass','fluor','difluor'], el:'F', hint:'Grunnstoffet finnes som toatomige molekyler.'},
  {f:'Br2', names:['brom','dibrom'], el:'Br', hint:'Grunnstoffet finnes som toatomige molekyler.'},
  {f:'I2', names:['jod','iod','dijod'], el:'I', hint:'Grunnstoffet finnes som toatomige molekyler.'}
];

/* Alle godkjente skrivemåter for andre ledd: prefiks + stamme, med/uten vokalbortfall foran oksid */
function secondParts(n, stems) {
  const out = [];
  stems.forEach(st => {
    const p = PREF[n];
    out.push(p + st);
    if (st[0] === 'o' && /[ao]$/.test(p)) out.push(p.slice(0, -1) + st);
  });
  return out;
}
function sysNames(e1, n1, e2, n2) {
  const firsts = EL1[e1].map(x => (n1 > 1 ? PREF[n1] : '') + x);
  const res = [];
  firsts.forEach(a => secondParts(n2, EL2[e2]).forEach(b => res.push(a + b)));
  return res;
}
function sysDisplay(e1, n1, e2, n2) {
  let second = PREF[n2] + EL2[e2][0];
  if (n2 === 1 && e2 === 'O') second = 'monoksid';
  return (n1 > 1 ? PREF[n1] : '') + EL1[e1][0] + second;
}
let recentMol = [];

function genMolekyl(level, opts) {
  const dir = opts.dir === 'mix' ? pick(['nf', 'fn']) : opts.dir;
  let it, t = 0;
  const pool = level === 3 ? TRIV : SYS.filter(x => x[5] === level);
  do { it = pick(pool); t++; } while (recentMol.includes(it.f || it[0]) && t < 50);
  const f = it.f || it[0];
  recentMol = [f, ...recentMol].slice(0, 6);
  LASTCAT = level < 3 ? 'Tallprefikser' : it.el ? 'Grunnstoffer' : it.names.some(x => /syre$/.test(x)) ? 'Syrer' : 'Trivialnavn';

  let name, accN, hint, solution, diagName, diagFormula;
  if (level === 3) {
    name = it.names[0];
    accN = it.names.map(normName);
    hint = it.hint;
    solution = `<p>${fmtF(f)} heter <b>${esc(name)}</b>.` + (it.names.length > 1 && !it.el ? ` Godkjent også: ${it.names.slice(1).map(esc).join(', ')}.` : '') + '</p>' +
      (it.el ? `<p>Grunnstoffet består av toatomige molekyler, derfor ${fmtF(f)}.</p>` : '');
    diagName = () => null;
    diagFormula = cf => it.el && cf === it.el ? 'Husk at grunnstoffet består av molekyler med to atomer.' : null;
  } else {
    const [, e1, n1, e2, n2] = it;
    name = sysDisplay(e1, n1, e2, n2);
    accN = sysNames(e1, n1, e2, n2).map(normName);
    const counts = `${n1} ${e1} og ${n2} ${e2}`;
    hint = dir === 'nf'
      ? 'Prefiksene forteller hvor mange atomer det er av hvert grunnstoff: mono = 1, di = 2, tri = 3, tetra = 4, penta = 5, heksa = 6, hepta = 7, okta = 8, nona = 9, deka = 10.'
      : `Molekylet har ${counts}. Bruk tallprefiks for antall atomer. Det første grunnstoffet får vanlig navn (uten «mono»), det andre får endelsen -id (oksid, klorid, fluorid …).`;
    const at = n => n > 1 ? 'atomer' : 'atom';
    solution = `<p>${n1} ${e1}-${at(n1)} → ${(n1 > 1 ? PREF[n1] : '') + EL1[e1][0]}${n1 === 1 ? ' (ingen prefiks)' : ''}<br>` +
      `${n2} ${e2}-${at(n2)} → ${PREF[n2] + EL2[e2][0]}</p><p>Formel: <b>${fmtF(f)}</b> &nbsp;·&nbsp; Navn: <b>${esc(name)}</b></p>` +
      (n1 === 1 ? '<p>«Mono» brukes ikke på det første grunnstoffet.</p>' : '');
    diagName = n => {
      if (n.startsWith('mono')) return '«Mono» brukes ikke på det første grunnstoffet.';
      for (const p1 of [0, ...Object.keys(PREF).map(Number)])
        for (const p2 of [0, ...Object.keys(PREF).map(Number)]) {
          const firsts = EL1[e1].map(x => (p1 ? PREF[p1] : '') + x);
          const seconds = p2 ? secondParts(p2, EL2[e2]) : EL2[e2];
          if (firsts.some(a => seconds.some(b => normName(a + b) === n)))
            return p2 === 0 ? 'Husk tallprefiks på det andre grunnstoffet.' : 'Grunnstoffene er riktige – sjekk tallprefiksene.';
        }
      return null;
    };
    diagFormula = () => null;
  }

  if (dir === 'nf') {
    const target = parseFormula(f), fc = canonFormula(f);
    return {
      kind: 'formula',
      prompt: `Skriv den kjemiske formelen for <b>${esc(level === 3 ? pick(it.ask || [it.names[0]]) : name)}</b>.`,
      answerHTML: fmtF(f), hint, solution,
      check(inp) {
        const cf = canonFormula(inp);
        if (!cf) return { ok: false, noCount: true, msg: 'Skriv inn en formel.' };
        if (cf === fc) return { ok: true };
        if (cf.toLowerCase() === fc.toLowerCase()) return { ok: false, msg: 'Sjekk store og små bokstaver.' };
        const d = diagFormula(cf); if (d) return { ok: false, msg: d };
        const pm = parseFormula(cf);
        if (pm && sameCounts(pm, target)) return { ok: false, msg: 'Riktige atomer, men skriv grunnstoffene i riktig rekkefølge.' };
        return { ok: false, msg: 'Feil – prøv igjen.' };
      }
    };
  }
  return {
    kind: 'name',
    prompt: `Hva heter <b>${fmtF(f)}</b>?`,
    answerHTML: esc(name), hint, solution,
    check(inp) {
      const n = normName(inp);
      if (!n) return { ok: false, noCount: true, msg: 'Skriv inn et navn.' };
      if (accN.includes(n)) return { ok: true };
      const d = diagName(n); if (d) return { ok: false, msg: d };
      return { ok: false, msg: 'Feil – prøv igjen.' };
    }
  };
}

/* =========================================================
   OMRÅDE: Stoffmengde
   ========================================================= */
function genStoffmengde(level) {
  if (level === 1) {
    const type = pick(['M', 'n', 'm']);
    const s = pick(SUBST), M = molarMass(s.f);
    if (type === 'M') {
      const cnt = Object.entries(parseFormula(s.f)).map(([e, n]) => `${e}: ${n}`).join(', ');
      return numTask({
        prompt: `Beregn molar masse for ${sname(s)}.`,
        expected: M, sig: 4, unit: U.gmol, sigCheck: false, tol: 0.005,
        answer: fmt2(M) + ' g/mol',
        hint: `Molar masse er summen av atommassene i formelen. Antall atomer: ${cnt}. Finn atommassene i periodesystemet.`,
        solution: `<p>${mLine(s.f)}</p>`
      });
    }
    return type === 'n' ? nFromM(s, M, true) : mFromN(s, M, true);
  }
  if (level === 2) {
    const s = pick(SUBST), M = molarMass(s.f);
    return Math.random() < 0.5 ? nFromM(s, M, false) : mFromN(s, M, false);
  }
  // Nivå 3
  const type = pick(['N', 'mN', 'atom']);
  if (type === 'N' || type === 'mN') {
    const s = pick(SUBST.filter(x => x.t !== 'ion')), M = molarMass(s.f);
    if (type === 'N') {
      const k = kPick(), m = genGiven(0.5, 150, k), n = m / M, N = n * NA, sig = Math.min(k, 4);
      return numTask({
        prompt: `Hvor mange ${word(s)} er det i ${fmtNum(m, k)} g ${sname(s)}?`,
        expected: N, sig, unit: word(s),
        hint: `Finn først stoffmengden n = m / M. Deretter er antall partikler N = n · N<sub>A</sub>, der N<sub>A</sub> = ${NA_HTML}.`,
        solution: `<p>${mLine(s.f)}</p><p>n = m / M = ${fmtNum(m, k)} g / ${fmt2(M)} g/mol = ${fmtNum(n, 4)} mol</p>` +
          `<p>N = n · N<sub>A</sub> = ${fmtNum(n, 4)} mol · ${NA_HTML} = <b>${fmtNum(N, sig)}</b></p>`
      });
    }
    const k = pick([2, 3, 3, 4]), N = roundSig(rnd(1, 9.9), k) * Math.pow(10, pick([21, 22, 23, 24]));
    const n = N / NA, m = n * M, sig = Math.min(k, 4);
    return numTask({
      prompt: `Hvor mange gram er ${fmtNum(N, k)} ${word(s)} ${sname(s)}?`,
      expected: m, sig, unit: U.g,
      hint: `Finn først stoffmengden n = N / N<sub>A</sub>, der N<sub>A</sub> = ${NA_HTML}. Deretter er m = n · M.`,
      solution: `<p>n = N / N<sub>A</sub> = ${fmtNum(N, k)} / ${NA_HTML} = ${fmtNum(n, 4)} mol</p><p>${mLine(s.f)}</p>` +
        `<p>m = n · M = ${fmtNum(n, 4)} mol · ${fmt2(M)} g/mol = <b>${fmtNum(m, sig)} g</b></p>`
    });
  }
  // Antall mol av et bestemt atom i en forbindelse
  const s = pick(SUBST.filter(x => Object.values(parseFormula(x.f)).some(v => v >= 2)));
  const pf = parseFormula(s.f), M = molarMass(s.f);
  const els = Object.entries(pf).filter(([, v]) => v >= 2);
  const [el, cnt] = pick(els);
  const k = kPick(), m = genGiven(1, 200, k), n = m / M, nA = cnt * n;
  return numTask({
    prompt: `Hvor mange mol ${el}-atomer er det i ${fmtNum(m, k)} g ${sname(s)}?`,
    expected: nA, sig: k, unit: U.mol,
    hint: `Finn først stoffmengden av forbindelsen, n = m / M. Gang så med antall ${el}-atomer i formelen.`,
    solution: `<p>${mLine(s.f)}</p><p>n(${fmtF(s.f)}) = ${fmtNum(m, k)} g / ${fmt2(M)} g/mol = ${fmtNum(n, 4)} mol</p>` +
      `<p>Det er ${cnt} ${el}-atomer i hver ${fmtF(s.f)}: n(${el}) = ${cnt} · ${fmtNum(n, 4)} mol = <b>${fmtNum(nA, k)} mol</b></p>`
  });
}
function nFromM(s, M, giveM) {
  const k = kPick(), m = genGiven(1, 200, k), n = m / M;
  return numTask({
    prompt: `En prøve inneholder ${fmtNum(m, k)} g ${sname(s)}.` + (giveM ? ` Molar masse er ${fmt2(M)} g/mol.` : '') + ` Hvor mange mol er dette?`,
    expected: n, sig: k, unit: U.mol,
    hint: giveM ? 'Bruk n = m / M.' : 'Regn først ut molar masse M ved å summere atommassene. Bruk så n = m / M.',
    solution: (giveM ? '' : `<p>${mLine(s.f)}</p>`) + `<p>n = m / M = ${fmtNum(m, k)} g / ${fmt2(M)} g/mol = <b>${fmtNum(n, k)} mol</b></p>`
  });
}
function mFromN(s, M, giveM) {
  const k = kPick(), n = genGiven(0.02, 4, k), m = n * M;
  return numTask({
    prompt: `Hvor mange gram er ${fmtNum(n, k)} mol ${sname(s)}?` + (giveM ? ` Molar masse er ${fmt2(M)} g/mol.` : ''),
    expected: m, sig: k, unit: U.g,
    hint: giveM ? 'Bruk m = n · M.' : 'Regn først ut molar masse M ved å summere atommassene. Bruk så m = n · M.',
    solution: (giveM ? '' : `<p>${mLine(s.f)}</p>`) + `<p>m = n · M = ${fmtNum(n, k)} mol · ${fmt2(M)} g/mol = <b>${fmtNum(m, k)} g</b></p>`
  });
}

/* =========================================================
   OMRÅDE: Konsentrasjon
   ========================================================= */
function genVmL() {
  if (Math.random() < 0.5) { const v = pick([50, 100, 150, 200, 250, 500]); return { v, k: String(v).length + 1 }; }
  let v; do { v = roundSig(rnd(20, 950), 3); } while (v % 10 === 0);
  return { v, k: 3 };
}
function genKonsentrasjon(level) {
  const s = pick(SUBST.filter(x => x.sol));
  if (level === 1) {
    const kn = kPick(), kV = 3;
    const V = genGiven(0.100, 2.50, kV);
    if (Math.random() < 0.5) {
      const n = genGiven(0.005, 2, kn), c = n / V, sig = Math.min(kn, kV);
      return numTask({
        prompt: `${fmtNum(n, kn)} mol ${sname(s)} løses i vann til et totalvolum på ${fmtNum(V, kV)} L. Hva er konsentrasjonen?`,
        expected: c, sig, unit: U.c,
        hint: 'Bruk c = n / V, med volumet i liter.',
        solution: `<p>c = n / V = ${fmtNum(n, kn)} mol / ${fmtNum(V, kV)} L = <b>${fmtNum(c, sig)} mol/L</b></p>`
      });
    }
    const c = genGiven(0.0200, 2.00, kn), n = c * V, sig = Math.min(kn, kV);
    return numTask({
      prompt: `Du har ${fmtNum(V, kV)} L av en ${fmtNum(c, kn)} mol/L løsning av ${sname(s)}. Hvor mange mol ${esc(s.n)} er løst?`,
      expected: n, sig, unit: U.mol,
      hint: 'Bruk c = n / V, og løs for n: n = c · V.',
      solution: `<p>n = c · V = ${fmtNum(c, kn)} mol/L · ${fmtNum(V, kV)} L = <b>${fmtNum(n, sig)} mol</b></p>`
    });
  }
  if (level === 2) {
    const type = pick(['c', 'n', 'V']);
    const { v: VmL, k: kV } = genVmL(), V = VmL / 1000;
    const kn = kPick();
    const conv = `${fmtNum(VmL, kV)} mL = ${fmtNum(V, kV)} L`;
    if (type === 'c') {
      const n = genGiven(0.001, 0.5, kn), c = n / V, sig = Math.min(kn, kV);
      return numTask({
        prompt: `${fmtNum(n, kn)} mol ${sname(s)} løses i vann, og løsningen fylles opp til ${fmtNum(VmL, kV)} mL. Hva er konsentrasjonen?`,
        expected: c, sig, unit: U.c,
        hint: 'Gjør om mL til L (del på 1000). Bruk så c = n / V.',
        solution: `<p>V = ${conv}</p><p>c = n / V = ${fmtNum(n, kn)} mol / ${fmtNum(V, kV)} L = <b>${fmtNum(c, sig)} mol/L</b></p>`
      });
    }
    if (type === 'n') {
      const c = genGiven(0.0100, 2.00, kn), n = c * V, sig = Math.min(kn, kV);
      return numTask({
        prompt: `Hvor mange mol ${esc(s.n)} er det i ${fmtNum(VmL, kV)} mL av en ${fmtNum(c, kn)} mol/L løsning av ${sname(s)}?`,
        expected: n, sig, unit: U.mol,
        hint: 'Gjør om mL til L (del på 1000). Bruk så n = c · V.',
        solution: `<p>V = ${conv}</p><p>n = c · V = ${fmtNum(c, kn)} mol/L · ${fmtNum(V, kV)} L = <b>${fmtNum(n, sig)} mol</b></p>`
      });
    }
    // Volum
    let n, c, Vans;
    do { n = genGiven(0.002, 0.5, kn); c = genGiven(0.0500, 2.00, 3); Vans = n / c; } while (Vans < 0.005 || Vans > 3);
    const inML = Math.random() < 0.5, sig = Math.min(kn, 3);
    const exp = inML ? Vans * 1000 : Vans;
    return numTask({
      prompt: `Hvilket volum av en ${fmtNum(c, 3)} mol/L løsning av ${sname(s)} inneholder ${fmtNum(n, kn)} mol ${esc(s.n)}? Svar i ${inML ? 'mL' : 'liter'}.`,
      expected: exp, sig, unit: inML ? U.mL : U.L,
      hint: 'Løs c = n / V for V: V = n / c. Da får du volumet i liter.' + (inML ? ' Gang med 1000 for å få mL.' : ''),
      solution: `<p>V = n / c = ${fmtNum(n, kn)} mol / ${fmtNum(c, 3)} mol/L = ${fmtNum(Vans, 4)} L</p>` +
        `<p><b>${fmtNum(exp, sig)} ${inML ? 'mL' : 'L'}</b></p>`
    });
  }
  // Nivå 3: via masse, eller andre konsentrasjonsenheter
  if (Math.random() < 0.5) return genKonsAndre();
  const M = molarMass(s.f), type = pick(['c', 'm', 'V']);
  if (type === 'c') {
    let m, VmL, kV, km, c;
    do { km = kPick(); m = genGiven(0.2, 60, km); ({ v: VmL, k: kV } = genVmL()); c = m / M / (VmL / 1000); } while (c < 0.005 || c > 5);
    const n = m / M, V = VmL / 1000, sig = Math.min(km, kV);
    return numTask({
      prompt: `${fmtNum(m, km)} g ${sname(s)} løses i vann, og løsningen fylles opp til ${fmtNum(VmL, kV)} mL. Hva er konsentrasjonen?`,
      expected: c, sig, unit: U.c,
      hint: 'Regn først ut stoffmengden n = m / M. Gjør om volumet til liter, og bruk c = n / V.',
      solution: `<p>${mLine(s.f)}</p><p>n = m / M = ${fmtNum(m, km)} g / ${fmt2(M)} g/mol = ${fmtNum(n, 4)} mol</p>` +
        `<p>c = n / V = ${fmtNum(n, 4)} mol / ${fmtNum(V, kV)} L = <b>${fmtNum(c, sig)} mol/L</b></p>`
    });
  }
  if (type === 'm') {
    const { v: VmL, k: kV } = genVmL(), kc = kPick(), c = genGiven(0.0200, 1.50, kc);
    const V = VmL / 1000, n = c * V, m = n * M, sig = Math.min(kc, kV);
    return numTask({
      prompt: `Du skal lage ${fmtNum(VmL, kV)} mL av en ${fmtNum(c, kc)} mol/L løsning av ${sname(s)}. Hvor mange gram ${esc(s.n)} må du veie inn?`,
      expected: m, sig, unit: U.g,
      hint: 'Finn stoffmengden du trenger: n = c · V (V i liter). Gjør så om til masse: m = n · M.',
      solution: `<p>n = c · V = ${fmtNum(c, kc)} mol/L · ${fmtNum(V, kV)} L = ${fmtNum(n, 4)} mol</p><p>${mLine(s.f)}</p>` +
        `<p>m = n · M = ${fmtNum(n, 4)} mol · ${fmt2(M)} g/mol = <b>${fmtNum(m, sig)} g</b></p>`
    });
  }
  let m, c, km, kc, VmL;
  do { km = kPick(); kc = kPick(); m = genGiven(0.1, 50, km); c = genGiven(0.0200, 2.00, kc); VmL = m / M / c * 1000; } while (VmL < 2 || VmL > 3000);
  const n = m / M, sig = Math.min(km, kc);
  return numTask({
    prompt: `Hvor mange mL av en ${fmtNum(c, kc)} mol/L løsning av ${sname(s)} inneholder ${fmtNum(m, km)} g ${esc(s.n)}?`,
    expected: VmL, sig, unit: U.mL,
    hint: 'Regn først ut stoffmengden n = m / M. Bruk så V = n / c, og gjør om fra L til mL.',
    solution: `<p>${mLine(s.f)}</p><p>n = m / M = ${fmtNum(m, km)} g / ${fmt2(M)} g/mol = ${fmtNum(n, 4)} mol</p>` +
      `<p>V = n / c = ${fmtNum(n, 4)} mol / ${fmtNum(c, kc)} mol/L = ${fmtNum(n / c, 4)} L = <b>${fmtNum(VmL, sig)} mL</b></p>`
  });
}

/* =========================================================
   OMRÅDE: Fortynning
   ========================================================= */
/* Realistisk labutstyr: pipetter (to desimaler) og målekolber (én desimal) */
const pipette = () => { const v = pick([1, 2, 5, 10, 20, 25, 50]); return { v, k: String(v).length + 2 }; };
const flask = (min = 0) => { const v = pick([50, 100, 250, 500].filter(x => x > min)); return { v, k: String(v).length + 1 }; };
const vol = o => fmtNum(o.v, o.k) + ' mL';

function genFortynning(level) {
  const s = pick(SUBST.filter(x => x.sol && !['KMnO4', 'CuSO4', 'Al2(SO4)3'].includes(x.f))), sn = sname(s);
  if (level === 1) {
    if (Math.random() < 0.5) {
      const p = pipette(), f = flask(p.v), kc = kPick(), c1 = genGiven(0.100, 3.00, kc);
      const c2 = c1 * p.v / f.v, sig = Math.min(kc, p.k, f.k);
      return numTask({
        prompt: `Du pipetterer ${vol(p)} av en ${fmtNum(c1, kc)} mol/L løsning av ${sn} over i en målekolbe og fyller opp med vann til ${vol(f)}. Hva blir konsentrasjonen i den fortynnede løsningen?`,
        expected: c2, sig, unit: U.c,
        hint: 'Stoffmengden er den samme før og etter fortynning: c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub>. Løs for c<sub>2</sub>.',
        solution: `<p>c<sub>2</sub> = c<sub>1</sub>V<sub>1</sub> / V<sub>2</sub> = ${fmtNum(c1, kc)} mol/L · ${vol(p)} / ${vol(f)} = <b>${fmtNum(c2, sig)} mol/L</b></p>`
      });
    }
    const f = flask(), kc = kPick(), c1 = genGiven(0.500, 3.00, kc);
    let c2, V1; do { c2 = genGiven(0.0100, 0.500, 3); V1 = c2 * f.v / c1; } while (V1 < 1 || V1 > f.v * 0.6);
    const sig = Math.min(kc, 3, f.k);
    return numTask({
      prompt: `Du skal lage ${vol(f)} av en ${fmtNum(c2, 3)} mol/L løsning av ${sn}. Du har en stamløsning med konsentrasjon ${fmtNum(c1, kc)} mol/L. Hvor mange mL stamløsning trenger du?`,
      expected: V1, sig, unit: U.mL,
      hint: 'Bruk c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub>, der indeks 1 er stamløsningen. Løs for V<sub>1</sub>.',
      solution: `<p>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub> / c<sub>1</sub> = ${fmtNum(c2, 3)} mol/L · ${vol(f)} / ${fmtNum(c1, kc)} mol/L = <b>${fmtNum(V1, sig)} mL</b></p>`
    });
  }
  if (level === 2) {
    const type = pick(['c1', 'V2', 'water', 'mixedUnits']);
    if (type === 'c1') {
      const p = pipette(), f = flask(p.v), kc = kPick(), c2 = genGiven(0.00500, 0.500, kc);
      const c1 = c2 * f.v / p.v, sig = Math.min(kc, p.k, f.k);
      return numTask({
        prompt: `${vol(p)} av en løsning av ${sn} fortynnes til ${vol(f)}. Den fortynnede løsningen har konsentrasjon ${fmtNum(c2, kc)} mol/L. Hva var konsentrasjonen i den opprinnelige løsningen?`,
        expected: c1, sig, unit: U.c,
        hint: 'Bruk c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub> og løs for c<sub>1</sub>. Den opprinnelige løsningen må være sterkere enn den fortynnede.',
        solution: `<p>c<sub>1</sub> = c<sub>2</sub>V<sub>2</sub> / V<sub>1</sub> = ${fmtNum(c2, kc)} mol/L · ${vol(f)} / ${vol(p)} = <b>${fmtNum(c1, sig)} mol/L</b></p>`
      });
    }
    if (type === 'V2' || type === 'water') {
      const p = pipette(), kc = kPick(), c1 = genGiven(0.500, 3.00, kc);
      let c2, V2; do { c2 = genGiven(0.0200, 0.800, 3); V2 = c1 * p.v / c2; } while (V2 < p.v * 1.5 || V2 > 2000);
      const sig = Math.min(kc, 3, p.k);
      if (type === 'V2') return numTask({
        prompt: `Du har ${vol(p)} av en ${fmtNum(c1, kc)} mol/L løsning av ${sn}. Til hvilket totalvolum må du fortynne den for å få konsentrasjonen ${fmtNum(c2, 3)} mol/L?`,
        expected: V2, sig, unit: U.mL,
        hint: 'Bruk c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub> og løs for V<sub>2</sub>.',
        solution: `<p>V<sub>2</sub> = c<sub>1</sub>V<sub>1</sub> / c<sub>2</sub> = ${fmtNum(c1, kc)} mol/L · ${vol(p)} / ${fmtNum(c2, 3)} mol/L = <b>${fmtNum(V2, sig)} mL</b></p>`
      });
      const water = V2 - p.v;
      return numTask({
        prompt: `Du har ${vol(p)} av en ${fmtNum(c1, kc)} mol/L løsning av ${sn}. Hvor mange mL vann må du tilsette for å få konsentrasjonen ${fmtNum(c2, 3)} mol/L?`,
        expected: water, sig, unit: U.mL,
        hint: 'Finn først totalvolumet V<sub>2</sub> med c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub>. Vannet du må tilsette, er V<sub>2</sub> − V<sub>1</sub>.',
        solution: `<p>V<sub>2</sub> = c<sub>1</sub>V<sub>1</sub> / c<sub>2</sub> = ${fmtNum(c1, kc)} mol/L · ${vol(p)} / ${fmtNum(c2, 3)} mol/L = ${fmtNum(V2, 4)} mL</p>` +
          `<p>Vann = V<sub>2</sub> − V<sub>1</sub> = ${fmtNum(V2, 4)} mL − ${vol(p)} = <b>${fmtNum(water, sig)} mL</b></p>`
      });
    }
    // Blandede enheter: V2 i liter, svar V1 i mL
    const kc = kPick(), c1 = genGiven(1.00, 6.00, kc), V2 = genGiven(0.500, 5.00, 3);
    let c2, V1; do { c2 = genGiven(0.0100, 0.500, 3); V1 = c2 * V2 / c1 * 1000; } while (V1 < 2 || V1 > V2 * 600);
    const sig = Math.min(kc, 3);
    return numTask({
      prompt: `Du skal lage ${fmtNum(V2, 3)} L av en ${fmtNum(c2, 3)} mol/L løsning av ${sn} fra en ${fmtNum(c1, kc)} mol/L stamløsning. Hvor mange mL stamløsning trenger du?`,
      expected: V1, sig, unit: U.mL,
      hint: 'Bruk c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub>. V<sub>1</sub> får samme enhet som V<sub>2</sub> – gjør om til mL til slutt.',
      solution: `<p>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub> / c<sub>1</sub> = ${fmtNum(c2, 3)} mol/L · ${fmtNum(V2, 3)} L / ${fmtNum(c1, kc)} mol/L = ${fmtNum(V1 / 1000, 4)} L</p>` +
        `<p>= <b>${fmtNum(V1, sig)} mL</b></p>`
    });
  }
  // Nivå 3
  const type = pick(['serial', 'mass', 'mix']);
  if (type === 'serial') {
    const kc = kPick(), c1 = genGiven(0.500, 3.00, kc);
    const p1 = pipette(), f1 = flask(p1.v), p2 = pipette(), f2 = flask(p2.v);
    const ca = c1 * p1.v / f1.v, cb = ca * p2.v / f2.v, sig = Math.min(kc, p1.k, f1.k, p2.k, f2.k);
    return numTask({
      prompt: `${vol(p1)} av en ${fmtNum(c1, kc)} mol/L løsning av ${sn} fortynnes til ${vol(f1)} (løsning A). Deretter fortynnes ${vol(p2)} av løsning A til ${vol(f2)} (løsning B). Hva er konsentrasjonen i løsning B?`,
      expected: cb, sig, unit: U.c,
      hint: 'Gjør det i to trinn. Bruk c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub> for å finne konsentrasjonen i A, og deretter på nytt fra A til B.',
      solution: `<p>c<sub>A</sub> = ${fmtNum(c1, kc)} mol/L · ${vol(p1)} / ${vol(f1)} = ${fmtNum(ca, 4)} mol/L</p>` +
        `<p>c<sub>B</sub> = ${fmtNum(ca, 4)} mol/L · ${vol(p2)} / ${vol(f2)} = <b>${fmtNum(cb, sig)} mol/L</b></p>`
    });
  }
  if (type === 'mass') {
    const M = molarMass(s.f), fS = flask(), p = pipette(), f = flask(p.v);
    let km, m, cS; do { km = kPick(); m = genGiven(0.5, 50, km); cS = m / M / (fS.v / 1000); } while (cS < 0.05 || cS > 4);
    const c2 = cS * p.v / f.v, sig = Math.min(km, fS.k, p.k, f.k);
    return numTask({
      prompt: `Du løser ${fmtNum(m, km)} g ${sn} i vann og fyller opp til ${vol(fS)} (stamløsning). Deretter fortynner du ${vol(p)} av stamløsningen til ${vol(f)}. Hva er konsentrasjonen i den fortynnede løsningen?`,
      expected: c2, sig, unit: U.c,
      hint: 'Finn først konsentrasjonen i stamløsningen: n = m / M og c = n / V. Bruk så c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub>.',
      solution: `<p>${mLine(s.f)}</p><p>n = ${fmtNum(m, km)} g / ${fmt2(M)} g/mol = ${fmtNum(m / M, 4)} mol</p>` +
        `<p>c<sub>stam</sub> = ${fmtNum(m / M, 4)} mol / ${fmtNum(fS.v / 1000, fS.k)} L = ${fmtNum(cS, 4)} mol/L</p>` +
        `<p>c<sub>2</sub> = ${fmtNum(cS, 4)} mol/L · ${vol(p)} / ${vol(f)} = <b>${fmtNum(c2, sig)} mol/L</b></p>`
    });
  }
  // Blanding av to løsninger av samme stoff
  const ka = kPick(), kb = kPick();
  const ca = genGiven(0.100, 2.00, ka), cb = genGiven(0.100, 2.00, kb);
  const Va = { v: roundSig(rnd(20, 300), 3) }, Vb = { v: roundSig(rnd(20, 300), 3) };
  Va.v = Math.round(Va.v); Vb.v = Math.round(Vb.v); Va.k = 3; Vb.k = 3;
  if (Va.v % 10 === 0) Va.v += 3; if (Vb.v % 10 === 0) Vb.v += 7;
  Va.k = String(Va.v).length; Vb.k = String(Vb.v).length;
  const na = ca * Va.v / 1000, nb = cb * Vb.v / 1000, c = (na + nb) / ((Va.v + Vb.v) / 1000);
  const sig = Math.min(ka, kb, Va.k, Vb.k);
  return numTask({
    prompt: `Du blander ${vol(Va)} av en ${fmtNum(ca, ka)} mol/L løsning av ${sn} med ${vol(Vb)} av en ${fmtNum(cb, kb)} mol/L løsning av samme stoff. Hva blir konsentrasjonen i blandingen?`,
    expected: c, sig, unit: U.c,
    hint: 'Finn stoffmengden i hver løsning (n = c · V), og legg dem sammen. Del så på det totale volumet.',
    solution: `<p>n<sub>1</sub> = ${fmtNum(ca, ka)} mol/L · ${fmtNum(Va.v / 1000, Va.k)} L = ${fmtNum(na, 4)} mol</p>` +
      `<p>n<sub>2</sub> = ${fmtNum(cb, kb)} mol/L · ${fmtNum(Vb.v / 1000, Vb.k)} L = ${fmtNum(nb, 4)} mol</p>` +
      `<p>c = (n<sub>1</sub> + n<sub>2</sub>) / V<sub>total</sub> = ${fmtNum(na + nb, 4)} mol / ${fmtNum((Va.v + Vb.v) / 1000, 4)} L = <b>${fmtNum(c, sig)} mol/L</b></p>`
  });
}

/* =========================================================
   OMRÅDE: Mengdeforhold og begrensende reaktant
   ========================================================= */
const RNAMES = {H2:'hydrogengass',O2:'oksygengass',H2O:'vann',N2:'nitrogengass',NH3:'ammoniakk',CH4:'metan',CO2:'karbondioksid',
  C3H8:'propan',Mg:'magnesium',MgO:'magnesiumoksid',Fe:'jern',Fe2O3:'jern(III)oksid',Al:'aluminium',Cl2:'klorgass',
  AlCl3:'aluminiumklorid',CaCO3:'kalsiumkarbonat',CaO:'kalsiumoksid',Na:'natrium',NaCl:'natriumklorid',Zn:'sink',
  HCl:'hydrogenklorid',ZnCl2:'sinkklorid',CO:'karbonmonoksid',KClO3:'kaliumklorat',KCl:'kaliumklorid',C6H12O6:'glukose',
  C2H6:'etan',MgCl2:'magnesiumklorid',Al2O3:'aluminiumoksid',CaCl2:'kalsiumklorid',NaOH:'natriumhydroksid',
  H2SO4:'svovelsyre',Na2SO4:'natriumsulfat',NO:'nitrogenmonoksid',SO2:'svoveldioksid',SO3:'svoveltrioksid',
  C2H5OH:'etanol',Cu:'kobber',HNO3:'salpetersyre','Cu(NO3)2':'kobber(II)nitrat',AgNO3:'sølvnitrat',AgCl:'sølvklorid',
  NaNO3:'natriumnitrat','Pb(NO3)2':'bly(II)nitrat',KI:'kaliumjodid',PbI2:'bly(II)jodid',KNO3:'kaliumnitrat',
  K:'kalium',KOH:'kaliumhydroksid',H2O2:'hydrogenperoksid',C4H10:'butan','Ca(OH)2':'kalsiumhydroksid',H3PO4:'fosforsyre',
  'Ca3(PO4)2':'kalsiumfosfat',FeCl3:'jern(III)klorid',Li:'litium',Li2O:'litiumoksid',CuO:'kobber(II)oksid',
  Na2CO3:'natriumkarbonat',P4:'fosfor',P4O10:'tetrafosfordekaoksid',Ca:'kalsium',H2S:'hydrogensulfid'};
/* Balanserte likninger: [reaktanter], [produkter], hver som [koeffisient, formel] */
const REACTIONS = [
  [[[2,'H2'],[1,'O2']], [[2,'H2O']]],
  [[[1,'N2'],[3,'H2']], [[2,'NH3']]],
  [[[1,'CH4'],[2,'O2']], [[1,'CO2'],[2,'H2O']]],
  [[[1,'C3H8'],[5,'O2']], [[3,'CO2'],[4,'H2O']]],
  [[[2,'Mg'],[1,'O2']], [[2,'MgO']]],
  [[[4,'Fe'],[3,'O2']], [[2,'Fe2O3']]],
  [[[2,'Al'],[3,'Cl2']], [[2,'AlCl3']]],
  [[[1,'CaCO3']], [[1,'CaO'],[1,'CO2']]],
  [[[2,'Na'],[1,'Cl2']], [[2,'NaCl']]],
  [[[1,'Zn'],[2,'HCl']], [[1,'ZnCl2'],[1,'H2']]],
  [[[1,'Fe2O3'],[3,'CO']], [[2,'Fe'],[3,'CO2']]],
  [[[2,'KClO3']], [[2,'KCl'],[3,'O2']]],
  [[[1,'C6H12O6'],[6,'O2']], [[6,'CO2'],[6,'H2O']]],
  [[[2,'C2H6'],[7,'O2']], [[4,'CO2'],[6,'H2O']]],
  [[[1,'Mg'],[2,'HCl']], [[1,'MgCl2'],[1,'H2']]],
  [[[2,'Al'],[1,'Fe2O3']], [[1,'Al2O3'],[2,'Fe']]],
  [[[1,'CaCO3'],[2,'HCl']], [[1,'CaCl2'],[1,'H2O'],[1,'CO2']]],
  [[[2,'NaOH'],[1,'H2SO4']], [[1,'Na2SO4'],[2,'H2O']]],
  [[[4,'NH3'],[5,'O2']], [[4,'NO'],[6,'H2O']]],
  [[[2,'SO2'],[1,'O2']], [[2,'SO3']]],
  [[[1,'C2H5OH'],[3,'O2']], [[2,'CO2'],[3,'H2O']]],
  [[[3,'Cu'],[8,'HNO3']], [[3,'Cu(NO3)2'],[2,'NO'],[4,'H2O']]],
  [[[1,'AgNO3'],[1,'NaCl']], [[1,'AgCl'],[1,'NaNO3']]],
  [[[1,'Pb(NO3)2'],[2,'KI']], [[1,'PbI2'],[2,'KNO3']]],
  [[[2,'K'],[2,'H2O']], [[2,'KOH'],[1,'H2']]],
  [[[2,'H2O2']], [[2,'H2O'],[1,'O2']]],
  [[[1,'H2'],[1,'Cl2']], [[2,'HCl']]],
  [[[4,'Al'],[3,'O2']], [[2,'Al2O3']]],
  [[[2,'C4H10'],[13,'O2']], [[8,'CO2'],[10,'H2O']]],
  [[[3,'Ca(OH)2'],[2,'H3PO4']], [[1,'Ca3(PO4)2'],[6,'H2O']]],
  [[[1,'Fe2O3'],[6,'HCl']], [[2,'FeCl3'],[3,'H2O']]],
  [[[2,'Al'],[6,'HCl']], [[2,'AlCl3'],[3,'H2']]],
  [[[4,'Li'],[1,'O2']], [[2,'Li2O']]],
  [[[1,'CuO'],[1,'H2']], [[1,'Cu'],[1,'H2O']]],
  [[[1,'Na2CO3'],[2,'HCl']], [[2,'NaCl'],[1,'H2O'],[1,'CO2']]],
  [[[1,'P4'],[5,'O2']], [[1,'P4O10']]],
  [[[1,'Ca'],[2,'H2O']], [[1,'Ca(OH)2'],[1,'H2']]],
  [[[2,'H2S'],[3,'O2']], [[2,'SO2'],[2,'H2O']]]
];
const eqHTML = R => {
  const side = arr => arr.map(([c, f]) => (c > 1 ? c + ' ' : '') + fmtF(f)).join(' + ');
  return `<div class="eq">${side(R[0])} → ${side(R[1])}</div>`;
};
const sp = f => `${RNAMES[f]} (${fmtF(f)})`;
const eqInline = R => {
  const side = arr => arr.map(([c, f]) => (c > 1 ? c + ' ' : '') + fmtF(f)).join(' + ');
  return `${side(R[0])} → ${side(R[1])}`;
};
/* Les en likning skrevet av eleven: "2H2 + O2 -> 2H2O" */
function parseEquation(inp) {
  const s = inp.replace(/\s+/g, '').replace(/-+>|=>|→|⟶|=/g, '>');
  const parts = s.split('>');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { err: 'Skriv en likning med pil (->) mellom reaktanter og produkter.' };
  const sides = [], states = {};
  for (const part of parts) {
    const side = {};
    for (let term of part.split('+').filter(Boolean)) {
      let st = null; const sm = /\((s|l|g|aq)\)$/i.exec(term);
      if (sm) { st = sm[1].toLowerCase(); term = term.slice(0, -sm[0].length); }
      const m = /^(\d*)(.+)$/.exec(term);
      if (!m) return { err: 'Klarte ikke å lese likningen.' };
      const coef = m[1] ? +m[1] : 1, f = canonFormula(m[2]);
      if (st) states[f] = st; else if (!(f in states)) states[f] = null;
      if (!parseFormula(f)) return { err: `Klarte ikke å lese «${esc(term)}». Husk stor forbokstav i grunnstoffsymbolene.` };
      side[f] = (side[f] || 0) + coef;
    }
    sides.push(side);
  }
  return { sides, states };
}
/* Bedøm en ferdig likning (sider som {formel: koeffisient}) */
function judgeBalance(L, Rt) {
  const tot = side => { const m = {}; for (const f in side) { const c = parseFormula(f); for (const e in c) m[e] = (m[e] || 0) + c[e] * side[f]; } return m; };
  const a = tot(L), b = tot(Rt);
  const off = Object.keys({ ...a, ...b }).find(e => a[e] !== b[e]);
  if (off) return { ok: false, msg: `Likningen er ikke balansert – sjekk antall ${off}-atomer.` };
  const g = [...Object.values(L), ...Object.values(Rt)].reduce((x, y) => gcd(x, y));
  if (g > 1) return { ok: false, msg: 'Likningen er balansert, men bruk minste mulige hele tall som koeffisienter.' };
  return { ok: true };
}
/* Løsningstekst: balansert likning og atomtelling */
function balanceSolution(R) {
  const tot = side => { const m = {}; side.forEach(([c, f]) => { const p = parseFormula(f); for (const e in p) m[e] = (m[e] || 0) + p[e] * c; }); return m; };
  const a = tot(R[0]);
  return `<p>Balansert likning:</p>${eqHTML(R)}<p>Kontroll – antall atomer på hver side: ${Object.keys(a).map(e => `${e}: ${a[e]}`).join(', ')}</p>`;
}
function balHint(R) {
  const fs = [...R[0], ...R[1]].map(x => x[1]);
  if (R[0].some(x => x[1] === 'O2') && R[0].some(x => /C\d*H/.test(x[1])) && fs.includes('CO2'))
    return 'Forbrenning: balanser C først, deretter H, og O til slutt. Hvis du får et halvt tall foran O<sub>2</sub>, gang alle koeffisientene med 2.';
  if (fs.some(f => /\(/.test(f))) return 'Behandle sammensatte ioner (som NO<sub>3</sub>, PO<sub>4</sub>, OH) som én enhet når de finnes uendret på begge sider.';
  return 'Begynn med et grunnstoff som bare finnes i ett stoff på hver side. Ta H og O til slutt. Tell atomene på hver side etter hver endring.';
}

function eqStep(R, needStates = false) {
  const rf = R[0].map(x => canonFormula(x[1])), pf = R[1].map(x => canonFormula(x[1])), all = [...rf, ...pf];
  const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  return {
    kind: 'equation',
    answerHTML: eqInline(R),
    hint: `Formlene er ${R[0].map(x => fmtF(x[1])).join(' + ')} → ${R[1].map(x => fmtF(x[1])).join(' + ')}. Sett koeffisienter foran formlene slik at det blir like mange av hvert atom på begge sider.`,
    check(inp) {
      if (!inp.trim()) return { ok: false, noCount: true, msg: 'Skriv inn reaksjonslikningen.' };
      const p = parseEquation(inp);
      if (p.err) return { ok: false, noCount: true, msg: p.err };
      const [L, Rt] = p.sides, lf = Object.keys(L), pr = Object.keys(Rt);
      if (sameSet(lf, pf) && sameSet(pr, rf)) return { ok: false, msg: 'Reaktanter og produkter har byttet side.' };
      for (const f of [...lf, ...pr]) if (!all.includes(f)) {
        if (all.some(x => x.toLowerCase() === f.toLowerCase())) return { ok: false, msg: `Sjekk store og små bokstaver i ${fmtF(f)}.` };
        return { ok: false, msg: `${fmtF(f)} er ikke med i denne reaksjonen – sjekk formlene.` };
      }
      if (!sameSet(lf, rf) || !sameSet(pr, pf)) {
        if ([...lf, ...pr].length < all.length) return { ok: false, msg: 'Du mangler et stoff i likningen.' };
        return { ok: false, msg: 'Sjekk hvilke stoffer som er reaktanter og hvilke som er produkter.' };
      }
      const jb = judgeBalance(L, Rt);
      if (!jb.ok || !needStates) return jb;
      const st = rStates(R), allowed = {};
      R[0].forEach((x, i) => allowed[canonFormula(x[1])] = st[0][i]);
      R[1].forEach((x, i) => allowed[canonFormula(x[1])] = st[1][i]);
      if (Object.values(p.states).some(v => !v)) return { ok: false, msg: 'Likningen er balansert, men husk tilstandssymboler på alle stoffene: (s), (l), (g) eller (aq).' };
      for (const f in allowed) if (!allowed[f].includes(p.states[f])) return { ok: false, msg: `Likningen er balansert – sjekk tilstandssymbolet for ${fmtF(f)}.` };
      return { ok: true };
    }
  };
}

/* =========================================================
   OMRÅDE: Balansering av reaksjonslikninger
   ========================================================= */
const balLevel = R => {
  const cs = [...R[0], ...R[1]].map(x => x[0]);
  return Math.max(...cs) <= 3 && cs.length <= 4 && ![...R[0], ...R[1]].some(x => /\(/.test(x[1])) ? 1 : 2;
};
let recentBal = [];
function genBalansering(level) {
  let R, t = 0;
  const pool = level === 3 ? REACTIONS : REACTIONS.filter(r => balLevel(r) === level);
  do { R = pick(pool); t++; } while (recentBal.includes(R) && t < 50);
  recentBal = [R, ...recentBal].slice(0, 5);
  if (level === 3) {
    const st = eqStep(R, true);
    st.prompt = `<p style="margin:0 0 6px">${describeReaction(R)}</p>Skriv den balanserte reaksjonslikningen med tilstandssymboler, f.eks. 2H2(g) + O2(g) -> 2H2O(l).`;
    st.answerHTML = eqInlineS(R);
    st.hint += ' Husk tilstandssymboler: (s) fast stoff, (l) væske, (g) gass og (aq) løst i vann.';
    st.solution = balanceSolution(R) + `<p>Med tilstandssymboler: <b>${eqInlineS(R)}</b></p>`;
    return st;
  }
  const terms = [...R[0].map(x => x[1]), ...R[1].map(x => x[1])], nL = R[0].length;
  return {
    kind: 'coef', terms, nL,
    prompt: 'Balanser reaksjonslikningen. Et tomt felt betyr koeffisient 1.',
    answerHTML: eqInline(R), hint: balHint(R), solution: balanceSolution(R),
    check(vals) {
      if (vals.some(v => v === null)) return { ok: false, noCount: true, msg: 'Skriv bare hele tall i feltene.' };
      if (vals.some(v => v === 0)) return { ok: false, noCount: true, msg: 'En koeffisient kan ikke være 0.' };
      const L = {}, Rt = {};
      terms.forEach((f, i) => { const side = i < nL ? L : Rt; side[f] = (side[f] || 0) + vals[i]; });
      return judgeBalance(L, Rt);
    }
  };
}

/* Reaksjonen som tekst, bare med navn */
function describeReaction(R) {
  const cap = x => x[0].toUpperCase() + x.slice(1);
  const list = arr => { const n = arr.map(([, f]) => RNAMES[f]); return n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' og ' + n[n.length - 1]; };
  if (R[0].length === 1) return `${cap(RNAMES[R[0][0][1]])} spaltes til ${list(R[1])}.`;
  const [a, b] = R[0].map(x => x[1]);
  const fuel = [a, b].find(f => f !== 'O2' && /C/.test(f) && /H/.test(f));
  if ((a === 'O2' || b === 'O2') && fuel) return `${cap(RNAMES[fuel])} brenner i oksygengass, og det dannes ${list(R[1])}.`;
  return `${cap(RNAMES[a])} reagerer med ${RNAMES[b]}, og det dannes ${list(R[1])}.`;
}
const ratioLine = (t, ct, g, cg, ng) =>
  `n(${fmtF(t)}) = n(${fmtF(g)}) · ${ct}/${cg} = ${fmtNum(ng, 4)} mol · ${ct}/${cg} = ${fmtNum(ng * ct / cg, 4)} mol`;

function genMengdeforhold(level) {
  if (level <= 2) {
    const R = pick(REACTIONS), all = [...R[0].map(x => [...x, 'r']), ...R[1].map(x => [...x, 'p'])];
    const G = pick(all); let T; do { T = pick(all); } while (T === G);
    const [cg, g, gs] = G, [ct, t, ts] = T;
    const k = kPick();
    const others = gs === 'r' && R[0].length > 1 ? ' De andre reaktantene er i overskudd.' : '';
    const verb = ts === 'r' ? (gs === 'r' ? 'går med' : 'gikk med') : (gs === 'r' ? 'dannes' : 'ble dannet');
    const givenTxt = amt => gs === 'r' ? `${amt} ${sp(g)} reagerer fullstendig.${others}` : `Det dannes ${amt} ${sp(g)}.`;
    const hint1 = `Bruk koeffisientene i reaksjonslikningen: n(${fmtF(t)}) / n(${fmtF(g)}) = ${ct} / ${cg}.`;
    if (level === 1) {
      const ng = genGiven(0.0200, 8, k), nt = ng * ct / cg;
      return numTask({
        prompt: eqHTML(R) + `<br>${givenTxt(fmtNum(ng, k) + ' mol')} Hvor mange mol ${sp(t)} ${verb}?`,
        expected: nt, sig: k, unit: U.mol, hint: hint1,
        solution: `<p>Mengdeforholdet er ${fmtF(t)} : ${fmtF(g)} = ${ct} : ${cg}.</p><p>n(${fmtF(t)}) = ${fmtNum(ng, k)} mol · ${ct}/${cg} = <b>${fmtNum(nt, k)} mol</b></p>`
      });
    }
    const Mg = molarMass(g), Mt = molarMass(t), mg = genGiven(0.5, 150, k), ng = mg / Mg, nt = ng * ct / cg, mt = nt * Mt;
    const toMol = Math.random() < 0.25;
    return numTask({
      prompt: eqHTML(R) + `<br>${givenTxt(fmtNum(mg, k) + ' g')} Hvor mange ${toMol ? 'mol' : 'gram'} ${sp(t)} ${verb}?`,
      expected: toMol ? nt : mt, sig: k, unit: toMol ? U.mol : U.g,
      hint: `Gjør det i trinn: 1) n = m / M for ${fmtF(g)}. 2) Bruk mengdeforholdet ${ct} : ${cg} fra likningen.` + (toMol ? '' : ` 3) m = n · M for ${fmtF(t)}.`),
      solution: `<p>${mLine(g)}</p><p>n(${fmtF(g)}) = ${fmtNum(mg, k)} g / ${fmt2(Mg)} g/mol = ${fmtNum(ng, 4)} mol</p>` +
        `<p>${ratioLine(t, ct, g, cg, ng)}</p>` +
        (toMol ? `<p>Svar: <b>${fmtNum(nt, k)} mol</b></p>` :
          `<p>${mLine(t)}</p><p>m(${fmtF(t)}) = ${fmtNum(nt, 4)} mol · ${fmt2(Mt)} g/mol = <b>${fmtNum(mt, k)} g</b></p>`)
    });
  }
  // Nivå 3
  const type = pick(['which', 'product', 'excess', 'yield']);
  /* Halvparten som ren tekst: eleven må sette opp og balansere likningen selv */
  const textMode = Math.random() < 0.5;
  const N = textMode ? (f => RNAMES[f]) : sp;
  const intro = R => textMode ? `<p style="margin:0">${describeReaction(R)}</p>` : eqHTML(R);
  const H = h => h;
  const fin = t => { if (textMode) { t.pre = eqStep(R0); t.eqShow = eqHTML(R0); } return t; };
  const S = sol => textMode ? `<p>Balansert likning:</p>${eqHTML(R0)}` + sol : sol;
  let R0;
  if (type === 'yield') {
    const R = pick(REACTIONS), [cg, g] = pick(R[0]), [ct, t] = pick(R[1]); R0 = R;
    const k = pick([3, 3, 4]), Mg = molarMass(g), Mt = molarMass(t);
    const mg = genGiven(1, 150, k), ng = mg / Mg, mth = ng * ct / cg * Mt;
    const k2 = pick([3, 3, 4]), mact = roundSig(mth * rnd(0.55, 0.96), k2), pct = mact / mth * 100, sig = Math.min(k, k2);
    return fin(numTask({
      prompt: intro(R) + `<br>${fmtNum(mg, k)} g ${N(g)} reagerer${R[0].length > 1 ? ' (de andre reaktantene er i overskudd)' : ''}. Du får ${fmtNum(mact, k2)} g ${N(t)}. Hva er utbyttet i prosent?`,
      expected: pct, sig, unit: '%',
      hint: H('Regn først ut teoretisk utbytte: hvor mange gram produkt som maksimalt kan dannes. Prosent utbytte = faktisk utbytte / teoretisk utbytte · 100 %.'),
      solution: S(`<p>n(${fmtF(g)}) = ${fmtNum(mg, k)} g / ${fmt2(Mg)} g/mol = ${fmtNum(ng, 4)} mol</p><p>${ratioLine(t, ct, g, cg, ng)}</p>` +
        `<p>Teoretisk utbytte: ${fmtNum(ng * ct / cg, 4)} mol · ${fmt2(Mt)} g/mol = ${fmtNum(mth, 4)} g</p>` +
        `<p>Utbytte = ${fmtNum(mact, k2)} g / ${fmtNum(mth, 4)} g · 100 % = <b>${fmtNum(pct, sig)} %</b></p>`)
    }));
  }
  // Begrensende reaktant: likninger med to reaktanter
  const R = pick(REACTIONS.filter(r => r[0].length === 2)); R0 = R;
  const [[c1, f1], [c2, f2]] = R[0], M1 = molarMass(f1), M2 = molarMass(f2);
  let k1, k2, m1, m2, n1, n2, q1, q2;
  do {
    k1 = pick([3, 3, 4]); k2 = pick([3, 3, 4]);
    m1 = genGiven(1, 100, k1);
    const ratio = Math.random() < 0.5 ? rnd(0.45, 0.85) : rnd(1.2, 2.2);
    m2 = roundSig(m1 / M1 * c2 / c1 * ratio * M2, k2);
    n1 = m1 / M1; n2 = m2 / M2; q1 = n1 / c1; q2 = n2 / c2;
  } while (m2 < 0.2 || m2 > 500 || Math.abs(q1 / q2 - 1) < 0.1 || Math.floor(Math.log10(m2)) + 1 > k2);
  const lim1 = q1 < q2, [cl, fl, nl] = lim1 ? [c1, f1, n1] : [c2, f2, n2], [ce, fe, ne, Me] = lim1 ? [c2, f2, n2, M2] : [c1, f1, n1, M1];
  const sig = Math.min(k1, k2);
  const base = intro(R) + `<br>${fmtNum(m1, k1)} g ${N(f1)} blandes med ${fmtNum(m2, k2)} g ${N(f2)}.`;
  const limSol = `<p>n(${fmtF(f1)}) = ${fmtNum(m1, k1)} g / ${fmt2(M1)} g/mol = ${fmtNum(n1, 4)} mol &nbsp;→&nbsp; delt på koeffisienten ${c1}: ${fmtNum(q1, 4)}</p>` +
    `<p>n(${fmtF(f2)}) = ${fmtNum(m2, k2)} g / ${fmt2(M2)} g/mol = ${fmtNum(n2, 4)} mol &nbsp;→&nbsp; delt på koeffisienten ${c2}: ${fmtNum(q2, 4)}</p>` +
    `<p>Minst verdi: <b>${fmtF(fl)} er begrensende reaktant</b>, ${fmtF(fe)} er i overskudd.</p>`;
  if (type === 'which') {
    return fin({
      kind: 'choice', maxWrong: 1,
      prompt: base + ' Hvilken reaktant er begrensende?',
      options: [{ value: f1, html: N(f1) }, { value: f2, html: N(f2) }],
      answerHTML: N(fl), hint: '', solution: S(limSol),
      check: v => v === fl ? { ok: true } : { ok: false, msg: 'Feil.' }
    });
  }
  if (type === 'product') {
    const [ct, t] = pick(R[1]), Mt = molarMass(t), nt = nl * ct / cl, mt = nt * Mt;
    return fin(numTask({
      prompt: base + ` Hvor mange gram ${N(t)} kan maksimalt dannes?`,
      expected: mt, sig, unit: U.g,
      hint: H('Finn først den begrensende reaktanten: regn ut n for begge og del på koeffisientene. Den minste bestemmer hvor mye produkt som dannes.'),
      solution: S(limSol + `<p>${ratioLine(t, ct, fl, cl, nl)}</p><p>m(${fmtF(t)}) = ${fmtNum(nt, 4)} mol · ${fmt2(Mt)} g/mol = <b>${fmtNum(mt, sig)} g</b></p>`)
    }));
  }
  const used = nl * ce / cl, left = ne - used, mleft = left * Me;
  return fin(numTask({
    prompt: base + ` Hvor mange gram av reaktanten som er i overskudd, blir igjen når reaksjonen er ferdig?`,
    expected: mleft, sig, unit: U.g,
    hint: H('Finn den begrensende reaktanten. Regn ut hvor mye av den andre reaktanten som går med, og trekk det fra det du hadde.'),
    solution: S(limSol + `<p>Forbrukt: ${ratioLine(fe, ce, fl, cl, nl)}</p>` +
      `<p>Igjen: ${fmtNum(ne, 4)} mol − ${fmtNum(used, 4)} mol = ${fmtNum(left, 4)} mol</p>` +
      `<p>m(${fmtF(fe)}) = ${fmtNum(left, 4)} mol · ${fmt2(Me)} g/mol = <b>${fmtNum(mleft, sig)} g</b></p>`)
  }));
}

/* =========================================================
   OMRÅDE: Entalpi
   ========================================================= */
/* Tabellverdier (kJ/mol) – kan justeres til tabellen klassen bruker */
const BOND = {'H–H':436,'C–H':413,'C–C':347,'C=C':614,'C–O':358,'C=O':799,'O–H':463,'O=O':498,'N≡N':945,'N–H':391,
  'H–Cl':432,'Cl–Cl':243,'C–Cl':339,'H–Br':366,'Br–Br':193,'C–Br':276,'H–F':568,'F–F':158,'H–I':298,'I–I':151};
/* Bindinger i hvert molekyl */
const MB = {H2:{'H–H':1},Cl2:{'Cl–Cl':1},Br2:{'Br–Br':1},F2:{'F–F':1},I2:{'I–I':1},HCl:{'H–Cl':1},HBr:{'H–Br':1},
  HF:{'H–F':1},HI:{'H–I':1},O2:{'O=O':1},H2O:{'O–H':2},N2:{'N≡N':1},NH3:{'N–H':3},CH4:{'C–H':4},CO2:{'C=O':2},
  C2H6:{'C–C':1,'C–H':6},C2H4:{'C=C':1,'C–H':4},C3H8:{'C–C':2,'C–H':8},CH3Cl:{'C–H':3,'C–Cl':1},
  C2H4Br2:{'C–C':1,'C–H':4,'C–Br':2},C2H5OH:{'C–C':1,'C–H':5,'C–O':1,'O–H':1},CH3OH:{'C–H':3,'C–O':1,'O–H':1},
  C2H5Cl:{'C–C':1,'C–H':5,'C–Cl':1}};
const DISP = {C2H4Br2:'CH2BrCH2Br', C2H4:'CH2=CH2', C2H6:'CH3CH3', C2H5OH:'CH3CH2OH', C2H5Cl:'CH3CH2Cl', C3H8:'CH3CH2CH3'};
Object.assign(RNAMES, {C3H6O:'propanon',ZnS:'sinksulfid',ZnO:'sinkoksid',NH4Cl:'ammoniumklorid',P4:'fosfor',C2H4:'eten',C2H2:'etyn',CH3OH:'metanol',CH3Cl:'klormetan',C2H5Cl:'kloretan',C2H4Br2:'1,2-dibrometan',
  HBr:'hydrogenbromid',HF:'hydrogenfluorid',HI:'hydrogenjodid',Br2:'brom',F2:'fluorgass',I2:'jod',NO2:'nitrogendioksid'});
const BREACT = [
  [[[1,'H2'],[1,'Cl2']], [[2,'HCl']], 1], [[[1,'H2'],[1,'Br2']], [[2,'HBr']], 1], [[[1,'H2'],[1,'F2']], [[2,'HF']], 1],
  [[[1,'H2'],[1,'I2']], [[2,'HI']], 1], [[[2,'H2'],[1,'O2']], [[2,'H2O']], 1], [[[1,'N2'],[3,'H2']], [[2,'NH3']], 1],
  [[[1,'CH4'],[2,'O2']], [[1,'CO2'],[2,'H2O']], 2], [[[1,'C2H4'],[1,'H2']], [[1,'C2H6']], 2],
  [[[1,'C2H4'],[1,'Br2']], [[1,'C2H4Br2']], 2], [[[1,'CH4'],[1,'Cl2']], [[1,'CH3Cl'],[1,'HCl']], 2],
  [[[2,'C2H6'],[7,'O2']], [[4,'CO2'],[6,'H2O']], 2], [[[1,'C3H8'],[5,'O2']], [[3,'CO2'],[4,'H2O']], 2],
  [[[1,'C2H5OH'],[3,'O2']], [[2,'CO2'],[3,'H2O']], 2], [[[2,'CH3OH'],[3,'O2']], [[2,'CO2'],[4,'H2O']], 2],
  [[[1,'C2H6'],[1,'Cl2']], [[1,'C2H5Cl'],[1,'HCl']], 2], [[[1,'C2H4'],[1,'HCl']], [[1,'C2H5Cl']], 2],
  [[[1,'C2H4'],[1,'H2O']], [[1,'C2H5OH']], 2]
];
/* Standard dannelsesentalpi (kJ/mol), nøkkel: formel(tilstand) */
const FH = {'H2O(l)':-285.8,'H2O(g)':-241.8,'CO2(g)':-393.5,'CO(g)':-110.5,'CH4(g)':-74.6,'C2H6(g)':-84.0,'C3H8(g)':-103.9,
  'C4H10(g)':-125.7,'C2H2(g)':227.4,'C2H5OH(l)':-277.6,'C3H6O(l)':-248.4,'C6H12O6(s)':-1273,'NH3(g)':-46.1,'NH4Cl(s)':-314.4,
  'NO(g)':90.3,'NO2(g)':33.2,'SO2(g)':-296.8,'SO3(g)':-396,'HCl(g)':-92.3,'H2S(g)':-20.2,'CaCO3(s)':-1206.9,'CaO(s)':-635.1,
  'Al2O3(s)':-1676,'MgO(s)':-601.2,'NaCl(s)':-411.1,'CuO(s)':-157.3,'ZnO(s)':-348.0,'ZnS(s)':-203,'P4O10(s)':-2984,
  'HI(g)':25.9,'NaOH(s)':-425.6,'PbCl2(s)':-359.4};
/* Reaksjoner: [koeff, formel, tilstand] */
const FREACT = [
  [[[1,'CH4','g'],[2,'O2','g']], [[1,'CO2','g'],[2,'H2O','l']], 1],
  [[[1,'CaCO3','s']], [[1,'CaO','s'],[1,'CO2','g']], 1],
  [[[2,'CO','g'],[1,'O2','g']], [[2,'CO2','g']], 1],
  [[[2,'SO2','g'],[1,'O2','g']], [[2,'SO3','g']], 1],
  [[[2,'NO','g'],[1,'O2','g']], [[2,'NO2','g']], 1],
  [[[1,'N2','g'],[3,'H2','g']], [[2,'NH3','g']], 1],
  [[[2,'Mg','s'],[1,'O2','g']], [[2,'MgO','s']], 1],
  [[[1,'H2','g'],[1,'Cl2','g']], [[2,'HCl','g']], 1],
  [[[1,'NH3','g'],[1,'HCl','g']], [[1,'NH4Cl','s']], 1],
  [[[1,'CuO','s'],[1,'H2','g']], [[1,'Cu','s'],[1,'H2O','l']], 1],
  [[[1,'C2H5OH','l'],[3,'O2','g']], [[2,'CO2','g'],[3,'H2O','l']], 2],
  [[[1,'C3H8','g'],[5,'O2','g']], [[3,'CO2','g'],[4,'H2O','l']], 2],
  [[[2,'C2H6','g'],[7,'O2','g']], [[4,'CO2','g'],[6,'H2O','l']], 2],
  [[[1,'C6H12O6','s'],[6,'O2','g']], [[6,'CO2','g'],[6,'H2O','l']], 2],
  [[[4,'NH3','g'],[5,'O2','g']], [[4,'NO','g'],[6,'H2O','g']], 2],
  [[[2,'C4H10','g'],[13,'O2','g']], [[8,'CO2','g'],[10,'H2O','l']], 2],
  [[[2,'C2H2','g'],[5,'O2','g']], [[4,'CO2','g'],[2,'H2O','l']], 2],
  [[[2,'ZnS','s'],[3,'O2','g']], [[2,'ZnO','s'],[2,'SO2','g']], 2],
  [[[1,'P4','s'],[5,'O2','g']], [[1,'P4O10','s']], 2],
  [[[1,'C3H6O','l'],[4,'O2','g']], [[3,'CO2','g'],[3,'H2O','l']], 2],
  [[[2,'H2S','g'],[3,'O2','g']], [[2,'SO2','g'],[2,'H2O','l']], 2]
];
const isEl = f => Object.keys(parseFormula(f)).length === 1;
const kJ = x => (x < 0 ? '−' : '') + Math.abs(Math.round(x * 100) / 100).toString().replace('.', ',');
const kJs = x => (x < 0 ? '− ' + kJ(-x) : '+ ' + kJ(x));   // med fortegn som ledd i et regnestykke
const dispF = f => fmtF(DISP[f] || f);
const eqB = R => {
  const side = arr => arr.map(([c, f]) => (c > 1 ? c + ' ' : '') + dispF(f)).join(' + ');
  return `<div class="eq">${side(R[0])} → ${side(R[1])}</div><br>`;
};
const eqF = R => {
  const side = arr => arr.map(([c, f, st]) => (c > 1 ? c + ' ' : '') + fmtF(f) + '(' + st + ')').join(' + ');
  return `<div class="eq">${side(R[0])} → ${side(R[1])}</div><br>`;
};
function tableHTML(head, rows) {
  return `<table class="tbl"><thead><tr><th>${head[0]}</th><th>${head[1]}</th></tr></thead><tbody>` +
    rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('') + '</tbody></table>';
}
const bondTot = side => { const m = {}; side.forEach(([c, f]) => { for (const b in MB[f]) m[b] = (m[b] || 0) + c * MB[f][b]; }); return m; };
const bondSum = (t, skip) => Object.entries(t).filter(([b]) => b !== skip).reduce((s, [b, n]) => s + n * BOND[b], 0);
const bondTerms = (t, skip) => Object.entries(t).filter(([b]) => b !== skip).map(([b, n]) => `${n} · ${BOND[b]}`).join(' + ');
function bondTable(bonds, extra) {
  let keys = [...bonds];
  if (extra) { const others = Object.keys(BOND).filter(b => !keys.includes(b)); for (let i = 0; i < extra && others.length; i++) keys.push(others.splice(Math.floor(Math.random() * others.length), 1)[0]); }
  keys.sort((a, b) => Object.keys(BOND).indexOf(a) - Object.keys(BOND).indexOf(b));
  return tableHTML(['Binding', 'Bindingsentalpi (kJ/mol)'], keys.map(b => [b, BOND[b]]));
}
const ENT = (num, ans) => {
  const t = numTask(Object.assign({ sigCheck: false, tol: 0.01, absTol: 1, sig: 4, unit: 'kJ', answer: kJ(ans) + ' ' + (num.unit || 'kJ') }, num, { expected: ans }));
  if (num.ex) { t.ex = ans < 0 ? 'exo' : 'endo'; t.answerHTML += ans < 0 ? ' (eksoterm)' : ' (endoterm)'; }
  return t;
};
const kQ = Q => Math.max(3, Math.floor(Math.log10(Math.abs(Q))) + 1);
const BOND_HINT = 'ΔH = (sum av bindingsentalpiene for bindinger som brytes) − (sum for bindinger som dannes). Tegn strukturformlene og tell bindingene. Husk koeffisientene.';
const FORM_HINT = 'ΔH = Σ ΔfH°(produkter) − Σ ΔfH°(reaktanter). Gang hver verdi med koeffisienten. Grunnstoffer i standardtilstand har ΔfH° = 0.';

/* Molar løsningsentalpi (kJ/mol), omtrentlige tabellverdier */
const SOLV = [
  {f:'NH4NO3', n:'ammoniumnitrat', h:25.7}, {f:'NH4Cl', n:'ammoniumklorid', h:14.8}, {f:'KNO3', n:'kaliumnitrat', h:34.9},
  {f:'KCl', n:'kaliumklorid', h:17.2}, {f:'NaOH', n:'natriumhydroksid', h:-44.5}, {f:'CaCl2', n:'kalsiumklorid', h:-82.8},
  {f:'LiCl', n:'litiumklorid', h:-37.0}, {f:'MgSO4', n:'magnesiumsulfat', h:-91.2}, {f:'KOH', n:'kaliumhydroksid', h:-57.6},
  {f:'Na2CO3', n:'natriumkarbonat', h:-26.7}
];
const CAL_HINT = 'Varmen vannet tar opp eller gir fra seg: q = m · c · ΔT, med m = massen til vannet og c = 4,18 J/(g · K). ' +
  'Stiger temperaturen, avgir løsningsprosessen varme, og ΔH = −q (eksoterm). Synker temperaturen, er ΔH = +q (endoterm). Del på stoffmengden av saltet, og gjør om fra J til kJ.';
function genKalorimetri() {
  const S = pick(SOLV), M = molarMass(S.f);
  let km, ms, V, kV, T1, T2, dT;
  do {
    km = pick([2, 3, 3]); ms = genGiven(1, 25, km);
    ({ v: V, k: kV } = pick([{ v: 50, k: 3 }, { v: 100, k: 4 }, { v: 150, k: 4 }, { v: 200, k: 4 }, { v: 250, k: 4 }]));
    const ideal = -S.h * 1000 * (ms / M) / (V * 4.18);
    T1 = roundSig(rnd(18, 22.5), 3); T2 = Math.round((T1 + ideal) * 10) / 10; dT = Math.round((T2 - T1) * 10) / 10;
  } while (Math.abs(dT) < 1.5 || Math.abs(dT) > 12);
  const n = ms / M, q = V * 4.18 * Math.abs(dT), dH = (dT > 0 ? -1 : 1) * q / n / 1000;
  const setup = `${fmtNum(ms, km)} g ${S.n} (${fmtF(S.f)}) løses i ${fmtNum(V, kV)} mL vann. `;
  const given = '<p class="help" style="font-size:.9rem;margin-top:10px">Bruk q = m · c · ΔT, der m er massen til vannet (1,00 g/mL), c = 4,18 J/(g · K) og ΔT er temperaturendringen. Siden det ikke utvikles gasser, er |ΔH| = q.</p>';
  const T = x => x.toFixed(1).replace('.', ',').replace('-', '−');
  if (Math.random() < 0.7) {
    const t = numTask({
      prompt: setup + `Temperaturen på vannet ${dT > 0 ? 'stiger' : 'synker'} fra ${T(T1)} °C til ${T(T2)} °C. Beregn molar løsningsentalpi for saltet.` + given,
      expected: dH, sig: 3, unit: 'kJ/mol', sigCheck: false, tol: 0.015, hint: CAL_HINT,
      answer: fmtNum(dH, 3) + ' kJ/mol',
      solution: `<p>ΔT = ${T(T2)} °C − ${T(T1)} °C = ${T(dT)} K</p>` +
        `<p>q = m · c · ΔT = ${fmtNum(V, kV)} g · 4,18 J/(g · K) · ${T(Math.abs(dT))} K = ${fmtNum(q, 4)} J = ${fmtNum(q / 1000, 4)} kJ</p>` +
        `<p>${mLine(S.f)}</p><p>n = ${fmtNum(ms, km)} g / ${fmt2(M)} g/mol = ${fmtNum(n, 4)} mol</p>` +
        `<p>Temperaturen ${dT > 0 ? 'stiger, så løsningsprosessen avgir varme (eksoterm): ΔH = −q' : 'synker, så løsningsprosessen tar opp varme (endoterm): ΔH = +q'}</p>` +
        `<p>ΔH = ${dT > 0 ? '−' : ''}${fmtNum(q / 1000, 4)} kJ / ${fmtNum(n, 4)} mol = <b>${fmtNum(dH, 3)} kJ/mol</b></p>`
    });
    t.ex = dH < 0 ? 'exo' : 'endo'; t.answerHTML += dH < 0 ? ' (eksoterm)' : ' (endoterm)';
    return t;
  }
  const Tcalc = T1 + dT;
  return numTask({
    prompt: setup + `Starttemperaturen er ${T(T1)} °C. Molar løsningsentalpi for saltet er ${kJ(S.h)} kJ/mol. Hva blir sluttemperaturen?` + given,
    expected: T1 - S.h * 1000 * n / (V * 4.18), sig: 3, unit: '°C', sigCheck: false, tol: 0, absTol: 0.25,
    answer: fmtNum(T1 - S.h * 1000 * n / (V * 4.18), 3) + ' °C', hint: CAL_HINT + ' Løs for ΔT.',
    solution: `<p>n = ${fmtNum(ms, km)} g / ${fmt2(M)} g/mol = ${fmtNum(n, 4)} mol</p>` +
      `<p>q = |ΔH| · n = ${kJ(Math.abs(S.h))} kJ/mol · ${fmtNum(n, 4)} mol = ${fmtNum(Math.abs(S.h) * n, 4)} kJ = ${fmtNum(Math.abs(S.h) * n * 1000, 4)} J</p>` +
      `<p>ΔT = q / (m · c) = ${fmtNum(Math.abs(S.h) * n * 1000, 4)} J / (${fmtNum(V, kV)} g · 4,18 J/(g · K)) = ${fmtNum(Math.abs(S.h) * n * 1000 / (V * 4.18), 3)} K</p>` +
      `<p>${S.h < 0 ? 'Eksoterm – temperaturen stiger' : 'Endoterm – temperaturen synker'}: T = <b>${fmtNum(T1 - S.h * 1000 * n / (V * 4.18), 3)} °C</b></p>`
  });
}

function genEntalpi(level, opts) {
  if (level === 3 && Math.random() < 0.35) return genKalorimetri();
  const m = opts.method === 'begge' ? pick(['bind', 'dann']) : opts.method;
  return m === 'bind' ? genBond(level) : genForm(level);
}

function genBond(level) {
  const pickR = l => pick(BREACT.filter(r => r[2] === l));
  if (level <= 2) {
    const R = pickR(level), br = bondTot(R[0]), fo = bondTot(R[1]), a = bondSum(br), b = bondSum(fo), dH = a - b;
    return ENT({
      ex: true, prompt: eqB(R) + `Bruk bindingsentalpiene i tabellen og beregn ΔH for reaksjonen.` + bondTable(new Set([...Object.keys(br), ...Object.keys(fo)]), level === 2 ? 3 : 0),
      hint: BOND_HINT,
      solution: `<p>Bindinger som brytes: ${bondTerms(br)} = ${a} kJ</p><p>Bindinger som dannes: ${bondTerms(fo)} = ${b} kJ</p>` +
        `<p>ΔH = ${a} kJ − ${b} kJ = <b>${kJ(dH)} kJ</b></p>`
    }, dH);
  }
  const R = pick(BREACT), br = bondTot(R[0]), fo = bondTot(R[1]), a = bondSum(br), b = bondSum(fo), dH = a - b;
  if (Math.random() < 0.5) {
    const cands = R[0].filter(([, f]) => f !== 'O2');
    const [c, f] = pick(cands.length ? cands : R[0]), M = molarMass(f), k = 3, mm = genGiven(1, 100, k), n = mm / M, Q = dH * n / c;
    return ENT({
      ex: true, prompt: eqB(R) + `Bruk bindingsentalpiene i tabellen og beregn entalpiendringen når ${fmtNum(mm, k)} g ${RNAMES[f]} (${fmtF(f)}) reagerer.` +
        bondTable(new Set([...Object.keys(br), ...Object.keys(fo)]), 3),
      hint: 'Finn først ΔH for likningen slik den står. ' + `Den gjelder for ${c} mol ${fmtF(f)}. Finn n = m / M og skaler ΔH.`,
      solution: `<p>Brytes: ${bondTerms(br)} = ${a} kJ &nbsp;·&nbsp; Dannes: ${bondTerms(fo)} = ${b} kJ</p><p>ΔH (likningen) = ${kJ(dH)} kJ for ${c} mol ${fmtF(f)}</p>` +
        `<p>${mLine(f)}</p><p>n = ${fmtNum(mm, k)} g / ${fmt2(M)} g/mol = ${fmtNum(n, 4)} mol</p>` +
        `<p>ΔH = ${kJ(dH)} kJ · ${fmtNum(n, 4)} mol / ${c} mol = <b>${fmtNum(Q, kQ(Q))} kJ</b></p>`,
      answer: fmtNum(Q, kQ(Q)) + ' kJ', absTol: 0
    }, Q);
  }
  // Ukjent bindingsentalpi
  const bonds = [...new Set([...Object.keys(br), ...Object.keys(fo)])].filter(x => (br[x] || 0) !== (fo[x] || 0));
  const x = pick(bonds.filter(b => b !== 'C–H').length ? bonds.filter(b => b !== 'C–H') : bonds);
  const nr = br[x] || 0, np = fo[x] || 0, ka = bondSum(br, x), kb = bondSum(fo, x);
  const tbl = bondTable(new Set([...Object.keys(br), ...Object.keys(fo)].filter(b => b !== x)), 2);
  return ENT({
    prompt: eqB(R) + `Reaksjonen har ΔH = ${kJ(dH)} kJ. Bruk tabellen og beregn bindingsentalpien for ${x}-bindingen.` + tbl,
    unit: 'kJ/mol', hint: BOND_HINT + ` Sett bindingsentalpien for ${x} lik x og løs likningen.`,
    solution: `<p>ΔH = (brytes) − (dannes)</p><p>${kJ(dH)} = (${[bondTerms(br, x), nr ? nr + ' · x' : ''].filter(Boolean).join(' + ') || '0'}) − (${[bondTerms(fo, x), np ? np + ' · x' : ''].filter(Boolean).join(' + ') || '0'})</p>` +
      `<p>${kJ(dH)} = ${kJ(ka - kb)} ${nr - np > 0 ? '+' : '−'} ${Math.abs(nr - np)}x &nbsp;→&nbsp; x = <b>${BOND[x]} kJ/mol</b></p>`
  }, BOND[x]);
}

function genForm(level) {
  const pickR = l => pick(FREACT.filter(r => r[2] === l));
  const key = ([, f, st]) => f + '(' + st + ')';
  const val = sp => isEl(sp[1]) ? 0 : FH[key(sp)];
  const sumSide = side => side.reduce((s, sp) => s + sp[0] * val(sp), 0);
  const terms = side => side.map(sp => `${sp[0] > 1 ? sp[0] + ' · ' : ''}(${kJ(val(sp))})`).join(' + ');
  const rowsFor = (R, opt) => {
    const sp = [...R[0], ...R[1]].filter((x, i, a) => a.findIndex(y => key(y) === key(x)) === i);
    return sp.filter(x => (opt.els || !isEl(x[1])) && key(x) !== opt.skip).map(x => [fmtF(x[1]) + '(' + x[2] + ')', isEl(x[1]) ? '0' : kJ(FH[key(x)])]);
  };
  const extraRows = (R, n) => {
    const used = [...R[0], ...R[1]].map(key), others = Object.keys(FH).filter(k => !used.includes(k)), out = [];
    for (let i = 0; i < n; i++) { const k = others.splice(Math.floor(Math.random() * others.length), 1)[0]; out.push([fmtF(k.replace(/\(.\)$/, '')) + k.slice(-3), kJ(FH[k])]); }
    return out;
  };
  const tbl = rows => tableHTML(['Stoff', 'ΔfH° (kJ/mol)'], rows);
  if (level <= 2) {
    const R = pickR(level), p = sumSide(R[1]), r = sumSide(R[0]), dH = p - r;
    const rows = rowsFor(R, { els: level === 1 }).concat(level === 2 ? extraRows(R, 3) : []);
    return ENT({
      ex: true, prompt: eqF(R) + 'Bruk standard dannelsesentalpiene i tabellen og beregn ΔH for reaksjonen.' + tbl(rows),
      hint: FORM_HINT,
      solution: `<p>Σ produkter: ${terms(R[1])} = ${kJ(p)} kJ</p><p>Σ reaktanter: ${terms(R[0])} = ${kJ(r)} kJ</p>` +
        `<p>ΔH = ${kJ(p)} kJ − (${kJ(r)} kJ) = <b>${kJ(dH)} kJ</b></p>`
    }, dH);
  }
  const R = pick(FREACT), p = sumSide(R[1]), r = sumSide(R[0]), dH = p - r;
  if (Math.random() < 0.5) {
    const cands = R[0].filter(x => !isEl(x[1]));
    const [c, f] = pick(cands.length ? cands : R[0]), M = molarMass(f), k = 3, mm = genGiven(1, 100, k), n = mm / M, Q = dH * n / c;
    return ENT({
      ex: true, prompt: eqF(R) + `Bruk tabellen og beregn entalpiendringen når ${fmtNum(mm, k)} g ${RNAMES[f]} (${fmtF(f)}) reagerer.` + tbl(rowsFor(R, {}).concat(extraRows(R, 2))),
      hint: `Finn først ΔH for likningen slik den står. Den gjelder for ${c} mol ${fmtF(f)}. Finn n = m / M og skaler ΔH.`,
      solution: `<p>ΔH (likningen) = ${kJ(p)} − (${kJ(r)}) = ${kJ(dH)} kJ for ${c} mol ${fmtF(f)}</p>` +
        `<p>${mLine(f)}</p><p>n = ${fmtNum(mm, k)} g / ${fmt2(M)} g/mol = ${fmtNum(n, 4)} mol</p>` +
        `<p>ΔH = ${kJ(dH)} kJ · ${fmtNum(n, 4)} mol / ${c} mol = <b>${fmtNum(Q, kQ(Q))} kJ</b></p>`,
      answer: fmtNum(Q, kQ(Q)) + ' kJ', absTol: 0
    }, Q);
  }
  // Ukjent dannelsesentalpi
  const all = [...R[0].map(x => [...x, 'r']), ...R[1].map(x => [...x, 'p'])].filter(x => !isEl(x[1]));
  const X = pick(all), xk = key(X), xv = FH[xk];
  const ca = X[3] === 'p' ? X[0] : -X[0];
  const rest = dH - ca * xv;
  return ENT({
    prompt: eqF(R) + `Reaksjonen har ΔH = ${kJ(dH)} kJ. Bruk tabellen og beregn standard dannelsesentalpi for ${fmtF(X[1])}(${X[2]}).` + tbl(rowsFor(R, { skip: xk })),
    unit: 'kJ/mol', hint: FORM_HINT + ` Sett ΔfH° for ${fmtF(X[1])} lik x og løs likningen.`,
    solution: `<p>ΔH = Σ ΔfH°(produkter) − Σ ΔfH°(reaktanter), med x for ${fmtF(X[1])}(${X[2]})</p>` +
      `<p>${kJ(dH)} = ${kJ(rest)} ${ca > 0 ? '+' : '−'} ${Math.abs(ca)}x &nbsp;→&nbsp; x = <b>${kJ(xv)} kJ/mol</b></p>`
  }, xv);
}

/* =========================================================
   OMRÅDE: pH
   ========================================================= */
const H3O = 'H<sub>3</sub>O<sup>+</sup>', OHm = 'OH<sup>−</sup>';
const dfix = (x, d) => x.toFixed(d).replace('.', ',').replace('-', '−');
const lg = Math.log10;

/* pH-svar: sjekk med desimaler (antall desimaler = gjeldende siffer i konsentrasjonen) */
function pHTask({ prompt, val, dec, hint, solution, label = 'pH' }) {
  return {
    kind: 'number', prompt, unit: '', hint, solution, sigInfo: null, pHdec: dec,
    answerHTML: `${label} = ${dfix(val, dec)}`,
    check(inp) {
      const n = inp.trim().replace(/^p(H|OH)\s*=\s*/i, '');
      const p = parseNumber(n);
      if (!p) return { ok: false, noCount: true, msg: 'Klarte ikke å lese tallet. Skriv f.eks. 2,35' };
      const m = n.replace(',', '.').split(/[eE*x×·]/)[0];
      const decS = m.includes('.') ? m.split('.')[1].length : 0;
      const s = p.value;
      const near = Math.abs(s - val) <= Math.max(0.02, 0.5 * Math.pow(10, -decS) + 0.005);
      if (STRICT) {
        if (decS === dec && Math.abs(s - val) <= Math.pow(10, -dec) + 1e-9) return { ok: true };
        if (near && decS !== dec) return { ok: false, msg: `Verdien er riktig, men ${label} skal oppgis med ${dec} desimaler (like mange som gjeldende siffer i konsentrasjonen).` };
        return pHwrong(s, val, label);
      }
      if (near) return { ok: true, note: decS === dec ? '' : `Med riktig antall desimaler skrives svaret ${label} = ${dfix(val, dec)}.` };
      return pHwrong(s, val, label);
    }
  };
}
function pHwrong(s, val, label) {
  if (Math.abs(s - (14 - val)) <= 0.03) return { ok: false, msg: `Du har funnet ${label === 'pH' ? 'pOH' : 'pH'} – husk pH + pOH = 14,00.` };
  if (Math.abs(s + val) <= 0.03) return { ok: false, msg: 'Sjekk fortegnet: pH = −log[H₃O⁺].' };
  return { ok: false, msg: Math.abs(s - val) < 0.3 ? 'Nesten! Sjekk utregningen.' : 'Feil – prøv igjen.' };
}
/* Konsentrasjon med k gjeldende siffer, mellom 10^lo og 10^hi */
function genConc(k, lo, hi) {
  const e = lo + Math.floor(Math.random() * (hi - lo + 1));
  return roundSig(rnd(1, 9.9) * Math.pow(10, e), k);
}
const STRONG_A = [{f:'HCl', n:'saltsyre'}, {f:'HNO3', n:'salpetersyre'}, {f:'HBr', n:'hydrogenbromid'}];
const STRONG_B = [{f:'NaOH', n:'natriumhydroksid'}, {f:'KOH', n:'kaliumhydroksid'}, {f:'LiOH', n:'litiumhydroksid'}];
const WEAK_A = [{f:'CH3COOH', n:'eddiksyre', Ka:1.8e-5}, {f:'HCOOH', n:'maursyre', Ka:1.8e-4}, {f:'HCN', n:'hydrogencyanid', Ka:6.2e-10},
  {f:'HClO', n:'hypoklorsyre', Ka:4.0e-8}, {f:'C6H5COOH', n:'benzosyre', Ka:6.3e-5}, {f:'NH4^+', n:'ammoniumionet', Ka:5.6e-10}];
const WEAK_B = [{f:'NH3', n:'ammoniakk', Kb:1.8e-5}, {f:'CH3COO^-', n:'acetationet', Kb:5.8e-10}, {f:'CH3NH2', n:'metylamin', Kb:4.6e-4}];
const sci = (x, k = 2) => fmtNum(x, k);

/* ---- Byggeklosser ---- */
function tPHfromH(k) {
  const c = genConc(k, -5, -1), pH = -lg(c);
  return pHTask({ prompt: `En løsning har [${H3O}] = ${fmtNum(c, k)} mol/L. Hva er pH?`, val: pH, dec: k,
    hint: `pH = −log[${H3O}]`, solution: `<p>pH = −log(${fmtNum(c, k)}) = <b>${dfix(pH, k)}</b></p>` });
}
function tPHfromOH(k) {
  const c = genConc(k, -5, -1), pOH = -lg(c), pH = 14 - pOH;
  return pHTask({ prompt: `En løsning har [${OHm}] = ${fmtNum(c, k)} mol/L. Hva er pH?`, val: pH, dec: k,
    hint: `Finn pOH = −log[${OHm}], og bruk pH = 14,00 − pOH.`,
    solution: `<p>pOH = −log(${fmtNum(c, k)}) = ${dfix(pOH, k)}</p><p>pH = 14,00 − ${dfix(pOH, k)} = <b>${dfix(pH, k)}</b></p>` });
}
function tHfromPH() {
  const ph = Math.round(rnd(1, 6.5) * 100) / 100, H = Math.pow(10, -ph);
  return numTask({ prompt: `En løsning har pH = ${dfix(ph, 2)}. Hva er [${H3O}]?`, expected: H, sig: 2, unit: U.c,
    hint: `[${H3O}] = 10<sup>−pH</sup>. Antall gjeldende siffer i svaret = antall desimaler i pH.`,
    solution: `<p>[${H3O}] = 10<sup>−${dfix(ph, 2)}</sup> = <b>${sci(H, 2)} mol/L</b></p>` });
}
function tOHfromPH() {
  const ph = Math.round(rnd(8, 13) * 100) / 100, pOH = 14 - ph, OH = Math.pow(10, -pOH);
  return numTask({ prompt: `En løsning har pH = ${dfix(ph, 2)}. Hva er [${OHm}]?`, expected: OH, sig: 2, unit: U.c,
    hint: `Finn først pOH = 14,00 − pH. Deretter er [${OHm}] = 10<sup>−pOH</sup>.`,
    solution: `<p>pOH = 14,00 − ${dfix(ph, 2)} = ${dfix(pOH, 2)}</p><p>[${OHm}] = 10<sup>−${dfix(pOH, 2)}</sup> = <b>${sci(OH, 2)} mol/L</b></p>` });
}
function tKw(k) {
  const toH = Math.random() < 0.5, c = genConc(k, -6, -1), r = 1.0e-14 / c;
  return numTask({ prompt: `En løsning har [${toH ? OHm : H3O}] = ${fmtNum(c, k)} mol/L. Hva er [${toH ? H3O : OHm}]?`,
    expected: r, sig: Math.min(k, 2), unit: U.c,
    hint: `I vann ved 25 °C er [${H3O}] · [${OHm}] = K<sub>w</sub> = 1,0 · 10<sup>−14</sup>.`,
    solution: `<p>[${toH ? H3O : OHm}] = K<sub>w</sub> / [${toH ? OHm : H3O}] = 1,0 · 10<sup>−14</sup> / ${fmtNum(c, k)} = <b>${sci(r, Math.min(k, 2))} mol/L</b></p>` });
}

/* ---- pH, Kjemi 1 ---- */
function genPH(level) {
  const k = pick([2, 2, 3]);
  if (level === 1) return pick([tPHfromH, tPHfromOH, tHfromPH, tOHfromPH, tKw])(k);
  if (level === 2) {
    const type = pick(['acid', 'base', 'dibase', 'mass', 'cFromPH']);
    if (type === 'acid') {
      const A = pick(STRONG_A), c = genConc(k, -4, -1), pH = -lg(c);
      return pHTask({
        prompt: `En løsning av ${A.n} (${fmtF(A.f)}) har konsentrasjon ${fmtNum(c, k)} mol/L. Hva er pH?`,
        val: pH, dec: k, hint: `${fmtF(A.f)} er en sterk syre og protolyseres fullstendig, så [${H3O}] = c(${fmtF(A.f)}). Bruk pH = −log[${H3O}].`,
        solution: `<p>Sterk syre: [${H3O}] = ${fmtNum(c, k)} mol/L</p><p>pH = −log(${fmtNum(c, k)}) = <b>${dfix(pH, k)}</b></p>`
      });
    }
    if (type === 'base') {
      const B = pick(STRONG_B), c = genConc(k, -4, -1), pOH = -lg(c), pH = 14 - pOH;
      return pHTask({
        prompt: `En løsning av ${B.n} (${fmtF(B.f)}) har konsentrasjon ${fmtNum(c, k)} mol/L. Hva er pH?`,
        val: pH, dec: k, hint: `${fmtF(B.f)} er en sterk base, så [${OHm}] = c(${fmtF(B.f)}). Finn pOH = −log[${OHm}], og bruk pH = 14,00 − pOH.`,
        solution: `<p>[${OHm}] = ${fmtNum(c, k)} mol/L</p><p>pOH = −log(${fmtNum(c, k)}) = ${dfix(pOH, k)}</p><p>pH = 14,00 − ${dfix(pOH, k)} = <b>${dfix(pH, k)}</b></p>`
      });
    }
    if (type === 'dibase') {
      const B = pick([{f:'Ba(OH)2', n:'bariumhydroksid'}, {f:'Ca(OH)2', n:'kalsiumhydroksid'}]);
      const c = genConc(k, -4, -2), OH = 2 * c, pOH = -lg(OH), pH = 14 - pOH;
      return pHTask({
        prompt: `En løsning av ${B.n} (${fmtF(B.f)}) har konsentrasjon ${fmtNum(c, k)} mol/L. Hva er pH?`,
        val: pH, dec: k, hint: `Hver ${fmtF(B.f)} gir to ${OHm}-ioner, så [${OHm}] = 2 · c. Finn pOH og deretter pH = 14,00 − pOH.`,
        solution: `<p>[${OHm}] = 2 · ${fmtNum(c, k)} mol/L = ${fmtNum(OH, k)} mol/L</p><p>pOH = −log(${fmtNum(OH, k)}) = ${dfix(pOH, k)}</p><p>pH = 14,00 − ${dfix(pOH, k)} = <b>${dfix(pH, k)}</b></p>`
      });
    }
    if (type === 'mass') {
      const B = pick(STRONG_B), M = molarMass(B.f), kk = 3;
      let m, V, c; do { m = genGiven(0.05, 5, kk); V = pick([100, 250, 500]); c = m / M / (V / 1000); } while (c > 0.5 || c < 1e-4);
      const pOH = -lg(c), pH = 14 - pOH;
      return pHTask({
        prompt: `${fmtNum(m, kk)} g ${B.n} (${fmtF(B.f)}) løses i vann til ${fmtNum(V, 4)} mL løsning. Hva er pH?`,
        val: pH, dec: kk, hint: `Finn n = m / M og c = n / V. Sterk base: [${OHm}] = c. Finn pOH, og så pH = 14,00 − pOH.`,
        solution: `<p>${mLine(B.f)}</p><p>n = ${fmtNum(m, kk)} g / ${fmt2(M)} g/mol = ${fmtNum(m / M, 4)} mol</p>` +
          `<p>[${OHm}] = ${fmtNum(m / M, 4)} mol / ${fmtNum(V / 1000, 4)} L = ${fmtNum(c, 4)} mol/L</p>` +
          `<p>pOH = ${dfix(pOH, kk)} &nbsp;→&nbsp; pH = 14,00 − ${dfix(pOH, kk)} = <b>${dfix(pH, kk)}</b></p>`
      });
    }
    const A = pick(STRONG_A), ph = Math.round(rnd(0.8, 4.5) * 100) / 100, c = Math.pow(10, -ph);
    return numTask({
      prompt: `En løsning av ${A.n} (${fmtF(A.f)}) har pH = ${dfix(ph, 2)}. Hva er konsentrasjonen av ${fmtF(A.f)}?`,
      expected: c, sig: 2, unit: U.c,
      hint: `Sterk syre: c(${fmtF(A.f)}) = [${H3O}] = 10<sup>−pH</sup>.`,
      solution: `<p>c = [${H3O}] = 10<sup>−${dfix(ph, 2)}</sup> = <b>${sci(c, 2)} mol/L</b></p>`
    });
  }
  // Nivå 3: blandinger og fortynninger
  const type = pick(['mix', 'mix', 'diluteA', 'diluteB', 'toPH']);
  if (type === 'mix') {
    const A = pick(STRONG_A), B = pick(STRONG_B);
    let ca, cb, Va, Vb, na, nb; do {
      ca = roundSig(rnd(0.05, 0.5), 3); cb = roundSig(rnd(0.05, 0.5), 3); Va = pick([10, 20, 25, 50]); Vb = pick([10, 20, 25, 50]);
      na = ca * Va / 1000; nb = cb * Vb / 1000;
    } while (Math.abs(na - nb) / Math.max(na, nb) < 0.1);
    const ex = Math.abs(na - nb), Vt = (Va + Vb) / 1000, conc = ex / Vt, acid = na > nb;
    const pH = acid ? -lg(conc) : 14 + lg(conc);
    return pHTask({
      prompt: `${Va},00 mL ${fmtNum(ca, 3)} mol/L ${A.n} (${fmtF(A.f)}) blandes med ${Vb},00 mL ${fmtNum(cb, 3)} mol/L ${B.n} (${fmtF(B.f)}). Hva er pH i blandingen?`,
      val: pH, dec: 2, hint: `${H3O} og ${OHm} nøytraliserer hverandre 1 : 1. Finn stoffmengden av det som er i overskudd, og del på totalvolumet.`,
      solution: `<p>n(${H3O}) = ${fmtNum(ca, 3)} · ${fmtNum(Va / 1000, 4)} = ${fmtNum(na, 4)} mol &nbsp;·&nbsp; n(${OHm}) = ${fmtNum(cb, 3)} · ${fmtNum(Vb / 1000, 4)} = ${fmtNum(nb, 4)} mol</p>` +
        `<p>Overskudd av ${acid ? H3O : OHm}: ${fmtNum(ex, 4)} mol i ${fmtNum(Vt, 4)} L → ${fmtNum(conc, 4)} mol/L</p>` +
        (acid ? `<p>pH = −log(${fmtNum(conc, 4)}) = <b>${dfix(pH, 2)}</b></p>` : `<p>pOH = ${dfix(-lg(conc), 2)} → pH = 14,00 − ${dfix(-lg(conc), 2)} = <b>${dfix(pH, 2)}</b></p>`)
    });
  }
  if (type === 'diluteA' || type === 'diluteB') {
    const isA = type === 'diluteA', X = pick(isA ? STRONG_A : STRONG_B), kk = 3, c1 = genConc(kk, -2, -1);
    const pv = pick([1, 2, 5, 10, 25]), f = pick([100, 250, 500].filter(x => x > pv * 2)), c2 = c1 * pv / f;
    const pH = isA ? -lg(c2) : 14 + lg(c2);
    return pHTask({
      prompt: `${fmtNum(pv, String(pv).length + 2)} mL ${X.n} (${fmtF(X.f)}) med konsentrasjon ${fmtNum(c1, kk)} mol/L fortynnes til ${fmtNum(f, String(f).length + 1)} mL. Hva er pH i den fortynnede løsningen?`,
      val: pH, dec: kk, hint: `Finn den nye konsentrasjonen med c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub>. ` + (isA ? `Sterk syre: [${H3O}] = c<sub>2</sub>.` : `Sterk base: [${OHm}] = c<sub>2</sub>. Finn pOH og så pH.`),
      solution: `<p>c<sub>2</sub> = ${fmtNum(c1, kk)} mol/L · ${pv} mL / ${f} mL = ${fmtNum(c2, 4)} mol/L</p>` +
        (isA ? `<p>pH = −log(${fmtNum(c2, 4)}) = <b>${dfix(pH, kk)}</b></p>` : `<p>pOH = −log(${fmtNum(c2, 4)}) = ${dfix(-lg(c2), kk)} → pH = 14,00 − ${dfix(-lg(c2), kk)} = <b>${dfix(pH, kk)}</b></p>`)
    });
  }
  // Fortynn til ønsket pH
  const A = pick(STRONG_A), kk = 3, c1 = genConc(kk, -2, -1), pv = pick([5, 10, 25]);
  let ph, V2; do { ph = Math.round(rnd(1.5, 4) * 100) / 100; V2 = c1 * pv / Math.pow(10, -ph); } while (V2 < pv * 2 || V2 > 990);
  return numTask({
    prompt: `Du har ${fmtNum(pv, String(pv).length + 2)} mL ${A.n} (${fmtF(A.f)}) med konsentrasjon ${fmtNum(c1, kk)} mol/L. Til hvilket totalvolum må den fortynnes for at pH skal bli ${dfix(ph, 2)}?`,
    expected: V2, sig: 2, unit: U.mL,
    hint: `Finn konsentrasjonen du trenger: c<sub>2</sub> = [${H3O}] = 10<sup>−pH</sup>. Bruk så c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub>.`,
    solution: `<p>c<sub>2</sub> = 10<sup>−${dfix(ph, 2)}</sup> = ${sci(Math.pow(10, -ph), 3)} mol/L</p>` +
      `<p>V<sub>2</sub> = c<sub>1</sub>V<sub>1</sub> / c<sub>2</sub> = ${fmtNum(c1, kk)} · ${pv} mL / ${sci(Math.pow(10, -ph), 3)} = <b>${fmtNum(V2, 2)} mL</b></p>`
  });
}

/* ---- pH, Kjemi 2: svake syrer og baser, buffer ---- */
function genPH2(level) {
  if (level === 1) {
    let A, c, k; do { A = pick(WEAK_A); k = pick([2, 3]); c = genConc(k, -3, -1); } while (c / A.Ka < 500);
    const H = Math.sqrt(A.Ka * c), pH = -lg(H), d = Math.min(k, 2);
    return pHTask({
      prompt: `En løsning av ${A.n} (${fmtF(A.f)}) har konsentrasjon ${fmtNum(c, k)} mol/L. K<sub>a</sub> = ${sci(A.Ka)}. Hva er pH?`,
      val: pH, dec: d, hint: `Svak syre: [${H3O}] = √(K<sub>a</sub> · c). Tilnærmingen gjelder fordi syren protolyseres lite.`,
      solution: `<p>[${H3O}] = √(K<sub>a</sub> · c) = √(${sci(A.Ka)} · ${fmtNum(c, k)}) = ${sci(H, 3)} mol/L</p><p>pH = −log(${sci(H, 3)}) = <b>${dfix(pH, d)}</b></p>`
    });
  }
  if (level === 2) {
    if (Math.random() < 0.6) {
      let B, c, k; do { B = pick(WEAK_B); k = pick([2, 3]); c = genConc(k, -3, -1); } while (c / B.Kb < 500);
      const OH = Math.sqrt(B.Kb * c), pOH = -lg(OH), pH = 14 - pOH;
      return pHTask({
        prompt: `En løsning av ${B.n} (${fmtF(B.f)}) har konsentrasjon ${fmtNum(c, k)} mol/L. K<sub>b</sub> = ${sci(B.Kb)}. Hva er pH?`,
        val: pH, dec: 2, hint: `Svak base: [${OHm}] = √(K<sub>b</sub> · c). Finn pOH, og så pH = 14,00 − pOH.`,
        solution: `<p>[${OHm}] = √(${sci(B.Kb)} · ${fmtNum(c, k)}) = ${sci(OH, 3)} mol/L</p><p>pOH = ${dfix(pOH, 2)} &nbsp;→&nbsp; pH = 14,00 − ${dfix(pOH, 2)} = <b>${dfix(pH, 2)}</b></p>`
      });
    }
    let A, c, k; do { A = pick(WEAK_A.filter(x => x.Ka > 1e-8)); k = 3; c = genConc(k, -2, -1); } while (c / A.Ka < 200);
    const ph = Math.round(-lg(Math.sqrt(A.Ka * c)) * 100) / 100, H = Math.pow(10, -ph), Ka = H * H / c;
    return numTask({
      prompt: `En ${fmtNum(c, k)} mol/L løsning av ${A.n} (${fmtF(A.f)}) har pH = ${dfix(ph, 2)}. Beregn syrekonstanten K<sub>a</sub>.`,
      expected: Ka, sig: 2, unit: '', sigCheck: false, tol: 0.05, answer: sci(Ka, 2),
      hint: `Finn [${H3O}] = 10<sup>−pH</sup>. For en svak syre er [A<sup>−</sup>] = [${H3O}], så K<sub>a</sub> ≈ [${H3O}]<sup>2</sup> / c.`,
      solution: `<p>[${H3O}] = 10<sup>−${dfix(ph, 2)}</sup> = ${sci(H, 3)} mol/L</p><p>K<sub>a</sub> ≈ (${sci(H, 3)})<sup>2</sup> / ${fmtNum(c, k)} = <b>${sci(Ka, 2)}</b></p>`
    });
  }
  // Nivå 3: omvendte beregninger og protolysegrad
  const typ = pick(['Kb', 'c', 'alfa']);
  if (typ === 'Kb') {
    let B, c, k = 3; do { B = pick(WEAK_B.filter(x => x.Kb > 1e-8)); c = genConc(k, -2, -1); } while (c / B.Kb < 200);
    const ph = Math.round((14 + lg(Math.sqrt(B.Kb * c))) * 100) / 100, pOH = 14 - ph, OH = Math.pow(10, -pOH), Kb = OH * OH / c;
    return numTask({
      prompt: `En ${fmtNum(c, k)} mol/L løsning av ${B.n} (${fmtF(B.f)}) har pH = ${dfix(ph, 2)}. Beregn basekonstanten K<sub>b</sub>.`,
      expected: Kb, sig: 2, unit: '', sigCheck: false, tol: 0.05, answer: sci(Kb, 2),
      hint: `Finn pOH = 14,00 − pH og [${OHm}] = 10<sup>−pOH</sup>. For en svak base er [HB<sup>+</sup>] = [${OHm}], så K<sub>b</sub> ≈ [${OHm}]<sup>2</sup> / c.`,
      solution: `<p>pOH = 14,00 − ${dfix(ph, 2)} = ${dfix(pOH, 2)} &nbsp;→&nbsp; [${OHm}] = 10<sup>−${dfix(pOH, 2)}</sup> = ${sci(OH, 3)} mol/L</p><p>K<sub>b</sub> ≈ (${sci(OH, 3)})<sup>2</sup> / ${fmtNum(c, k)} = <b>${sci(Kb, 2)}</b></p>`
    });
  }
  if (typ === 'c') {
    const A = pick(WEAK_A.filter(x => x.Ka > 1e-8 && x.f !== 'NH4^+'));
    let ph, c; do { ph = Math.round(rnd(2.3, 3.6) * 100) / 100; c = Math.pow(10, -2 * ph) / A.Ka; } while (c > 2 || c < 0.005 || c / A.Ka < 100);
    const H = Math.pow(10, -ph);
    return numTask({
      prompt: `Hvilken konsentrasjon av ${A.n} (${fmtF(A.f)}) gir en løsning med pH = ${dfix(ph, 2)}? K<sub>a</sub> = ${sci(A.Ka)}.`,
      expected: c, sig: 2, unit: U.c, sigCheck: false, tol: 0.05,
      hint: `Finn [${H3O}] = 10<sup>−pH</sup>. Fra K<sub>a</sub> ≈ [${H3O}]<sup>2</sup> / c får du c = [${H3O}]<sup>2</sup> / K<sub>a</sub>.`,
      solution: `<p>[${H3O}] = 10<sup>−${dfix(ph, 2)}</sup> = ${sci(H, 3)} mol/L</p><p>c = [${H3O}]<sup>2</sup> / K<sub>a</sub> = (${sci(H, 3)})<sup>2</sup> / ${sci(A.Ka)} = <b>${fmtNum(c, 2)} mol/L</b></p>`
    });
  }
  const acid = Math.random() < 0.6;
  const X = acid ? pick(WEAK_A) : pick(WEAK_B.filter(x => x.Kb > 1e-8)), K = acid ? X.Ka : X.Kb;
  let c, k; do { k = pick([2, 3]); c = genConc(k, -3, -1); } while (c / K < 100);
  const y = Math.sqrt(K * c), alfa = 100 * y / c;
  return numTask({
    prompt: `Hvor mange prosent av ${acid ? 'syren' : 'basen'} er protolysert i en ${fmtNum(c, k)} mol/L løsning av ${X.n} (${fmtF(X.f)})? K<sub>${acid ? 'a' : 'b'}</sub> = ${sci(K)}.`,
    expected: alfa, sig: 2, unit: '%', sigCheck: false, tol: 0.05,
    hint: `Finn ${acid ? `[${H3O}] = √(K<sub>a</sub> · c)` : `[${OHm}] = √(K<sub>b</sub> · c)`}. Protolysegraden er ${acid ? `[${H3O}]` : `[${OHm}]`} / c · 100 %.`,
    solution: `<p>${acid ? `[${H3O}]` : `[${OHm}]`} = √(${sci(K)} · ${fmtNum(c, k)}) = ${sci(y, 3)} mol/L</p><p>Protolysegrad = ${sci(y, 3)} / ${fmtNum(c, k)} · 100 % = <b>${fmtNum(alfa, 2)} %</b></p>`
  });
}

/* =========================================================
   OMRÅDE: Organiske stoffer (Kjemi 1)
   Molekylmodell: rett kjede (eller ring) C1..Cn med
   - mb: {p, o}  dobbel-/trippelbinding mellom Cp og Cp+1
   - fg: posisjon for -ol, -on, -amin (al/syre/ester sitter på C1)
   - subs: [{p, t}]  t = Me, Et, F, Cl, Br, I
   - r: alkylgruppe i ester, geo: 'cis' | 'trans'
   ========================================================= */
const STEM = ['', 'met', 'et', 'prop', 'but', 'pent', 'heks', 'hept', 'okt', 'non', 'dek'];
const ALKYL = ['', 'metyl', 'etyl', 'propyl', 'butyl'];
const ALKOKSY = ['', 'metoksy', 'etoksy', 'propoksy', 'butoksy'];
const SUBN = { Me: 'metyl', Et: 'etyl', F: 'fluor', Cl: 'klor', Br: 'brom', I: 'jod' };
const MULT = ['', '', 'di', 'tri', 'tetra'];
const HALO = ['F', 'Cl', 'Br', 'I'];
const ORG_TRIV = { etansyre: ['eddiksyre'], metansyre: ['maursyre'], propanon: ['aceton'], etanal: ['acetaldehyd'],
  metanal: ['formaldehyd'], eten: ['etylen'], etyn: ['acetylen'] };
const cmpArr = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i] === undefined) return -1; if (b[i] === undefined) return 1; if (a[i] !== b[i]) return a[i] - b[i]; } return 0; };

/* Valens og regler for gyldig molekyl */
function orgValid(m) {
  const n = m.n;
  if (m.ring) {
    if (n < 3 || n > 8 || m.mb || m.fg || ['al', 'syre', 'ester', 'eter'].includes(m.cls)) return false;
    const cnt = {}; m.subs.forEach(s => cnt[s.p] = (cnt[s.p] || 0) + 1);
    return Object.values(cnt).every(c => c <= 2) && m.subs.every(s => s.p >= 1 && s.p <= n);
  }
  if (n < 1 || n > 10) return false;
  if (m.cls === 'eter') return m.r >= 1 && m.r <= n && n <= 4 && !m.subs.length && !m.mb && !m.fg;
  const bo = i => (m.mb && m.mb.p === i ? m.mb.o : 1);             // binding mellom Ci og Ci+1
  for (let i = 1; i <= n; i++) {
    let used = (i > 1 ? bo(i - 1) : 0) + (i < n ? bo(i) : 0);
    const subsHere = m.subs.filter(s => s.p === i);
    used += subsHere.length;
    if (m.fg === i) used += m.cls === 'on' ? 2 : 1;
    if (i === 1 && m.cls === 'al') used += 2;
    if (i === 1 && (m.cls === 'syre' || m.cls === 'ester')) used += 3;
    if (used > 4) return false;
    if (subsHere.length > ((i === 1 || i === n) ? 1 : 2)) return false;
    if (i === 1 && ['al', 'syre', 'ester'].includes(m.cls) && subsHere.length) return false;
    if (m.cls === 'on' && m.fg === i && subsHere.length) return false;
    if (m.fg === i && subsHere.some(s => HALO.includes(s.t))) return false;
    if (m.mb && m.mb.o === 3 && (i === m.mb.p || i === m.mb.p + 1) && subsHere.length) return false;
  }
  if (m.mb && (m.mb.p < 1 || m.mb.p >= n)) return false;
  if (m.cls === 'on' && (m.fg < 2 || m.fg > n - 1)) return false;
  if (['ol', 'amin'].includes(m.cls) && (m.fg < 1 || m.fg > n)) return false;
  for (const s of m.subs) {
    if (s.p < 1 || s.p > n) return false;
    const L = s.t === 'Me' ? 1 : s.t === 'Et' ? 2 : 0;
    if (!L) continue;
    const left = s.p - 1, right = n - s.p;
    if (left < L || right < L) return false;
    // etyl med en arm på nøyaktig 2: ingen andre substituenter på den armen
    if (L === 2) {
      if (left === 2 && m.subs.some(o => o !== s && o.p < s.p)) return false;
      if (right === 2 && m.subs.some(o => o !== s && o.p > s.p)) return false;
    }
  }
  if (m.geo) {
    if (!m.mb || m.mb.o !== 2 || m.mb.p < 2 || m.mb.p + 1 > n - 1 || m.subs.length || m.fg) return false;
  }
  return true;
}

/* Nummerering: velg retning (eller startatom i ring) etter IUPAC-reglene */
function orgNumber(m) {
  const n = m.n, maps = [];
  if (m.ring) {
    for (let s = 1; s <= n; s++) for (const d of [1, -1]) maps.push(p => ((d * (p - s)) % n + n) % n + 1);
  } else {
    maps.push(p => p);
    if (!['al', 'syre', 'ester', 'eter'].includes(m.cls)) maps.push(p => n + 1 - p);
  }
  let best = null;
  for (const f of maps) {
    const fgL = m.fg ? [f(m.fg)] : [];
    const mbL = m.mb ? [Math.min(f(m.mb.p), f(m.mb.p + 1))] : [];
    const subL = m.subs.map(s => f(s.p)).sort((a, b) => a - b);
    const alpha = m.subs.map(s => ({ nm: SUBN[s.t], l: f(s.p) })).sort((a, b) => a.nm.localeCompare(b.nm, 'no') || a.l - b.l).map(x => x.l);
    const key = [fgL, mbL, subL, alpha];
    if (!best || key.reduce((c, k, i) => c || cmpArr(k, best.key[i]), 0) < 0) best = { key, f };
  }
  return best.f;
}

function orgName(m) {
  const f = orgNumber(m), n = m.n;
  // Prefikser
  const groups = {};
  m.subs.forEach(s => { (groups[SUBN[s.t]] = groups[SUBN[s.t]] || []).push(f(s.p)); });
  const names = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'no'));
  const noLoc = (m.ring && m.subs.length === 1) ||
    (!m.ring && m.cls === 'alkan' && (m.n === 1 || (m.n === 2 && m.subs.length === 1)));   // klormetan, brometan
  const mkPrefix = nl => names.map(nm => {
    const l = groups[nm].sort((a, b) => a - b);
    return (nl ? '' : l.join(',') + '-') + MULT[l.length] + nm;
  }).join('-');
  const prefix = mkPrefix(noLoc);
  const stem = (m.ring ? 'syklo' : '') + STEM[n];
  // Lokant for hovedgruppe / multippelbinding
  let loc = null, core, coreNoLoc, omit = false;
  const plain = !m.subs.length;
  if (m.cls === 'alken' || m.cls === 'alkyn') {
    const suf = m.cls === 'alken' ? 'en' : 'yn';
    loc = Math.min(f(m.mb.p), f(m.mb.p + 1)); omit = n <= 3 && plain;
    core = l => `${stem}-${l}-${suf}`; coreNoLoc = stem + suf;
  } else if (m.cls === 'ol' || m.cls === 'on' || m.cls === 'amin') {
    const suf = { ol: 'ol', on: 'on', amin: 'amin' }[m.cls];
    loc = f(m.fg); omit = plain && ((m.cls === 'on' && n <= 4) || (m.cls !== 'on' && n <= 2));
    core = l => `${stem}an-${l}-${suf}`; coreNoLoc = stem + 'an' + suf;
  } else if (m.cls === 'al') core = null, coreNoLoc = stem + 'anal';
  else if (m.cls === 'syre') core = null, coreNoLoc = stem + 'ansyre';
  else if (m.cls === 'ester') core = null, coreNoLoc = ALKYL[m.r] + stem + 'anat';
  else if (m.cls === 'eter') core = null, coreNoLoc = (n > 2 ? '1-' : '') + ALKOKSY[m.r] + stem + 'an';
  else core = null, coreNoLoc = stem + 'an';

  const join = (pre, body) => pre ? pre + body : body;
  let main, alts = [];
  if (loc !== null) {
    const modern = join(prefix, core(loc)), old = (prefix ? prefix + '-' : '') + loc + '-' + coreNoLoc;
    main = omit ? coreNoLoc : modern;
    alts.push(modern, old);
    if (omit) alts.push(coreNoLoc);
  } else {
    main = join(prefix, coreNoLoc); alts.push(main);
  }
  if (m.cls === 'amin' && plain && f(m.fg) === 1 && n <= 4) alts.push(ALKYL[n] + 'amin');
  if (m.cls === 'ester') {
    alts.push(ALKYL[m.r] + stem + 'anoat', stem + 'ansyre' + ALKYL[m.r] + 'ester');
    if (n === 2) alts.push('eddiksyre' + ALKYL[m.r] + 'ester');
    if (n === 1) alts.push('maursyre' + ALKYL[m.r] + 'ester');
  }
  if (m.cls === 'eter') {
    alts.push(ALKOKSY[m.r] + stem + 'an');
    alts.push(m.r === n ? 'di' + ALKYL[n] + 'eter' : [ALKYL[m.r], ALKYL[n]].sort((a, b) => a.localeCompare(b, 'no')).join('') + 'eter');
    if (m.r === n) alts.push(ALKYL[n] + ALKYL[n] + 'eter');
  }
  if (noLoc && !m.ring) alts.push(join(mkPrefix(false), coreNoLoc));
  if (ORG_TRIV[main]) alts.push(...ORG_TRIV[main]);
  alts.slice().forEach(a => { if (a.includes('jod')) alts.push(a.replace(/jod/g, 'iod')); });
  if (m.geo) {
    const g = m.geo, z = g === 'cis' ? 'z' : 'e';
    const base = alts.slice();
    main = g + '-' + main;
    alts = [];
    base.forEach(a => alts.push(g + '-' + a, g + a, '(' + z + ')-' + a, z + '-' + a));
  }
  return { name: main, alts: [...new Set([main, ...alts])] };
}

/* ---------- Tegning ---------- */
const SVGNS = 'http://www.w3.org/2000/svg';
function svgWrap(atoms, bonds, opt = {}) {
  const pad = 26;
  const xs = atoms.map(a => a.x), ys = atoms.map(a => a.y);
  const minX = Math.min(...xs) - pad, maxX = Math.max(...xs) + pad, minY = Math.min(...ys) - pad, maxY = Math.max(...ys) + pad;
  const W = maxX - minX, H = maxY - minY;
  const X = x => (x - minX).toFixed(1), Y = y => (maxY - y).toFixed(1);   // y opp i modellen
  let out = '';
  for (const b of bonds) {
    const A = atoms[b.a], B = atoms[b.b];
    let dx = B.x - A.x, dy = B.y - A.y; const len = Math.hypot(dx, dy); dx /= len; dy /= len;
    const sa = A.label ? (opt.shrink || 9) : 0, sb = B.label ? (opt.shrink || 9) : 0;
    const ax = A.x + dx * sa, ay = A.y + dy * sa, bx = B.x - dx * sb, by = B.y - dy * sb;
    const nx = -dy, ny = dx;
    const line = (o, t = 0) => `<line x1="${X(ax + nx * o + dx * t)}" y1="${Y(ay + ny * o + dy * t)}" x2="${X(bx + nx * o - dx * t)}" y2="${Y(by + ny * o - dy * t)}"/>`;
    if (b.o === 1) out += line(0);
    else if (b.o === 2) {
      if (b.side) { const s = b.side; out += line(0) + line(5 * s, 5); }
      else out += line(2.6) + line(-2.6);
    } else out += line(0) + line(4.5) + line(-4.5);
  }
  let labels = '';
  for (const a of atoms) if (a.label) labels += `<text x="${X(a.x)}" y="${Y(a.y)}">${a.label}</text>`;
  return `<svg xmlns="${SVGNS}" viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" width="${W.toFixed(0)}" height="${H.toFixed(0)}" class="mol">` +
    `<g stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${out}</g>` +
    `<g fill="currentColor" font-size="${opt.fs || 16}" text-anchor="middle" dominant-baseline="central" font-family="inherit">${labels}</g></svg>`;
}
const SUBLABEL = { F: 'F', Cl: 'Cl', Br: 'Br', I: 'I' };

/* Skjelettformel */
function drawSkeletal(m) {
  const L = 38, atoms = [], bonds = [];
  const rad = d => d * Math.PI / 180;
  // Ryggrad
  let bb = [];   // {idx (atomindeks), c (karbonnummer eller null)}
  if (m.ring) {
    const R = L / (2 * Math.sin(Math.PI / m.n));
    for (let i = 0; i < m.n; i++) { const a = rad(90 + 360 * i / m.n); atoms.push({ x: R * Math.cos(a), y: R * Math.sin(a) }); bb.push({ idx: i, c: i + 1 }); }
    for (let i = 0; i < m.n; i++) bonds.push({ a: i, b: (i + 1) % m.n, o: 1 });
  } else {
    // ester: syrekjeden baklengs (Cn..C1), så O, så alkylgruppen
    const seq = [];
    if (m.cls === 'ester' || m.cls === 'eter') { for (let i = m.n; i >= 1; i--) seq.push({ c: i }); seq.push({ el: 'O' }); for (let j = 0; j < m.r; j++) seq.push({ alk: true }); }
    else for (let i = 1; i <= m.n; i++) seq.push({ c: i });
    const k = seq.length;
    const order = (i) => {   // binding mellom seq[i] og seq[i+1]
      const a = seq[i].c, b = seq[i + 1].c;
      if (m.mb && a && b && Math.min(a, b) === m.mb.p) return m.mb.o;
      return 1;
    };
    const dirs = []; for (let i = 0; i < k - 1; i++) dirs.push(i % 2 ? -30 : 30);
    for (let i = 0; i < k - 1; i++) if (order(i) === 3) { dirs[i] = 0; if (i > 0) dirs[i - 1] = 0; if (i < k - 2) dirs[i + 1] = 0; }
    let x = 0, y = 0;
    for (let i = 0; i < k; i++) {
      atoms.push({ x, y, label: seq[i].el || null }); bb.push({ idx: i, c: seq[i].c || null });
      if (i < k - 1) { x += L * Math.cos(rad(dirs[i])); y += L * Math.sin(rad(dirs[i])); }
    }
    for (let i = 0; i < k - 1; i++) bonds.push({ a: i, b: i + 1, o: order(i) });
    if (k === 1) {}
    // cis: speil alt etter dobbeltbindingen om bindingsaksen
    if (m.geo === 'cis') {
      const ia = m.mb.p - 1, ib = m.mb.p, A = atoms[ia], B = atoms[ib];
      const ux = (B.x - A.x), uy = (B.y - A.y), ul = Math.hypot(ux, uy), ex = ux / ul, ey = uy / ul;
      for (let i = ib + 1; i < k; i++) {
        const px = atoms[i].x - A.x, py = atoms[i].y - A.y, d = px * ex + py * ey;
        atoms[i].x = A.x + 2 * d * ex - px; atoms[i].y = A.y + 2 * d * ey - py;
      }
    }
  }
  // Retning for substituenter ut fra et ryggradsatom
  const nb = i => bonds.filter(b => b.a === i || b.b === i).map(b => b.a === i ? b.b : b.a);
  const outDirs = (i, count) => {
    const A = atoms[i], ns = nb(i);
    if (ns.length === 1) {
      const B = atoms[ns[0]], a0 = Math.atan2(B.y - A.y, B.x - A.x) * 180 / Math.PI;
      if (count === 1) { const c1 = a0 + 120, c2 = a0 - 120; return [Math.abs(Math.sin(rad(c1))) >= Math.abs(Math.sin(rad(c2))) && Math.cos(rad(c1)) <= 0.01 ? c1 : c2]; }
      return [a0 + 120, a0 - 120];
    }
    let vx = 0, vy = 0; ns.forEach(j => { const dx = atoms[j].x - A.x, dy = atoms[j].y - A.y, l = Math.hypot(dx, dy); vx -= dx / l; vy -= dy / l; });
    if (Math.hypot(vx, vy) < 1e-6) { vx = 0; vy = 1; }
    const a = Math.atan2(vy, vx) * 180 / Math.PI;
    return count === 1 ? [a] : [a + 35, a - 35];
  };
  const add = (x, y, label) => { atoms.push({ x, y, label }); return atoms.length - 1; };
  const place = (i, ang, len = L) => [atoms[i].x + len * Math.cos(rad(ang)), atoms[i].y + len * Math.sin(rad(ang))];
  // Samle det som skal henge på hvert ryggradsatom
  const hang = {};
  const push = (c, item) => { const e = bb.find(b => b.c === c); (hang[e.idx] = hang[e.idx] || []).push(item); };
  m.subs.forEach(s => push(s.p, s.t));
  if (m.cls === 'ol') push(m.fg, 'OH');
  if (m.cls === 'amin') push(m.fg, 'NH2');
  if (m.cls === 'on') push(m.fg, '=O');
  if (m.cls === 'al') push(1, '=O');
  if (m.cls === 'syre') { push(1, '=O'); push(1, 'OH'); }
  if (m.cls === 'ester') push(1, '=O');
  for (const key in hang) {
    const i = +key, items = hang[key], ds = outDirs(i, items.length);
    items.forEach((t, j) => {
      const ang = ds[j];
      if (t === 'Me' || t === 'Et') {
        const [x1, y1] = place(i, ang); const c1 = add(x1, y1, null); bonds.push({ a: i, b: c1, o: 1 });
        if (t === 'Et') { const [x2, y2] = place(c1, ang + 60); const c2 = add(x2, y2, null); bonds.push({ a: c1, b: c2, o: 1 }); }
      } else if (t === '=O') {
        const [x1, y1] = place(i, ang); const o = add(x1, y1, 'O'); bonds.push({ a: i, b: o, o: 2 });
      } else {
        const lbl = t === 'OH' ? 'OH' : t === 'NH2' ? 'NH<tspan baseline-shift="sub" font-size="11">2</tspan>' : SUBLABEL[t];
        const [x1, y1] = place(i, ang); const o = add(x1, y1, lbl); bonds.push({ a: i, b: o, o: 1 });
      }
    });
  }
  // Side for den indre streken i dobbeltbindinger i kjeden
  for (const b of bonds) if (b.o === 2 && !atoms[b.a].label && !atoms[b.b].label) {
    const A = atoms[b.a], B = atoms[b.b];
    const others = [...nb(b.a), ...nb(b.b)].filter(j => j !== b.a && j !== b.b);
    let cx = 0, cy = 0; others.forEach(j => { cx += atoms[j].x; cy += atoms[j].y; });
    const dx = B.x - A.x, dy = B.y - A.y, nx = -dy, ny = dx;
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    const s = others.length ? Math.sign(((cx / others.length) - mx) * nx + ((cy / others.length) - my) * ny) || 1 : 1;
    b.side = s;
  }
  if (atoms.length === 1) return '';
  return svgWrap(atoms, bonds);
}

/* Strekformel: alle atomer og bindinger, rettvinklet oppsett */
function drawFull(m) {
  if (m.ring || m.geo) return '';
  const U = 24, atoms = [], bonds = [];
  const seq = [];
  if (m.cls === 'ester' || m.cls === 'eter') { for (let i = m.n; i >= 1; i--) seq.push({ c: i }); seq.push({ el: 'O' }); for (let j = 0; j < m.r; j++) seq.push({ alk: true }); }
  else for (let i = 1; i <= m.n; i++) seq.push({ c: i });
  const k = seq.length;
  seq.forEach((s, i) => atoms.push({ x: 2 * i * U, y: 0, label: s.el || 'C' }));
  const ord = i => { const a = seq[i].c, b = seq[i + 1].c; return m.mb && a && b && Math.min(a, b) === m.mb.p ? m.mb.o : 1; };
  for (let i = 0; i < k - 1; i++) bonds.push({ a: i, b: i + 1, o: ord(i) });
  const occ = new Set(), gk = (x, y) => Math.round(x / U * 2) + ',' + Math.round(y / U * 2);
  const add = (x, y, label) => { atoms.push({ x, y, label }); occ.add(gk(x, y)); return atoms.length - 1; };
  atoms.forEach(a => occ.add(gk(a.x, a.y)));
  const at = (i, d, dist = 1) => [atoms[i].x + d[0] * U * dist, atoms[i].y + d[1] * U * dist];
  const free = pts => pts.every(([x, y]) => !occ.has(gk(x, y)));
  const items = {};
  const push = (c, it) => { const i = seq.findIndex(s => s.c === c); (items[i] = items[i] || []).push(it); };
  m.subs.forEach(s => push(s.p, s.t));
  if (m.cls === 'ol') push(m.fg, 'OH');
  if (m.cls === 'amin') push(m.fg, 'NH2');
  if (m.cls === 'on') push(m.fg, '=O');
  if (m.cls === 'al' || m.cls === 'syre' || m.cls === 'ester') push(1, '=O');
  if (m.cls === 'syre') push(1, 'OH');
  const UP = [0, 1], DOWN = [0, -1], LEFT = [-1, 0], RIGHT = [1, 0];
  for (let i = 0; i < k; i++) {
    if (seq[i].el === 'O') continue;
    const slots = [UP, DOWN];
    if (i === 0) slots.push(LEFT);
    if (i === k - 1) slots.push(RIGHT);
    const its = (items[i] || []).slice(), assign = [];
    if (i % 2 === 1) { slots[0] = DOWN; slots[1] = UP; }
    for (const it of its) {
      const endSlot = slots.find(x => x === LEFT || x === RIGHT);
      const sl = it === 'OH' && m.cls === 'syre' && endSlot ? endSlot : slots[0];
      slots.splice(slots.indexOf(sl), 1); assign.push([it, sl]);
    }
    let used = bonds.filter(b => b.a === i || b.b === i).reduce((t, b) => t + b.o, 0);
    for (const [it, d] of assign) {
      if (it === 'Me' || it === 'Et') {
        let dist = 1;
        for (; dist < 4; dist++) {
          const [cx, cy] = at(i, d, dist), pts = [[cx, cy]];
          const sd2 = d[0] === 0 ? [[-1, 0], [1, 0]] : [[0, 1], [0, -1]];
          sd2.forEach(q => pts.push([cx + q[0] * U, cy + q[1] * U]));
          pts.push([cx + d[0] * U, cy + d[1] * U]);
          if (it === 'Et') sd2.forEach(q => pts.push([cx + d[0] * U + q[0] * U, cy + d[1] * U + q[1] * U]));
          if (free(pts)) break;
        }
        const [x1, y1] = at(i, d, dist); const c1 = add(x1, y1, 'C'); bonds.push({ a: i, b: c1, o: 1 }); used += 1;
        const side = d[0] === 0 ? [[-1, 0], [1, 0]] : [[0, 1], [0, -1]];
        side.forEach(sd => { const [hx, hy] = at(c1, sd); bonds.push({ a: c1, b: add(hx, hy, 'H'), o: 1 }); });
        if (it === 'Me') { const [hx, hy] = at(c1, d); bonds.push({ a: c1, b: add(hx, hy, 'H'), o: 1 }); }
        else {
          const [x2, y2] = at(c1, d); const c2 = add(x2, y2, 'C'); bonds.push({ a: c1, b: c2, o: 1 });
          [...side, d].forEach(sd => { const [hx, hy] = at(c2, sd); bonds.push({ a: c2, b: add(hx, hy, 'H'), o: 1 }); });
        }
      } else if (it === '=O') {
        const [x1, y1] = at(i, d); bonds.push({ a: i, b: add(x1, y1, 'O'), o: 2 }); used += 2;
      } else if (it === 'OH') {
        const [x1, y1] = at(i, d); const o = add(x1, y1, 'O'); bonds.push({ a: i, b: o, o: 1 }); used += 1;
        const [hx, hy] = at(o, d); bonds.push({ a: o, b: add(hx, hy, 'H'), o: 1 });
      } else if (it === 'NH2') {
        const [x1, y1] = at(i, d); const nI = add(x1, y1, 'N'); bonds.push({ a: i, b: nI, o: 1 }); used += 1;
        const [hx, hy] = at(nI, d); bonds.push({ a: nI, b: add(hx, hy, 'H'), o: 1 });
        const sd = d[0] === 0 ? [1, 0] : [0, -1]; const [h2x, h2y] = at(nI, sd, 0.85); bonds.push({ a: nI, b: add(h2x, h2y, 'H'), o: 1 });
      } else {
        const [x1, y1] = at(i, d); bonds.push({ a: i, b: add(x1, y1, SUBLABEL[it]), o: 1 }); used += 1;
      }
    }
    for (let h = used; h < 4; h++) {
      const d = slots.shift(); if (!d) break;
      const [hx, hy] = at(i, d); bonds.push({ a: i, b: add(hx, hy, 'H'), o: 1 });
    }
  }
  // Alkylgruppen i ester: fyll H på karbonene etter O
  return svgWrap(atoms, bonds, { shrink: 8, fs: 15 });
}

/* ---------- Generering ---------- */
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
function orgRandom(level) {
  const cls1 = ['alkan', 'alkan', 'alken', 'alkyn', 'syklo'];
  const cls2 = ['ol', 'ol', 'al', 'on', 'syre', 'halo', 'amin'];
  const cls3 = ['alkan', 'halo', 'alken', 'ol', 'on', 'al', 'syre', 'syklo', 'cistrans', 'cistrans', 'ester', 'ester', 'ester', 'eter', 'eter', 'eter'];
  const cls = pick(level === 1 ? cls1 : level === 2 ? cls2 : cls3);
  for (let t = 0; t < 400; t++) {
    const m = { cls, n: 0, ring: false, mb: null, fg: null, subs: [], r: 0, geo: null };
    if (cls === 'halo') m.cls = 'alkan';
    if (cls === 'cistrans') { m.cls = 'alken'; m.n = randInt(4, 7); m.mb = { p: randInt(2, m.n - 2), o: 2 }; m.geo = pick(['cis', 'trans']); }
    else if (cls === 'syklo') { m.ring = true; m.cls = 'alkan'; m.n = randInt(3, 8); }
    else if (cls === 'ester') { m.n = randInt(1, 5); m.r = randInt(1, 4); }
    else if (cls === 'eter') { m.n = randInt(1, 4); m.r = randInt(1, m.n); }
    else m.n = randInt(cls === 'alkan' && level === 1 ? 1 : cls === 'on' ? 3 : 2, level === 1 && cls === 'alkan' ? 10 : 8);
    if (m.cls === 'alken' && !m.mb) m.mb = { p: randInt(1, Math.max(1, m.n - 1)), o: 2 };
    if (m.cls === 'alkyn') m.mb = { p: randInt(1, Math.max(1, m.n - 1)), o: 3 };
    if (['ol', 'amin'].includes(m.cls)) m.fg = randInt(1, m.n);
    if (m.cls === 'on') m.fg = randInt(2, m.n - 1);
    // Substituenter
    let ns = 0, types = [];
    if (level === 1) {
      types = cls === 'syklo' ? ['Me', 'Me', 'Et'] : ['Me', 'Me', 'Me', 'Et'];
      ns = Math.random() < 0.3 ? 0 : randInt(1, 2);
    } else if (level === 2) {
      if (cls === 'halo') { ns = randInt(1, 2); types = HALO; if (Math.random() < 0.4) m.subs.push({ p: 0, t: 'Me' }); }
      else if (cls === 'amin') { ns = Math.random() < 0.3 ? 1 : 0; types = ['Me']; }
      else { ns = Math.random() < 0.5 ? 1 : 0; types = ['Me', 'Me', 'Et']; }
    } else {
      if (['cistrans', 'ester', 'eter'].includes(cls)) ns = 0;
      else if (cls === 'syklo' || cls === 'alkan' || cls === 'halo') { ns = randInt(2, 3); types = ['Me', 'Me', 'Et', 'Cl', 'Cl', 'Br', 'Br', 'F', 'I']; }
      else { ns = 2; types = ['Me', 'Me', 'Me', 'Et', 'Cl', 'Br']; }
    }
    for (let i = 0; i < ns; i++) m.subs.push({ p: 0, t: pick(types) });
    if (cls === 'halo' && !m.subs.some(s => HALO.includes(s.t))) m.subs.push({ p: 0, t: pick(HALO) });
    m.subs.forEach(s => s.p = randInt(1, m.n));
    if (new Set(m.subs.filter(s => HALO.includes(s.t)).map(s => s.t)).size > 1 && Math.random() < 0.8) continue;
    if (orgValid(m)) return m;
  }
  return { cls: 'alkan', n: 4, ring: false, mb: null, fg: null, subs: [], r: 0, geo: null };
}
const CLASSNAME = { eter: 'eter', alkan: 'alkan', alken: 'alken', alkyn: 'alkyn', ol: 'alkohol', al: 'aldehyd', on: 'keton', syre: 'karboksylsyre', ester: 'ester', amin: 'amin' };
const CLASSHINT = {
  alkan: 'Finn den lengste karbonkjeden. Navnet slutter på -an.',
  alken: 'Kjeden må inneholde dobbeltbindingen. Endelsen er -en, og dobbeltbindingen skal få lavest mulig nummer.',
  alkyn: 'Kjeden må inneholde trippelbindingen. Endelsen er -yn, og trippelbindingen skal få lavest mulig nummer.',
  ol: 'Alkohol: endelsen -ol. Karbonet med OH-gruppen skal få lavest mulig nummer.',
  al: 'Aldehyd: endelsen -al. Karbonet i CHO-gruppen er alltid nummer 1, så det trengs ikke nummer.',
  on: 'Keton: endelsen -on. Karbonet med C=O skal få lavest mulig nummer.',
  syre: 'Karboksylsyre: endelsen -syre. Karbonet i COOH-gruppen er nummer 1.',
  ester: 'Ester: navnet på alkylgruppen fra alkoholen (metyl, etyl …) + navnet på syredelen med endelsen -at, f.eks. etyletanat. Du kan også skrive syrenavnet + alkylgruppen + ester, f.eks. etansyreetylester. Syredelen er den som inneholder C=O.',
  eter: 'Eter: R–O–R′. Den korteste gruppen får endelsen -oksy og står foran navnet på den lengste (metoksyetan). Vanlig navn: alkylgruppene i alfabetisk rekkefølge + eter (etylmetyleter).',
  amin: 'Amin: endelsen -amin. Karbonet med NH₂-gruppen skal få lavest mulig nummer.'
};
function orgHint(m) {
  let h = m.ring ? 'Ringforbindelser får forstavelsen syklo-. ' : CLASSHINT[m.cls] + ' ';
  if (m.subs.length) h += 'Substituentene skrives i alfabetisk rekkefølge med nummer foran, og di-/tri- når samme gruppe forekommer flere ganger. ';
  if (m.geo) h += 'Cis: karbonkjeden fortsetter på samme side av dobbeltbindingen. Trans: på hver sin side.';
  return h.trim();
}
/* Feilvarianter av et molekyl (til flervalg) */
function orgMutants(m, want) {
  const target = orgName(m).name, out = [], seen = new Set([target]);
  for (let t = 0; t < 400 && out.length < want; t++) {
    const x = JSON.parse(JSON.stringify(m)), r = Math.random();
    if (x.geo && r < 0.35) x.geo = x.geo === 'cis' ? 'trans' : 'cis';
    else if (r < 0.25 && x.mb) x.mb.p += pick([-1, 1]);
    else if (r < 0.45 && x.fg) x.fg += pick([-1, 1]);
    else if (r < 0.6) { x.n += pick([-1, 1]); if (x.mb && x.mb.p >= x.n) x.mb.p = x.n - 1; }
    else if (r < 0.8 && x.subs.length) { const s = pick(x.subs); s.p += pick([-1, 1]); }
    else if (x.subs.length) { const s = pick(x.subs); s.t = s.t === 'Me' ? 'Et' : s.t === 'Et' ? 'Me' : pick(HALO.filter(h => h !== s.t)); }
    else if (['ol', 'on', 'al', 'syre'].includes(x.cls) && !x.ring) {
      x.cls = pick(['ol', 'on', 'al', 'syre'].filter(c => c !== x.cls));
      x.fg = x.cls === 'ol' ? randInt(1, x.n) : x.cls === 'on' ? randInt(2, x.n - 1) : null;
    } else if (x.cls === 'ester') { if (Math.random() < 0.5) x.r = randInt(1, 4); else x.n = randInt(1, 5); }
    else if (x.cls === 'eter') { if (Math.random() < 0.3) x.cls = 'ester'; else { x.n = randInt(1, 4); x.r = randInt(1, x.n); } }
    else if (x.cls === 'alken' || x.cls === 'alkyn') { x.cls = x.cls === 'alken' ? 'alkyn' : 'alken'; x.mb.o = x.cls === 'alken' ? 2 : 3; }
    else x.n += pick([-1, 1, 2]);
    if (!orgValid(x)) continue;
    const nm = orgName(x).name;
    if (seen.has(nm)) continue;
    seen.add(nm); out.push(x);
  }
  return out;
}
const orgNorm = s => s.toLowerCase().replace(/\s+/g, '').replace(/[–−]/g, '-');
const orgLoose = s => orgNorm(s).replace(/[-,()]/g, '');

function genOrganisk(level, opts) {
  const m = orgRandom(level), { name, alts } = orgName(m);
  LASTCAT = m.geo ? 'Cis/trans' : ['eter', 'ester'].includes(m.cls) ? 'Etere og estere' : m.cls === 'syre' ? 'Karboksylsyrer'
    : ['al', 'on'].includes(m.cls) ? 'Aldehyder og ketoner' : m.cls === 'ol' ? 'Alkoholer'
    : m.cls === 'amin' || m.subs.some(s => ['F', 'Cl', 'Br', 'I'].includes(s.t)) ? 'Halogenerte forbindelser og aminer' : 'Hydrokarboner';
  const dir = opts.dir === 'mix' ? pick(['nf', 'fn']) : opts.dir;
  const skel = drawSkeletal(m), full = drawFull(m);
  const useFull = !!full && (!skel || Math.random() < 0.5);
  const draw = useFull ? drawFull : drawSkeletal, kind = useFull ? 'strekformel' : 'skjelettformel';
  const one = `<div class="molpics"><figure>${useFull ? full : skel}<figcaption>${useFull ? 'Strekformel' : 'Skjelettformel'}</figcaption></figure></div>`;
  const both = `<div class="molpics">${skel ? `<figure>${skel}<figcaption>Skjelettformel</figcaption></figure>` : ''}` +
    `${full ? `<figure>${full}<figcaption>Strekformel</figcaption></figure>` : ''}</div>`;
  const hint = orgHint(m);
  const solution = `<p>Navn: <b>${esc(name)}</b>${m.ring ? '' : ' (' + CLASSNAME[m.cls] + ')'}</p>` + both;
  if (dir === 'nf') {
    const muts = orgMutants(m, 3).filter(x => !useFull || drawFull(x));
    if (muts.length === 3) {
      const opts2 = [{ value: 'ok', html: draw(m) }, ...muts.map((x, i) => ({ value: 'f' + i, html: draw(x) }))];
      for (let i = opts2.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [opts2[i], opts2[j]] = [opts2[j], opts2[i]]; }
      return {
        kind: 'choice', maxWrong: 2, wide: true,
        prompt: `Hvilken ${kind} viser <b>${esc(name)}</b>?`,
        options: opts2, answerHTML: esc(name), hint, solution,
        check: v => v === 'ok' ? { ok: true } : { ok: false, msg: 'Feil – prøv igjen.' }
      };
    }
  }
  const acc = alts.map(orgNorm), accL = alts.map(orgLoose);
  return {
    kind: 'name',
    prompt: `Hva heter forbindelsen?` + one,
    answerHTML: esc(name), hint, solution,
    check(inp) {
      const n = orgNorm(inp);
      if (!n) return { ok: false, noCount: true, msg: 'Skriv inn et navn.' };
      if (acc.includes(n)) return { ok: true };
      const l = orgLoose(inp);
      if (accL.includes(l)) return { ok: true, note: `Husk bindestreker og komma: ${esc(name)}` };
      if (m.geo) {
        const noGeo = l.replace(/^(cis|trans|z|e)/, '');
        const base = orgLoose(name.replace(/^(cis|trans)-/, ''));
        if (noGeo === base && !/^(cis|trans|z|e)/.test(l)) return { ok: false, msg: 'Husk å angi om det er cis eller trans.' };
        if (noGeo === base) return { ok: false, msg: 'Sjekk om det er cis eller trans.' };
      }
      const nd = x => x.replace(/\d/g, '');
      if (accL.some(a => nd(a) === nd(l))) return { ok: false, msg: 'Navnet er nesten riktig – sjekk nummereringen. Gi lavest mulig nummer.' };
      if (m.ring && !l.includes('syklo')) return { ok: false, msg: 'Husk «syklo» for ringforbindelser.' };
      return { ok: false, msg: 'Feil – prøv igjen.' };
    }
  };
}

/* =========================================================
   OMRÅDE: Titrering
   ========================================================= */
Object.assign(RNAMES, {CH3COOH:'eddiksyre', CH3COONa:'natriumacetat', 'Ba(OH)2':'bariumhydroksid', BaCl2:'bariumklorid',
  K2SO4:'kaliumsulfat', 'Ba(NO3)2':'bariumnitrat', Na3PO4:'natriumfosfat', H2C2O4:'oksalsyre', Na2C2O4:'natriumoksalat'});
/* [syre-koeff, syre, base-koeff, base, produkter] */
const TITR = [
  [1,'HCl',1,'NaOH',[[1,'NaCl'],[1,'H2O']]], [1,'HNO3',1,'KOH',[[1,'KNO3'],[1,'H2O']]],
  [1,'CH3COOH',1,'NaOH',[[1,'CH3COONa'],[1,'H2O']]], [1,'HCl',1,'KOH',[[1,'KCl'],[1,'H2O']]],
  [1,'HNO3',1,'NaOH',[[1,'NaNO3'],[1,'H2O']]],
  [1,'H2SO4',2,'NaOH',[[1,'Na2SO4'],[2,'H2O']]], [1,'H2SO4',2,'KOH',[[1,'K2SO4'],[2,'H2O']]],
  [2,'HCl',1,'Ba(OH)2',[[1,'BaCl2'],[2,'H2O']]], [2,'HCl',1,'Ca(OH)2',[[1,'CaCl2'],[2,'H2O']]],
  [2,'HNO3',1,'Ba(OH)2',[[1,'Ba(NO3)2'],[2,'H2O']]], [1,'H3PO4',3,'NaOH',[[1,'Na3PO4'],[3,'H2O']]],
  [1,'H2C2O4',2,'NaOH',[[1,'Na2C2O4'],[2,'H2O']]]
];
const burette = () => roundSig(rnd(8, 35), 4);           // forbruk, to desimaler
const bur = v => fmtNum(v, Math.floor(Math.log10(v)) + 3) + ' mL';
const pip = () => { const v = pick([10, 20, 25]); return { v, k: 4 }; };
const titrEq = T => eqHTML([[[T[0], T[1]], [T[2], T[3]]], T[4]]);

function genTitrering(level) {
  const pool = level === 1 ? TITR.slice(0, 5) : TITR.slice(5);
  const purity = level === 3 && Math.random() < 0.5, SOLID = ['NaOH', 'KOH', 'Ba(OH)2', 'H2C2O4'];
  const T = purity ? pick(TITR.filter(x => x[1] === 'H2C2O4' || SOLID.includes(x[3]))) : level === 3 ? pick(TITR) : pick(pool);
  const [ca_, A, cb_, B] = T;
  const analyteIsAcid = purity ? A === 'H2C2O4' : Math.random() < 0.5;
  const [an, ac] = analyteIsAcid ? [A, ca_] : [B, cb_], [tn, tc] = analyteIsAcid ? [B, cb_] : [A, ca_];
  const sp2 = f => `${f === 'HCl' ? 'saltsyre' : RNAMES[f]} (${fmtF(f)})`;
  const showEq = level === 2;
  const eq = showEq ? titrEq(T) : '';
  const ratioTxt = ac === tc ? '1 : 1' : `${ac} : ${tc}`;
  const H = level === 3 ? `Sett opp den balanserte likningen for nøytraliseringen: ${titrEq(T)}` : '';
  const ratioLn = (nt) => `n(${fmtF(an)}) = n(${fmtF(tn)}) · ${ac}/${tc} = ${fmtNum(nt, 4)} mol · ${ac}/${tc} = ${fmtNum(nt * ac / tc, 4)} mol`;
  if (level <= 2 || Math.random() < 0.0) {
    const type = level === 1 ? pick(['c', 'c', 'V']) : pick(['c', 'V', 'm']);
    const P = pip(), kc = pick([3, 4]), ct = genGiven(0.0500, 0.500, kc);
    if (type === 'c' || type === 'm') {
      const Vt = burette(), nt = ct * Vt / 1000, na = nt * ac / tc, c = na / (P.v / 1000), sig = Math.min(kc, 4);
      if (type === 'c') return numTask({
        prompt: eq + `${fmtNum(P.v, 4)} mL av en løsning av ${sp2(an)} titreres med ${fmtNum(ct, kc)} mol/L ${sp2(tn)}. Forbruket er ${bur(Vt)}. Hva er konsentrasjonen av ${fmtF(an)}?`,
        expected: c, sig, unit: U.c,
        hint: `Finn n(${fmtF(tn)}) = c · V. Bruk mengdeforholdet ${fmtF(an)} : ${fmtF(tn)} = ${ratioTxt} fra likningen. Del så på volumet av prøven.`,
        solution: `<p>n(${fmtF(tn)}) = ${fmtNum(ct, kc)} mol/L · ${fmtNum(Vt / 1000, 4)} L = ${fmtNum(nt, 4)} mol</p><p>${ratioLn(nt)}</p>` +
          `<p>c = ${fmtNum(na, 4)} mol / ${fmtNum(P.v / 1000, 4)} L = <b>${fmtNum(c, sig)} mol/L</b></p>`
      });
      const M = molarMass(an), m = na * M;
      return numTask({
        prompt: eq + `En prøve med ${sp2(an)} titreres med ${fmtNum(ct, kc)} mol/L ${sp2(tn)}. Forbruket er ${bur(Vt)}. Hvor mange gram ${fmtF(an)} inneholdt prøven?`,
        expected: m, sig, unit: U.g,
        hint: `Finn n(${fmtF(tn)}) = c · V, bruk mengdeforholdet ${ratioTxt}, og gjør om til masse med m = n · M.`,
        solution: `<p>n(${fmtF(tn)}) = ${fmtNum(ct, kc)} mol/L · ${fmtNum(Vt / 1000, 4)} L = ${fmtNum(nt, 4)} mol</p><p>${ratioLn(nt)}</p>` +
          `<p>${mLine(an)}</p><p>m = ${fmtNum(na, 4)} mol · ${fmt2(M)} g/mol = <b>${fmtNum(m, sig)} g</b></p>`
      });
    }
    // Volum som trengs
    let ca, V, ct2 = ct, n0 = 0; do { ca = genGiven(0.0500, 0.500, 3); if (++n0 % 20 === 0) ct2 = genGiven(0.0500, 0.500, kc); V = ca * P.v / 1000 * tc / ac / ct2 * 1000; } while (V < 5 || V > 45);
    const ctV = ct2;
    const sig = Math.min(3, kc);
    return numTask({
      prompt: eq + `${fmtNum(P.v, 4)} mL ${fmtNum(ca, 3)} mol/L ${sp2(an)} skal titreres med ${fmtNum(ctV, kc)} mol/L ${sp2(tn)}. Hvor mange mL ${fmtF(tn)} går med til ekvivalenspunktet?`,
      expected: V, sig, unit: U.mL,
      hint: `Finn n(${fmtF(an)}) = c · V. Bruk mengdeforholdet fra likningen for å finne n(${fmtF(tn)}), og så V = n / c.`,
      solution: `<p>n(${fmtF(an)}) = ${fmtNum(ca, 3)} mol/L · ${fmtNum(P.v / 1000, 4)} L = ${fmtNum(ca * P.v / 1000, 4)} mol</p>` +
        `<p>n(${fmtF(tn)}) = ${fmtNum(ca * P.v / 1000, 4)} mol · ${tc}/${ac} = ${fmtNum(ca * P.v / 1000 * tc / ac, 4)} mol</p>` +
        `<p>V = ${fmtNum(ca * P.v / 1000 * tc / ac, 4)} mol / ${fmtNum(ctV, kc)} mol/L = <b>${fmtNum(V, sig)} mL</b></p>`
    });
  }
  // Nivå 3: flere trinn, likningen vises ikke
  const kc = pick([3, 4]), ct = genGiven(0.0500, 0.300, kc), Vt = burette(), nt = ct * Vt / 1000, na = nt * ac / tc;
  if (!purity) {
    const v0 = pick([10, 20, 25]), fl = pick([100, 250]), P = pip(), cDil = na / (P.v / 1000), c0 = cDil * fl / v0, sig = Math.min(kc, 4);
    return numTask({
      prompt: `${fmtNum(v0, 4)} mL av en løsning av ${sp2(an)} fortynnes til ${fmtNum(fl, String(fl).length + 1)} mL. ${fmtNum(P.v, 4)} mL av den fortynnede løsningen titreres med ${fmtNum(ct, kc)} mol/L ${sp2(tn)}, og forbruket er ${bur(Vt)}. Hva var konsentrasjonen av ${fmtF(an)} før fortynningen?`,
      expected: c0, sig, unit: U.c,
      hint: H + ' Finn konsentrasjonen i den fortynnede løsningen, og regn tilbake med c<sub>1</sub>V<sub>1</sub> = c<sub>2</sub>V<sub>2</sub>.',
      solution: `<p>Likning: </p>${titrEq(T)}<p>n(${fmtF(tn)}) = ${fmtNum(ct, kc)} · ${fmtNum(Vt / 1000, 4)} = ${fmtNum(nt, 4)} mol</p><p>${ratioLn(nt)}</p>` +
        `<p>c(fortynnet) = ${fmtNum(na, 4)} mol / ${fmtNum(P.v / 1000, 4)} L = ${fmtNum(cDil, 4)} mol/L</p>` +
        `<p>c(opprinnelig) = ${fmtNum(cDil, 4)} mol/L · ${fl} mL / ${v0} mL = <b>${fmtNum(c0, sig)} mol/L</b></p>`
    });
  }
  // Renhet (masseprosent)
  const fl = pick([100, 250]), P = pip(), M = molarMass(an), mPure = na * fl / P.v * M;
  const k2 = 3, mSample = roundSig(mPure / rnd(0.80, 0.98), k2), pct = mPure / mSample * 100, sig = Math.min(kc, k2);
  return numTask({
    prompt: `${fmtNum(mSample, k2)} g av et urent stoff som inneholder ${sp2(an)}, løses i vann til ${fmtNum(fl, String(fl).length + 1)} mL. ${fmtNum(P.v, 4)} mL av løsningen titreres med ${fmtNum(ct, kc)} mol/L ${sp2(tn)}, og forbruket er ${bur(Vt)}. Hvor mange masseprosent ${fmtF(an)} inneholder stoffet?`,
    expected: pct, sig, unit: '%',
    hint: H + ` Finn n(${fmtF(an)}) i den titrerte delen, regn om til hele løsningen (${fl} mL), finn massen, og del på massen av prøven.`,
    solution: `<p>Likning: </p>${titrEq(T)}<p>n(${fmtF(tn)}) = ${fmtNum(ct, kc)} · ${fmtNum(Vt / 1000, 4)} = ${fmtNum(nt, 4)} mol</p><p>${ratioLn(nt)} i ${P.v} mL</p>` +
      `<p>I hele løsningen: ${fmtNum(na, 4)} mol · ${fl}/${P.v} = ${fmtNum(na * fl / P.v, 4)} mol</p><p>${mLine(an)}</p>` +
      `<p>m = ${fmtNum(na * fl / P.v, 4)} mol · ${fmt2(M)} g/mol = ${fmtNum(mPure, 4)} g</p>` +
      `<p>Masseprosent = ${fmtNum(mPure, 4)} g / ${fmtNum(mSample, k2)} g · 100 % = <b>${fmtNum(pct, sig)} %</b></p>`
  });
}

/* =========================================================
   OMRÅDE: Fellingsreaksjoner
   ========================================================= */
const FCAT = [
  {f:'Na', q:1, n:'natrium'}, {f:'K', q:1, n:'kalium'}, {f:'NH4', q:1, n:'ammonium', poly:1},
  {f:'Ag', q:1, n:'sølv'}, {f:'Al', q:3, n:'aluminium'}, {f:'Ba', q:2, n:'barium'}, {f:'Ca', q:2, n:'kalsium'},
  {f:'Cu', q:2, n:'kobber(II)'}, {f:'Fe', q:2, n:'jern(II)'}, {f:'Fe', q:3, n:'jern(III)'}, {f:'Mg', q:2, n:'magnesium'},
  {f:'Ni', q:2, n:'nikkel(II)'}, {f:'Pb', q:2, n:'bly(II)'}, {f:'Zn', q:2, n:'sink'}
];
const FAN = [
  {f:'NO3', q:1, n:'nitrat', poly:1}, {f:'Br', q:1, n:'bromid'}, {f:'Cl', q:1, n:'klorid'}, {f:'CO3', q:2, n:'karbonat', poly:1},
  {f:'CrO4', q:2, n:'kromat', poly:1}, {f:'I', q:1, n:'jodid'}, {f:'OH', q:1, n:'hydroksid', poly:1}, {f:'S', q:2, n:'sulfid'},
  {f:'SO4', q:2, n:'sulfat', poly:1}
];
/* Fra løselighetstabellen (Udir). Kolonner: Br Cl CO3 CrO4 I OH S SO4.
   L lettløselig, T tungtløselig, U uløselig, * uløselig blandingssalt, R reagerer med vann, - ukjent/dannes ikke */
const SOLT = { Ag1:'UUUUU-UT', Al3:'RR--RURR', Ba2:'LLUULLTU', Ca2:'LLUTLUTT', Cu2:'LL*U-UUL', Fe2:'LLUULUUL',
  Fe3:'RR-U-UUL', Mg2:'LLULLURL', Ni2:'LLUULUUL', Pb2:'TTUUUUUU', Zn2:'LLUULUUL' };
const SOLCOLS = ['Br', 'Cl', 'CO3', 'CrO4', 'I', 'OH', 'S', 'SO4'];
function solub(c, a) {
  if (a.f === 'NO3' || ['Na', 'K'].includes(c.f)) return 'L';
  if (c.f === 'NH4') return a.f === 'OH' ? '–' : 'L';
  const v = SOLT[c.f + c.q][SOLCOLS.indexOf(a.f)];
  return v === '*' ? 'U*' : v === '-' ? '–' : v;
}
const SOLWORD = { L: 'lettløselig', T: 'tungtløselig', U: 'uløselig' };
const saltF = (c, a) => {
  const g = gcd(c.q, a.q), nc = a.q / g, na = c.q / g;
  const part = (ion, n) => n > 1 ? (ion.poly ? `(${ion.f})${n}` : ion.f + n) : ion.f;
  return { f: part(c, nc) + part(a, na), nc, na };
};
const saltN = (c, a) => c.n + a.n;
const ionF = (ion, s) => ion.f + '^' + (ion.q > 1 ? ion.q : '') + s;
function solTable() {
  const cols = FAN.filter(a => a.f !== 'NO3'), rowsC = FCAT.filter(c => !['Na', 'K', 'NH4'].includes(c.f));
  const head = '<tr><th></th>' + cols.map(a => `<th>${fmtF(ionF(a, '-'))}</th>`).join('') + '</tr>';
  const rows = rowsC.map(c => `<tr><th>${fmtF(ionF(c, '+'))}</th>` + cols.map(a => { const v = solub(c, a); return `<td class="s${v.replace('*', 'x')}">${v}</td>`; }).join('') + '</tr>').join('');
  return `<details class="soltab" open><summary>Løselighetstabell ved 25 °C</summary><table class="tbl sol">${head}${rows}</table>` +
    `<p class="help" style="font-size:.8rem;margin:6px 0 0">L = lettløselig, T = tungtløselig, U = uløselig, R = reagerer med vann, – = ukjent eller dannes ikke ved utfelling. ` +
    `Alle salter med Na<sup>+</sup>, K<sup>+</sup>, NH<sub>4</sub><sup>+</sup> og NO<sub>3</sub><sup>−</sup> er lettløselige.</p></details>`;
}
/* Reagenssaltene er alltid et nitrat og et natrium-/kaliumsalt */
const specAn = c => FAN[0];
const specCat = a => pick(FCAT.filter(c => ['Na', 'K'].includes(c.f)));
function precipPair() {
  for (let t = 0; t < 300; t++) {
    const c = pick(FCAT.filter(x => !['Na', 'K', 'NH4'].includes(x.f))), a = pick(FAN.filter(x => x.f !== 'NO3'));
    if (solub(c, a) !== 'U') continue;
    return { c, a, c2: specCat(a), a2: specAn(c) };
  }
}
function noPrecipPair() {
  for (let t = 0; t < 500; t++) {
    const c = pick(FCAT.filter(x => !['Na', 'K', 'NH4'].includes(x.f))), a = pick(FAN.filter(x => x.f !== 'NO3'));
    const c2 = specCat(a), a2 = specAn(c);
    if (solub(c, a) === 'L' && solub(c2, a) === 'L') return { c, a, c2, a2 };
  }
}
const reag = (c, a) => `${saltN(c, a)} (${fmtF(saltF(c, a).f)})`;

/* Les en ionelikning: "Ag^+ + Cl^- -> AgCl" */
function parseIonEq(inp) {
  let s = normFormulaInput(inp).replace(/\((aq|s|l|g)\)/gi, '');
  s = s.replace(/\^(\d*)([+\-])/g, (m, d, sg) => '^' + d + (sg === '+' ? '\u0001' : '\u0002'));
  s = s.replace(/<=+>|<-+>|⇌|⇄/g, '>').replace(/-+>|=>|→|⟶|=/g, '>');
  const parts = s.split('>');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { err: 'Skriv en likning med pil (->) mellom venstre og høyre side.' };
  const sides = [];
  for (const part of parts) {
    const side = {};
    for (const term of part.split('+').filter(Boolean)) {
      const m = /^(\d*)(.+)$/.exec(term);
      const coef = m[1] ? +m[1] : 1;
      const raw = m[2].replace(/\u0001/g, '+').replace(/\u0002/g, '-');
      const [body, ch] = raw.split('^');
      const f = canonFormula(body) + (ch ? '^' + (ch.length === 1 ? '1' + ch : ch) : '');
      if (!parseFormula(canonFormula(body))) return { err: `Klarte ikke å lese «${esc(term.replace(/\u0001/g, '+').replace(/\u0002/g, '-'))}». Skriv ladning med ^, f.eks. Ag^+ og SO4^2-.` };
      side[f] = (side[f] || 0) + coef;
    }
    sides.push(side);
  }
  return { sides };
}
const ionKey = (ion, s) => canonFormula(ion.f) + '^' + ion.q + s;

function genFelling(level) {
  const tbl = solTable();
  if (level === 1) {
    if (Math.random() < 0.5) {
      let c, a; do { c = pick(FCAT.filter(x => !['Na', 'K', 'NH4'].includes(x.f))); a = pick(FAN.filter(x => x.f !== 'NO3')); } while (!['L', 'T', 'U'].includes(solub(c, a)));
      const S = solub(c, a), sf = saltF(c, a);
      return {
        kind: 'choice', maxWrong: 1,
        prompt: `Er ${saltN(c, a)} (${fmtF(sf.f)}) lettløselig, tungtløselig eller uløselig i vann?` + tbl,
        options: [{ value: 'L', html: 'Lettløselig' }, { value: 'T', html: 'Tungtløselig' }, { value: 'U', html: 'Uløselig' }],
        answerHTML: SOLWORD[S][0].toUpperCase() + SOLWORD[S].slice(1), hint: '',
        solution: `<p>Finn raden for ${fmtF(ionF(c, '+'))} og kolonnen for ${fmtF(ionF(a, '-'))} i tabellen: <b>${S}</b> – ${SOLWORD[S]}.</p>`,
        check: v => v === S ? { ok: true } : { ok: false, msg: 'Feil.' }
      };
    }
    const yes = Math.random() < 0.55, P = yes ? precipPair() : noPrecipPair();
    const r1 = yes ? [P.c, P.a2] : [P.c, P.a2], r2 = yes ? [P.c2, P.a] : [P.c2, P.a];
    const pre = yes ? saltF(P.c, P.a).f : null;
    return {
      kind: 'choice', maxWrong: 1,
      prompt: `Du blander en løsning av ${reag(...r1)} med en løsning av ${reag(...r2)}. Dannes det et bunnfall?` + tbl,
      options: [{ value: 'ja', html: 'Ja' }, { value: 'nei', html: 'Nei' }],
      answerHTML: yes ? `Ja – ${fmtF(pre)} felles ut` : 'Nei', hint: '',
      solution: `<p>Ionene i blandingen er ${fmtF(ionF(r1[0], '+'))}, ${fmtF(ionF(r1[1], '-'))}, ${fmtF(ionF(r2[0], '+'))} og ${fmtF(ionF(r2[1], '-'))}.</p>` +
        `<p>Sjekk de nye kombinasjonene: ${fmtF(saltF(r1[0], r2[1]).f)} (${solub(r1[0], r2[1])}) og ${fmtF(saltF(r2[0], r1[1]).f)} (${solub(r2[0], r1[1])}).</p>` +
        `<p>${yes ? `<b>Ja</b>, ${fmtF(pre)} er uløselig og felles ut.` : '<b>Nei</b>, begge er lettløselige.'}</p>`,
      check: v => v === (yes ? 'ja' : 'nei') ? { ok: true } : { ok: false, msg: 'Feil.' }
    };
  }
  const P = precipPair(), pre = saltF(P.c, P.a);
  const intro = `Du blander en løsning av ${reag(P.c, P.a2)} med en løsning av ${reag(P.c2, P.a)}. `;
  const sol = `<p>Ionene er ${fmtF(ionF(P.c, '+'))}, ${fmtF(ionF(P.a2, '-'))}, ${fmtF(ionF(P.c2, '+'))} og ${fmtF(ionF(P.a, '-'))}. ` +
    `${fmtF(pre.f)} er uløselig (U), mens ${fmtF(saltF(P.c2, P.a2).f)} er lettløselig.</p>`;
  if (level === 2) {
    const target = canonFormula(pre.f);
    return {
      kind: 'formula',
      prompt: intro + 'Hvilket stoff felles ut? Skriv formelen.' + tbl,
      answerHTML: fmtF(pre.f), hint: 'Sett sammen kationet fra det ene saltet med anionet fra det andre, og slå opp i tabellen. Husk at ladningene må gå opp.',
      solution: sol + `<p>Bunnfall: <b>${fmtF(pre.f)}</b></p>`,
      check(inp) {
        const cf = canonFormula(inp);
        if (!cf) return { ok: false, noCount: true, msg: 'Skriv inn en formel.' };
        if (cf === target) return { ok: true };
        if (cf.toLowerCase() === target.toLowerCase()) return { ok: false, msg: 'Sjekk store og små bokstaver.' };
        if (cf === canonFormula(saltF(P.c2, P.a2).f)) return { ok: false, msg: 'Det saltet er lettløselig – ionene blir værende i løsningen.' };
        const pm = parseFormula(cf), tp = parseFormula(target);
        if (pm && Object.keys(pm).every(e => tp[e]) && Object.keys(tp).every(e => pm[e])) return { ok: false, msg: 'Riktige ioner, men sjekk at ladningene går opp.' };
        return { ok: false, msg: 'Feil – prøv igjen.' };
      }
    };
  }
  // Nivå 3: ionelikning
  const kc = ionKey(P.c, '+'), ka = ionKey(P.a, '-'), kp = canonFormula(pre.f);
  const spect = [ionKey(P.c2, '+'), ionKey(P.a2, '-')];
  const ansHTML = `${pre.nc > 1 ? pre.nc + ' ' : ''}${fmtF(ionF(P.c, '+'))}(aq) + ${pre.na > 1 ? pre.na + ' ' : ''}${fmtF(ionF(P.a, '-'))}(aq) → ${fmtF(pre.f)}(s)`;
  return {
    kind: 'equation',
    prompt: intro + 'Skriv ionelikningen for fellingsreaksjonen (uten tilskuerioner).' + tbl,
    answerHTML: ansHTML,
    hint: `Finn bunnfallet i tabellen. Ta bare med ionene som danner bunnfallet. Skriv ladning med ^, f.eks. Ag^+ + Cl^- -> AgCl. Tilstander som (aq) og (s) kan tas med eller utelates.`,
    solution: sol + `<p>Ionelikning: <b>${ansHTML}</b></p><p>${fmtF(ionF(P.c2, '+'))} og ${fmtF(ionF(P.a2, '-'))} er tilskuerioner og tas ikke med.</p>`,
    check(inp) {
      if (!inp.trim()) return { ok: false, noCount: true, msg: 'Skriv inn ionelikningen.' };
      const p = parseIonEq(inp);
      if (p.err) return { ok: false, noCount: true, msg: p.err };
      const [L, R] = p.sides, lk = Object.keys(L), rk = Object.keys(R);
      if ([...lk, ...rk].some(k => spect.includes(k))) return { ok: false, msg: 'Ta bare med ionene som reagerer – ikke tilskuerionene.' };
      if (rk.length !== 1 || rk[0] !== kp) {
        if (rk.some(k => k.toLowerCase() === kp.toLowerCase())) return { ok: false, msg: 'Sjekk store og små bokstaver.' };
        return { ok: false, msg: 'Høyre side skal bare være bunnfallet. Sjekk formelen.' };
      }
      if (lk.length !== 2 || !lk.includes(kc) || !lk.includes(ka)) {
        if (lk.some(k => !k.includes('^'))) return { ok: false, msg: 'Venstre side skal være ioner – husk ladningene (f.eks. Ag^+).' };
        return { ok: false, msg: 'Sjekk ionene og ladningene på venstre side.' };
      }
      if (L[kc] !== pre.nc * R[kp] || L[ka] !== pre.na * R[kp]) return { ok: false, msg: 'Likningen er ikke balansert – sjekk koeffisientene.' };
      if (R[kp] > 1) return { ok: false, msg: 'Balansert, men bruk minste mulige hele tall.' };
      return { ok: true };
    }
  };
}

/* =========================================================
   OMRÅDE: Molekylform og polaritet
   ========================================================= */
const SHAPES = ['lineær', 'vinklet', 'plan trigonal', 'trigonal pyramidal', 'tetraedrisk'];
const IMF = { london: 'London-krefter (induserte dipoler)', dipol: 'Dipol-dipol-bindinger', hb: 'Hydrogenbindinger' };
const IMFR = { london: 0, dipol: 1, hb: 2 };
/* f, navn, elektronområder rundt sentralatomet, ledige elektronpar, form, polar, sterkeste krefter, kokepunkt (°C) */
const MOLS = [
  ['H2O', 'vann', 4, 2, 'vinklet', 1, 'hb', 100], ['NH3', 'ammoniakk', 4, 1, 'trigonal pyramidal', 1, 'hb', -33],
  ['CH4', 'metan', 4, 0, 'tetraedrisk', 0, 'london', -162], ['CO2', 'karbondioksid', 2, 0, 'lineær', 0, 'london', -78],
  ['HCl', 'hydrogenklorid', 0, 0, 'lineær', 1, 'dipol', -85], ['H2S', 'hydrogensulfid', 4, 2, 'vinklet', 1, 'dipol', -60],
  ['CCl4', 'tetraklormetan', 4, 0, 'tetraedrisk', 0, 'london', 77], ['CHCl3', 'triklormetan', 4, 0, 'tetraedrisk', 1, 'dipol', 61],
  ['CH2Cl2', 'diklormetan', 4, 0, 'tetraedrisk', 1, 'dipol', 40], ['BF3', 'bortrifluorid', 3, 0, 'plan trigonal', 0, 'london', -100],
  ['SO2', 'svoveldioksid', 3, 1, 'vinklet', 1, 'dipol', -10], ['SO3', 'svoveltrioksid', 3, 0, 'plan trigonal', 0, 'london', 45],
  ['PCl3', 'fosfortriklorid', 4, 1, 'trigonal pyramidal', 1, 'dipol', 76], ['HCN', 'hydrogencyanid', 2, 0, 'lineær', 1, 'dipol', 26],
  ['N2', 'nitrogen', 0, 0, 'lineær', 0, 'london', -196], ['Cl2', 'klor', 0, 0, 'lineær', 0, 'london', -34],
  ['PH3', 'fosfin', 4, 1, 'trigonal pyramidal', 1, 'dipol', -88], ['CH2O', 'metanal', 3, 0, 'plan trigonal', 1, 'dipol', -19],
  ['HF', 'hydrogenfluorid', 0, 0, 'lineær', 1, 'hb', 20], ['CS2', 'karbondisulfid', 2, 0, 'lineær', 0, 'london', 46],
  ['OF2', 'oksygendifluorid', 4, 2, 'vinklet', 1, 'dipol', -145], ['NF3', 'nitrogentrifluorid', 4, 1, 'trigonal pyramidal', 1, 'dipol', -129],
  ['SiH4', 'silan', 4, 0, 'tetraedrisk', 0, 'london', -112], ['BCl3', 'bortriklorid', 3, 0, 'plan trigonal', 0, 'london', 12],
  ['CO', 'karbonmonoksid', 0, 0, 'lineær', 1, 'dipol', -191], ['O2', 'oksygen', 0, 0, 'lineær', 0, 'london', -183],
  ['CH3OH', 'metanol', 4, 0, 'tetraedrisk', 1, 'hb', 65], ['SiF4', 'silisiumtetrafluorid', 4, 0, 'tetraedrisk', 0, 'london', -86],
  ['H2Se', 'hydrogenselenid', 4, 2, 'vinklet', 1, 'dipol', -41], ['C2H6', 'etan', 4, 0, 'tetraedrisk', 0, 'london', -89],
  ['Br2', 'brom', 0, 0, 'lineær', 0, 'london', 59], ['I2', 'jod', 0, 0, 'lineær', 0, 'london', 184]
].map(([f, n, dom, lp, shape, polar, imf, bp]) => ({ f, n, dom, lp, shape, polar: !!polar, imf, bp }));
Object.assign(AM, { Se: 78.97, Si: 28.09, B: 10.81 });
const molName = M => `${M.n} (${fmtF(M.f)})`;
function shapeExpl(M) {
  if (!M.dom) return `${fmtF(M.f)} består av to atomer, så molekylet er lineært.`;
  const centre = M.f === 'CH3OH' ? 'C-atomet' : M.f === 'CH2O' ? 'C-atomet' : 'sentralatomet';
  return `${centre[0].toUpperCase() + centre.slice(1)} har ${M.dom} elektronområder, hvorav ${M.lp} ${M.lp === 1 ? 'er et ledig elektronpar' : 'er ledige elektronpar'}. Det gir formen <b>${M.shape}</b>.`;
}
function polarExpl(M) {
  if (M.polar) return M.dom === 0 && M.f.length <= 3 && !/\d/.test(M.f) ? `Bindingen er polar, så molekylet er <b>polart</b>.` :
    `Molekylet har polare bindinger som ikke opphever hverandre${M.lp ? ' (ledige elektronpar gjør molekylet usymmetrisk)' : ''}, så det er <b>polart</b>.`;
  return /^(N2|Cl2|O2|Br2|I2)$/.test(M.f) ? 'Molekylet består av to like atomer, så bindingen er upolar og molekylet er <b>upolart</b>.' :
    `Bindingene er polare, men molekylet er symmetrisk slik at dipolene opphever hverandre. Molekylet er <b>upolart</b>.`;
}
function imfExpl(M) {
  if (M.imf === 'hb') return `${fmtF(M.f)} har H bundet direkte til ${M.f.includes('F') ? 'F' : M.f.includes('O') ? 'O' : 'N'}, så det dannes <b>hydrogenbindinger</b>.`;
  if (M.imf === 'dipol') return `Molekylet er polart, men har ikke H bundet til N, O eller F. Sterkeste krefter er <b>dipol-dipol-bindinger</b>.`;
  return `Molekylet er upolart, så det virker bare <b>London-krefter</b> (induserte dipoler) mellom molekylene.`;
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function choiceTask(prompt, opts, correct, solution, maxWrong = 1) {
  return {
    kind: 'choice', maxWrong, prompt, hint: '', solution,
    options: opts.map(o => ({ value: o, html: o })), answerHTML: correct,
    check: v => v === correct ? { ok: true } : { ok: false, msg: 'Feil – prøv igjen.' }
  };
}
function genMolform(level) {
  if (level === 1) {
    const M = pick(MOLS.filter(x => x.dom && !['CH3OH', 'C2H6'].includes(x.f)));
    return choiceTask(`Hvilken form har ${molName(M)}?<p class="help" style="font-size:.9rem">Tips: tegn Lewisstrukturen og tell elektronområdene rundt sentralatomet.</p>`,
      SHAPES, M.shape, `<p>${shapeExpl(M)}</p>`, 2);
  }
  if (level === 2) {
    const M = pick(MOLS);
    return choiceTask(`Er ${molName(M)} et polart eller upolart molekyl?`, ['Polart', 'Upolart'], M.polar ? 'Polart' : 'Upolart',
      `<p>${shapeExpl(M)}</p><p>${polarExpl(M)}</p>`);
  }
  if (Math.random() < 0.5) {
    const M = pick(MOLS);
    return choiceTask(`Hva er den sterkeste typen binding mellom molekylene i ${molName(M)}?`, Object.values(IMF), IMF[M.imf],
      `<p>${imfExpl(M)}</p>`);
  }
  let A, B, t = 0;
  do {
    [A, B] = [pick(MOLS), pick(MOLS)]; t++;
    if (A === B || Math.abs(A.bp - B.bp) < 30) continue;
    const [hi, lo] = A.bp > B.bp ? [A, B] : [B, A], Mh = molarMass(hi.f), Ml = molarMass(lo.f);
    const ok = (IMFR[hi.imf] > IMFR[lo.imf] && Mh / Ml <= 2 && Ml / Mh <= 2) || (hi.imf === lo.imf && Mh > Ml * 1.2);
    if (ok) break;
  } while (t < 500);
  const [hi, lo] = A.bp > B.bp ? [A, B] : [B, A];
  const why = hi.imf !== lo.imf
    ? `Mellom ${fmtF(hi.f)}-molekylene virker ${IMF[hi.imf].toLowerCase()}, som er sterkere enn ${IMF[lo.imf].toLowerCase()} mellom ${fmtF(lo.f)}-molekylene.`
    : hi.imf === 'london' ? `Begge har bare London-krefter, men ${fmtF(hi.f)} er et større molekyl med flere elektroner, så London-kreftene blir sterkere.`
    : `Begge har ${IMF[hi.imf].toLowerCase()}, men ${fmtF(hi.f)} er et større molekyl med flere elektroner, så London-kreftene i tillegg blir sterkere.`;
  return choiceTask(`Hvilket av stoffene har høyest kokepunkt?`, shuffle([molName(A), molName(B)]), molName(hi),
    `<p>${why}</p><p>Kokepunkter: ${fmtF(hi.f)} ${String(hi.bp).replace('-', '−')} °C, ${fmtF(lo.f)} ${String(lo.bp).replace('-', '−')} °C.</p>`);
}

/* =========================================================
   Tilstandssymboler for reaksjonene (brukes i balansering nivå 3)
   Nøkkel: reaktanter>produkter. Verdi: tilstand(er) per stoff i samme rekkefølge.
   ========================================================= */
const RSTATES = {
  'H2+O2>H2O': 'g g|l/g', 'N2+H2>NH3': 'g g|g', 'CH4+O2>CO2+H2O': 'g g|g l/g', 'C3H8+O2>CO2+H2O': 'g g|g l/g',
  'Mg+O2>MgO': 's g|s', 'Fe+O2>Fe2O3': 's g|s', 'Al+Cl2>AlCl3': 's g|s', 'CaCO3>CaO+CO2': 's|s g', 'Na+Cl2>NaCl': 's g|s',
  'Zn+HCl>ZnCl2+H2': 's aq|aq g', 'Fe2O3+CO>Fe+CO2': 's g|s/l g', 'KClO3>KCl+O2': 's|s g', 'C6H12O6+O2>CO2+H2O': 's/aq g|g l/g',
  'C2H6+O2>CO2+H2O': 'g g|g l/g', 'Mg+HCl>MgCl2+H2': 's aq|aq g', 'Al+Fe2O3>Al2O3+Fe': 's s|s s/l',
  'CaCO3+HCl>CaCl2+H2O+CO2': 's aq|aq l g', 'NaOH+H2SO4>Na2SO4+H2O': 'aq aq|aq l', 'NH3+O2>NO+H2O': 'g g|g g/l',
  'SO2+O2>SO3': 'g g|g', 'C2H5OH+O2>CO2+H2O': 'l g|g l/g', 'Cu+HNO3>Cu(NO3)2+NO+H2O': 's aq|aq g l',
  'AgNO3+NaCl>AgCl+NaNO3': 'aq aq|s aq', 'Pb(NO3)2+KI>PbI2+KNO3': 'aq aq|s aq', 'K+H2O>KOH+H2': 's l|aq g',
  'H2O2>H2O+O2': 'l/aq|l g', 'H2+Cl2>HCl': 'g g|g', 'Al+O2>Al2O3': 's g|s', 'C4H10+O2>CO2+H2O': 'g g|g l/g',
  'Ca(OH)2+H3PO4>Ca3(PO4)2+H2O': 'aq/s aq|s l', 'Fe2O3+HCl>FeCl3+H2O': 's aq|aq l', 'Al+HCl>AlCl3+H2': 's aq|aq g',
  'Li+O2>Li2O': 's g|s', 'CuO+H2>Cu+H2O': 's g|s g/l', 'Na2CO3+HCl>NaCl+H2O+CO2': 's/aq aq|aq l g', 'P4+O2>P4O10': 's g|s',
  'Ca+H2O>Ca(OH)2+H2': 's l|aq/s g', 'H2S+O2>SO2+H2O': 'g g|g g/l'
};
const rKey = R => R[0].map(x => x[1]).join('+') + '>' + R[1].map(x => x[1]).join('+');
function rStates(R) {
  const v = RSTATES[rKey(R)]; if (!v) return null;
  const [l, r] = v.split('|').map(s => s.split(' ').map(x => x.split('/')));
  return [l, r];
}
const eqInlineS = R => {
  const st = rStates(R);
  const side = (arr, ss) => arr.map(([c, f], i) => (c > 1 ? c + ' ' : '') + fmtF(f) + '(' + ss[i][0] + ')').join(' + ');
  return `${side(R[0], st[0])} → ${side(R[1], st[1])}`;
};

/* =========================================================
   OMRÅDE: Likevekt
   ========================================================= */
/* [reaktanter], [produkter], ΔH (kJ) ; hver art: [koeff, formel, tilstand] */
const EQUIL = [
  [[[1,'N2','g'],[3,'H2','g']], [[2,'NH3','g']], -92],
  [[[2,'SO2','g'],[1,'O2','g']], [[2,'SO3','g']], -198],
  [[[1,'H2','g'],[1,'I2','g']], [[2,'HI','g']], -9],
  [[[1,'N2O4','g']], [[2,'NO2','g']], 57],
  [[[2,'NO','g'],[1,'O2','g']], [[2,'NO2','g']], -114],
  [[[1,'CO','g'],[1,'H2O','g']], [[1,'CO2','g'],[1,'H2','g']], -41],
  [[[1,'PCl5','g']], [[1,'PCl3','g'],[1,'Cl2','g']], 88],
  [[[1,'CH4','g'],[1,'H2O','g']], [[1,'CO','g'],[3,'H2','g']], 206],
  [[[1,'N2','g'],[1,'O2','g']], [[2,'NO','g']], 181],
  [[[2,'H2','g'],[1,'CO','g']], [[1,'CH3OH','g']], -91]
];
const EQUIL_HET = [
  [[[1,'CaCO3','s']], [[1,'CaO','s'],[1,'CO2','g']], 178],
  [[[1,'C','s'],[1,'H2O','g']], [[1,'CO','g'],[1,'H2','g']], 131],
  [[[1,'CH3COOH','aq'],[1,'H2O','l']], [[1,'CH3COO^-','aq'],[1,'H3O^+','aq']], null],
  [[[1,'NH3','aq'],[1,'H2O','l']], [[1,'NH4^+','aq'],[1,'OH^-','aq']], null],
  [[[1,'Fe^3+','aq'],[1,'SCN^-','aq']], [[1,'FeSCN^2+','aq']], null],
  [[[1,'AgCl','s']], [[1,'Ag^+','aq'],[1,'Cl^-','aq']], 65],
  [[[1,'Fe3O4','s'],[4,'H2','g']], [[3,'Fe','s'],[4,'H2O','g']], 151],
  [[[1,'CO2','g'],[1,'H2O','l']], [[1,'H2CO3','aq']], null]
];
Object.assign(RNAMES, {NO2:'nitrogendioksid', N2O4:'dinitrogentetraoksid', HI:'hydrogenjodid', PCl5:'fosforpentaklorid',
  PCl3:'fosfortriklorid', CH3OH:'metanol'});
const eqEq = (R, states = true) => {
  const side = arr => arr.map(([c, f, s]) => (c > 1 ? c + ' ' : '') + fmtF(f) + (states ? '(' + s + ')' : '')).join(' + ');
  return `<div class="eq">${side(R[0])} ⇌ ${side(R[1])}</div><br>`;
};
const inK = sp => sp[2] === 'g' || sp[2] === 'aq';
const conc = (sp) => `[${fmtF(sp[1])}]` + (sp[0] > 1 ? `<sup>${sp[0]}</sup>` : '');
const prodTerm = arr => arr.length ? arr.map(conc).join(' · ') : '1';
const fracH = (n, d) => d === '1' ? `<span class="kexpr">K = ${n}</span>` : `<span class="kexpr">K = <span class="frac"><span>${n}</span><span>${d}</span></span></span>`;
function kExpr(R) { return fracH(prodTerm(R[1].filter(inK)), prodTerm(R[0].filter(inK))); }

function genLikevekt(level) {
  if (level === 1 || (level === 3 && Math.random() < 0.35)) {
    const het = level === 3, R = het ? pick(EQUIL_HET) : pick(EQUIL);
    const right = kExpr(R);
    const cands = new Set([right]);
    const all = [...R[0], ...R[1]];
    cands.add(fracH(prodTerm(R[0].filter(inK)), prodTerm(R[1].filter(inK))));                                  // snudd
    cands.add(fracH(R[1].filter(inK).map(s => (s[0] > 1 ? s[0] + '[' : '[') + fmtF(s[1]) + ']').join(' · ') || '1',
      R[0].filter(inK).map(s => (s[0] > 1 ? s[0] + '[' : '[') + fmtF(s[1]) + ']').join(' · ') || '1'));          // koeffisient som faktor
    if (all.some(s => !inK(s))) cands.add(fracH(prodTerm(R[1]), prodTerm(R[0])));                              // med faste stoffer/væske
    cands.add(fracH(R[1].filter(inK).map(conc).join(' + ') || '1', R[0].filter(inK).map(conc).join(' + ') || '1')); // sum i stedet for produkt
    const opts = shuffle([...cands].slice(0, 4));
    const excl = all.filter(s => !inK(s)).map(s => `${fmtF(s[1])}(${s[2]})`);
    return {
      kind: 'choice', maxWrong: 1, wide: true,
      prompt: eqEq(R) + 'Hvilket uttrykk er riktig for likevektskonstanten K?',
      options: opts.map(o => ({ value: o, html: o })), answerHTML: right, hint: '',
      solution: `<p>Produktene står i telleren og reaktantene i nevneren. Koeffisientene blir eksponenter.</p>` +
        (excl.length ? `<p>Faste stoffer og rene væsker (${excl.join(', ')}) tas ikke med i uttrykket.</p>` : '') + `<p>${right}</p>`,
      check: v => v === right ? { ok: true } : { ok: false, msg: 'Feil.' }
    };
  }
  if (level === 2 || Math.random() < 0.55) {
    const pool = level === 3 ? [...EQUIL, ...EQUIL_HET.filter(r => r[2] !== null)] : EQUIL;
    const R = pick(pool), [re, pr, dH] = R;
    const gasL = re.filter(s => s[2] === 'g').reduce((t, s) => t + s[0], 0), gasR = pr.filter(s => s[2] === 'g').reduce((t, s) => t + s[0], 0);
    const changes = [];
    [...re.map(s => [s, 'r']), ...pr.map(s => [s, 'p'])].forEach(([s, side]) => {
      if (!inK(s)) { changes.push([`Det tilsettes mer ${fmtF(s[1])}(${s[2]}).`, 'ingen', `${fmtF(s[1])} er et fast stoff og påvirker ikke likevekten.`]); return; }
      const toR = side === 'r';
      changes.push([`Konsentrasjonen av ${fmtF(s[1])} økes.`, toR ? 'høyre' : 'venstre', `Likevekten motvirker endringen ved å bruke opp ${fmtF(s[1])}, altså mot ${toR ? 'produktsiden' : 'reaktantsiden'}.`]);
      changes.push([`${fmtF(s[1])} fjernes fra systemet.`, toR ? 'venstre' : 'høyre', `Likevekten motvirker endringen ved å danne mer ${fmtF(s[1])}, altså mot ${toR ? 'reaktantsiden' : 'produktsiden'}.`]);
    });
    const pr0 = gasL === gasR ? 'ingen' : gasL > gasR ? 'høyre' : 'venstre';
    const gasTxt = `Det er ${gasL} mol gass på venstre side og ${gasR} mol gass på høyre side.`;
    changes.push(['Trykket økes ved at volumet minskes.', pr0, gasTxt + (pr0 === 'ingen' ? ' Like mange mol gass, så trykket påvirker ikke likevekten.' : ' Økt trykk forskyver likevekten mot siden med færrest mol gass.')]);
    const pr1 = pr0 === 'ingen' ? 'ingen' : pr0 === 'høyre' ? 'venstre' : 'høyre';
    changes.push(['Trykket senkes ved at volumet økes.', pr1, gasTxt + (pr1 === 'ingen' ? ' Like mange mol gass, så trykket påvirker ikke likevekten.' : ' Lavere trykk forskyver likevekten mot siden med flest mol gass.')]);
    if (dH !== null) {
      const exo = dH < 0;
      changes.push(['Temperaturen økes.', exo ? 'venstre' : 'høyre', `Reaksjonen mot høyre er ${exo ? 'eksoterm' : 'endoterm'} (ΔH = ${kJ(dH)} kJ). Økt temperatur forskyver likevekten i endoterm retning, altså mot ${exo ? 'venstre' : 'høyre'}.`]);
      changes.push(['Temperaturen senkes.', exo ? 'høyre' : 'venstre', `Reaksjonen mot høyre er ${exo ? 'eksoterm' : 'endoterm'} (ΔH = ${kJ(dH)} kJ). Lavere temperatur forskyver likevekten i eksoterm retning, altså mot ${exo ? 'høyre' : 'venstre'}.`]);
    }
    changes.push(['Det tilsettes en katalysator.', 'ingen', 'En katalysator øker farten begge veier like mye. Likevekten nås raskere, men forskyves ikke.']);
    const [txt, ans, why] = pick(changes);
    const lab = { 'høyre': 'Mot høyre (produktsiden)', 'venstre': 'Mot venstre (reaktantsiden)', 'ingen': 'Ingen forskyvning' };
    return choiceTask(eqEq(R) + (dH !== null ? `ΔH = ${kJ(dH)} kJ<br><br>` : '') + `${txt} Hvilken vei forskyves likevekten?`,
      Object.values(lab), lab[ans], `<p>${why}</p><p>Le Châteliers prinsipp: likevekten forskyves slik at den motvirker endringen.</p>`, 1);
  }
  // Beregn K fra likevektskonsentrasjoner
  const R = pick(EQUIL), k = pick([2, 3]);
  const cs = [...R[0], ...R[1]].map(() => roundSig(rnd(0.05, 2.5), k));
  const val = (arr, off) => arr.reduce((p, s, i) => p * Math.pow(cs[off + i], s[0]), 1);
  const K = val(R[1], R[0].length) / val(R[0], 0);
  const lines = [...R[0], ...R[1]].map((s, i) => `[${fmtF(s[1])}] = ${fmtNum(cs[i], k)} mol/L`).join(', ');
  const sub = (arr, off) => arr.map((s, i) => `${fmtNum(cs[off + i], k)}${s[0] > 1 ? `<sup>${s[0]}</sup>` : ''}`).join(' · ');
  return numTask({
    prompt: eqEq(R) + `Ved likevekt er ${lines}. Beregn likevektskonstanten K.`,
    expected: K, sig: k, unit: '', hint: 'Sett opp uttrykket for K (produkter over reaktanter, koeffisientene som eksponenter), og sett inn konsentrasjonene.',
    solution: `<p>${kExpr(R)}</p><p>K = ${R[0].length ? `(${sub(R[1], R[0].length)}) / (${sub(R[0], 0)})` : ''} = <b>${fmtNum(K, k)}</b></p>`
  });
}

/* =========================================================
   OMRÅDE: Periodesystemet
   ========================================================= */
const ELS = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr'.split(' ');
const ELN = 'hydrogen helium litium beryllium bor karbon nitrogen oksygen fluor neon natrium magnesium aluminium silisium fosfor svovel klor argon kalium kalsium scandium titan vanadium krom mangan jern kobolt nikkel kobber sink gallium germanium arsen selen brom krypton'.split(' ');
const EN = [2.1,null,1.0,1.5,2.0,2.5,3.0,3.5,4.0,null,0.9,1.2,1.5,1.8,2.1,2.5,3.0,null,0.8,1.0,1.3,1.5,1.6,1.6,1.5,1.8,1.9,1.9,1.9,1.6,1.6,1.8,2.0,2.4,2.8,null];
const RAD = [31,28,128,96,84,76,71,66,57,58,166,141,121,111,107,105,102,106,203,176,170,160,153,139,139,132,126,124,132,122,122,120,119,120,120,116];
const IE = [1312,2372,520,900,801,1086,1402,1314,1681,2081,496,738,578,787,1012,1000,1251,1521,419,590,633,659,651,653,717,762,760,737,745,906,579,762,947,941,1140,1351];
const ORB = [['1s',2],['2s',2],['2p',6],['3s',2],['3p',6],['4s',2],['3d',10],['4p',6]];
function econf(Z) { const out = []; let left = Z; for (const [o, cap] of ORB) { if (!left) break; const n = Math.min(cap, left); out.push([o, n]); left -= n; } return out; }
const confHTML = c => c.map(([o, n]) => `${o}<sup>${n}</sup>`).join(' ');
const NOBLE = { He: 2, Ne: 10, Ar: 18 };
function parseConf(s) {
  let t = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => SUP[c]).replace(/\^/g, '').replace(/\s+/g, '');
  const m = /^\[(He|Ne|Ar)\]/i.exec(t); let base = {};
  if (m) { const key = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(); econf(NOBLE[key]).forEach(([o, n]) => base[o] = n); t = t.slice(m[0].length); }
  const re = /(\d)(s)([12])|(\d)(p)([1-6])|(\d)(d)(10|[1-9])/gi; let mm, used = '';
  while ((mm = re.exec(t))) { const g = mm.slice(1).filter(x => x !== undefined); const o = g[0] + g[1].toLowerCase(); base[o] = (base[o] || 0) + +g[2]; used += mm[0]; }
  if (used.length !== t.length) return null;
  return base;
}
const group = Z => { const c = econf(Z), last = c[c.length - 1][0], n = +last[0];
  if (Z === 2) return 18; if (last.endsWith('s')) return c[c.length - 1][1]; if (last.endsWith('d')) return 2 + c[c.length - 1][1]; return 12 + c[c.length - 1][1]; };
const period = Z => Math.max(...econf(Z).map(([o]) => +o[0]));
const valence = Z => { const g = group(Z); return g <= 2 ? g : g >= 13 ? g - 10 : null; };
const elName = Z => `${ELN[Z - 1]} (${ELS[Z - 1]})`;

function genPeriodesystem(level) {
  if (level === 1 || level === 2) {
    const type = level === 1 ? pick(['conf', 'conf', 'val']) : pick(['conf', 'rev', 'rev']);
    let Z;
    if (type === 'val') {
      do { Z = randInt(1, 20); } while (Z === 2 || valence(Z) === null);
      const v = valence(Z);
      return numTask({
        prompt: `Hvor mange valenselektroner har ${elName(Z)}?`, expected: v, sig: 1, unit: '', sigCheck: false, tol: 0, answer: String(v),
        hint: 'Valenselektronene er elektronene i det ytterste skallet. For hovedgruppene: gruppe 1–2 har 1–2, gruppe 13–18 har 3–8.',
        solution: `<p>${ELS[Z - 1]}: ${confHTML(econf(Z))}</p><p>${ELS[Z - 1]} står i gruppe ${group(Z)}, periode ${period(Z)}, og har <b>${v}</b> valenselektroner.</p>`
      });
    }
    do { Z = level === 1 ? randInt(1, 20) : randInt(21, 36); } while (Z === 24 || Z === 29);
    if (type === 'rev') Z = randInt(3, 36);
    while (type === 'rev' && (Z === 24 || Z === 29)) Z = randInt(3, 36);
    const c = econf(Z), target = {}; c.forEach(([o, n]) => target[o] = n);
    if (type === 'rev') {
      return {
        kind: 'name', prompt: `Hvilket grunnstoff har elektronkonfigurasjonen ${confHTML(c)}?`, answerHTML: elName(Z),
        hint: 'Legg sammen alle elektronene – det gir atomnummeret.',
        solution: `<p>Antall elektroner: ${c.map(x => x[1]).join(' + ')} = ${Z}. Atomnummer ${Z} er <b>${elName(Z)}</b>, i gruppe ${group(Z)} og periode ${period(Z)}.</p>`,
        check(inp) {
          const v = inp.trim(); if (!v) return { ok: false, noCount: true, msg: 'Skriv navn eller symbol.' };
          if (v === ELS[Z - 1] || v.toLowerCase() === ELN[Z - 1]) return { ok: true };
          if (v.toLowerCase() === ELS[Z - 1].toLowerCase()) return { ok: false, msg: 'Sjekk store og små bokstaver i symbolet.' };
          const i = ELS.indexOf(v) >= 0 ? ELS.indexOf(v) : ELN.indexOf(v.toLowerCase());
          if (i >= 0) return { ok: false, msg: `${ELS[i]} har ${i + 1} elektroner. Tell elektronene på nytt.` };
          return { ok: false, msg: 'Feil – prøv igjen.' };
        }
      };
    }
    return {
      kind: 'conf', prompt: `Skriv elektronkonfigurasjonen for ${elName(Z)}, Z = ${Z}.`, answerHTML: confHTML(c),
      hint: 'Fyll orbitalene i rekkefølgen 1s 2s 2p 3s 3p 4s 3d 4p. s tar 2, p tar 6 og d tar 10 elektroner. Skriv f.eks. 1s2 2s2 2p6.',
      solution: `<p>${Z} elektroner fylles i rekkefølgen 1s 2s 2p 3s 3p 4s 3d 4p:</p><p><b>${confHTML(c)}</b></p>` +
        (Z > 2 ? `<p>Kortform: [${Z > 18 ? 'Ar' : Z > 10 ? 'Ne' : 'He'}] ${confHTML(c.filter(([o]) => !econf(Z > 18 ? 18 : Z > 10 ? 10 : 2).some(([p]) => p === o)))}</p>` : ''),
      check(inp) {
        if (!inp.trim()) return { ok: false, noCount: true, msg: 'Skriv konfigurasjonen, f.eks. 1s2 2s2 2p6.' };
        const p = parseConf(inp);
        if (!p) return { ok: false, noCount: true, msg: 'Klarte ikke å lese konfigurasjonen. Skriv f.eks. 1s2 2s2 2p6 3s1 eller [Ne] 3s1.' };
        const keys = new Set([...Object.keys(p), ...Object.keys(target)]);
        if ([...keys].every(k => (p[k] || 0) === (target[k] || 0))) return { ok: true };
        const tot = Object.values(p).reduce((a, b) => a + b, 0);
        if (tot !== Z) return { ok: false, msg: `Du har ${tot} elektroner, men ${ELS[Z - 1]} har ${Z}.` };
        const cap = { s: 2, p: 6, d: 10 };
        if (Object.entries(p).some(([o, n]) => n > cap[o[1]])) return { ok: false, msg: 'En orbital har for mange elektroner: s tar maks 2, p maks 6 og d maks 10.' };
        return { ok: false, msg: 'Riktig antall elektroner, men sjekk rekkefølgen orbitalene fylles i (4s fylles før 3d).' };
      }
    };
  }
  // Nivå 3: trender
  const prop = pick(['rad', 'en', 'ie']);
  const PROP = { rad: ['størst atomradius', RAD, 1], en: ['høyest elektronegativitet', EN, 1], ie: ['høyest (første) ioniseringsenergi', IE, 1] };
  const main = []; for (let Z = 1; Z <= 36; Z++) if (Z < 21 || Z > 30) main.push(Z);
  let A, B, same;
  for (let t = 0; t < 500; t++) {
    A = pick(main); B = pick(main); if (A === B) continue;
    if (prop === 'en' && (EN[A - 1] === null || EN[B - 1] === null)) continue;
    if (prop === 'rad' && (group(A) === 18 || group(B) === 18)) continue;
    const sp = period(A) === period(B), sg = group(A) === group(B);
    if (!sp && !sg) continue;
    same = sp ? 'periode' : 'gruppe';
    const [lo, hi] = sp ? (group(A) < group(B) ? [A, B] : [B, A]) : (period(A) < period(B) ? [A, B] : [B, A]); // lo = venstre / øverst
    const arr = PROP[prop][1];
    const predicted = prop === 'rad' ? (sp ? lo : hi) : (sp ? hi : lo);
    const other = predicted === A ? B : A;
    if (arr[predicted - 1] > arr[other - 1]) break;
  }
  const arr = PROP[prop][1], win = arr[A - 1] > arr[B - 1] ? A : B, los = win === A ? B : A;
  const why = {
    rad: same === 'periode' ? `${ELS[win - 1]} og ${ELS[los - 1]} har elektroner i like mange skall, men ${ELS[los - 1]} har større kjerneladning som trekker elektronene nærmere kjernen. Derfor har ${ELS[win - 1]} størst radius.`
      : `${ELS[win - 1]} har flere elektronskall enn ${ELS[los - 1]}, så de ytterste elektronene er lenger fra kjernen.`,
    en: same === 'periode' ? `${ELS[win - 1]} har større kjerneladning og mindre radius enn ${ELS[los - 1]}, så atomet trekker sterkere på elektronene i en binding.`
      : `${ELS[win - 1]} har færre skall, så valenselektronene er nærmere kjernen og blir trukket sterkere (mindre skjerming).`,
    ie: same === 'periode' ? `${ELS[win - 1]} har større kjerneladning og mindre radius, så det ytterste elektronet holdes hardere og krever mer energi å fjerne.`
      : `Hos ${ELS[win - 1]} er det ytterste elektronet nærmere kjernen og mindre skjermet enn hos ${ELS[los - 1]}, så det krever mer energi å fjerne det.`
  }[prop];
  const unit = { rad: 'pm', en: '', ie: 'kJ/mol' }[prop];
  const fmt = Z => String(arr[Z - 1]).replace('.', ',') + (unit ? ' ' + unit : '');
  return choiceTask(`${ELS[A - 1]} og ${ELS[B - 1]} står i samme ${same}. Hvilket grunnstoff har ${PROP[prop][0]}?`,
    shuffle([elName(A), elName(B)]), elName(win),
    `<p>${why}</p><p>Tabellverdier: ${ELS[win - 1]} ${fmt(win)}, ${ELS[los - 1]} ${fmt(los)}.</p>`, 1);
}

/* =========================================================
   OMRÅDE: Bindingstyper
   ========================================================= */
const BOND_LIMITS = 'ΔEN &lt; 0,5: upolar kovalent &nbsp;·&nbsp; 0,5–1,7: polar kovalent &nbsp;·&nbsp; &gt; 1,7: ionisk';
const BT = { up: 'Upolar kovalent binding', pol: 'Polar kovalent binding', ion: 'Ionebinding', met: 'Metallbinding' };
const isMetal = Z => [3, 4, 11, 12, 13, 19, 20].includes(Z) || (Z >= 21 && Z <= 31);
const zOf = s => ELS.indexOf(s) + 1;
const bType = (a, b) => { if (isMetal(a) && isMetal(b)) return 'met'; const d = Math.abs(EN[a - 1] - EN[b - 1]); return d < 0.5 ? 'up' : d <= 1.7 ? 'pol' : 'ion'; };
const enTable = Zs => tableHTML(['Grunnstoff', 'Elektronegativitet'], [...new Set(Zs)].map(Z => [ELS[Z - 1], String(EN[Z - 1]).replace('.', ',')]));
const dEN = (a, b) => Math.abs(EN[a - 1] - EN[b - 1]);
const COMPOUNDS = [
  ['NaCl', 'Na', 'Cl'], ['MgO', 'Mg', 'O'], ['KBr', 'K', 'Br'], ['CaCl2', 'Ca', 'Cl'], ['LiF', 'Li', 'F'], ['K2O', 'K', 'O'],
  ['HCl', 'H', 'Cl'], ['H2O', 'H', 'O'], ['NH3', 'N', 'H'], ['CO2', 'C', 'O'], ['SO2', 'S', 'O'], ['PCl3', 'P', 'Cl'], ['CCl4', 'C', 'Cl'],
  ['CH4', 'C', 'H'], ['Cl2', 'Cl', 'Cl'], ['O2', 'O', 'O'], ['N2', 'N', 'N'], ['H2', 'H', 'H'], ['CS2', 'C', 'S'], ['PH3', 'P', 'H'],
  ['Cu', 'Cu', 'Cu'], ['Fe', 'Fe', 'Fe'], ['Al', 'Al', 'Al'], ['Na', 'Na', 'Na'], ['Mg', 'Mg', 'Mg'], ['Zn', 'Zn', 'Zn']
];
function genBinding(level) {
  const pairOK = (a, b) => { const d = dEN(a, b); return Math.abs(d - 0.5) > 0.12 && Math.abs(d - 1.7) > 0.15; };
  if (level === 1) {
    let a, b; const cand = [1, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17, 19, 20, 35];
    do { a = pick(cand); b = pick(cand); } while (a === b || (isMetal(a) && isMetal(b)) || ((a === 1 || b === 1) && (isMetal(a) || isMetal(b) || a === 9 || b === 9)) || !pairOK(a, b));
    const t = bType(a, b), d = dEN(a, b);
    return choiceTask(`Hvilken type binding dannes mellom ${ELS[a - 1]} og ${ELS[b - 1]}?<p class="help" style="font-size:.9rem">Grenser: ${BOND_LIMITS}</p>` + enTable([a, b]),
      [BT.up, BT.pol, BT.ion], BT[t],
      `<p>ΔEN = |${String(EN[a - 1]).replace('.', ',')} − ${String(EN[b - 1]).replace('.', ',')}| = ${d.toFixed(2).replace('.', ',')}</p><p>Det gir <b>${BT[t].toLowerCase()}</b>.</p>`, 1);
  }
  if (level === 2) {
    if (Math.random() < 0.55) {
      let C; do { C = pick(COMPOUNDS); } while (!pairOK(zOf(C[1]), zOf(C[2])) && C[1] !== C[2]);
      const a = zOf(C[1]), b = zOf(C[2]), t = C[1] === C[2] ? (isMetal(a) ? 'met' : 'up') : bType(a, b);
      const sol = t === 'met' ? `<p>${fmtF(C[0])} er et metall. Metallatomene holdes sammen av metallbinding: positive metallioner i et «hav» av frie elektroner.</p>`
        : C[1] === C[2] ? `<p>To like atomer har samme elektronegativitet (ΔEN = 0), så bindingen er <b>upolar kovalent</b>.</p>`
        : `<p>ΔEN mellom ${C[1]} og ${C[2]} = ${dEN(a, b).toFixed(2).replace('.', ',')}, som gir <b>${BT[t].toLowerCase()}</b>.</p>`;
      return choiceTask(`Hvilken type binding finnes i ${fmtF(C[0])}?<p class="help" style="font-size:.9rem">Grenser: ${BOND_LIMITS}</p>` + (t === 'met' || C[1] === C[2] ? '' : enTable([a, b])),
        Object.values(BT), BT[t], sol, 1);
    }
    let a, b; const cand = [1, 5, 6, 7, 8, 9, 14, 15, 16, 17, 35];
    do { a = pick(cand); b = pick(cand); } while (a === b || dEN(a, b) < 0.3);
    const neg = EN[a - 1] > EN[b - 1] ? a : b, pos = neg === a ? b : a;
    return choiceTask(`Hvilket atom får negativ delladning (δ<sup>−</sup>) i bindingen ${ELS[a - 1]}–${ELS[b - 1]}?` + enTable([a, b]),
      shuffle([ELS[a - 1], ELS[b - 1]]), ELS[neg - 1],
      `<p>${ELS[neg - 1]} har høyest elektronegativitet og trekker elektronparet mot seg. ${ELS[neg - 1]} får δ<sup>−</sup> og ${ELS[pos - 1]} får δ<sup>+</sup>.</p>`, 1);
  }
  if (Math.random() < 0.5) {
    const cand = ['C–H', 'O–H', 'N–H', 'H–F', 'H–Cl', 'C–O', 'C–Cl', 'C–N', 'S–H', 'P–H', 'C–F', 'H–Br'];
    let opts; do { opts = shuffle(cand.slice()).slice(0, 3); } while (new Set(opts.map(b => { const [x, y] = b.split('–').map(zOf); return dEN(x, y).toFixed(2); })).size < 3);
    const d = b => { const [x, y] = b.split('–').map(zOf); return dEN(x, y); };
    const best = opts.reduce((m, b) => d(b) > d(m) ? b : m);
    const Zs = [...new Set(opts.flatMap(b => b.split('–').map(zOf)))];
    return choiceTask('Hvilken av bindingene er mest polar?' + enTable(Zs), opts, best,
      `<p>Størst forskjell i elektronegativitet gir mest polar binding: ${opts.map(b => `${b}: ΔEN = ${d(b).toFixed(2).replace('.', ',')}`).join(', ')}.</p><p>Mest polar: <b>${best}</b></p>`, 1);
  }
  const ION = [['NaCl', 801], ['MgO', 2852], ['KBr', 734], ['CaCl2', 772], ['KCl', 770]], MOL = [['HCl', -114], ['H2O', 0], ['CH4', -182], ['CO2', -56], ['Cl2', -101], ['NH3', -78]], MET = [['Cu', 1085], ['Fe', 1538], ['Al', 660]];
  const q = pick(['mp', 'solid', 'melt']);
  if (q === 'mp') {
    const I = pick(ION), M = pick(MOL);
    return choiceTask('Hvilket av stoffene har høyest smeltepunkt?', shuffle([fmtF(I[0]), fmtF(M[0])]), fmtF(I[0]),
      `<p>${fmtF(I[0])} er et salt med sterke ionebindinger i hele krystallgitteret. ${fmtF(M[0])} består av molekyler som bare holdes sammen av svake bindinger mellom molekylene.</p><p>Smeltepunkter: ${fmtF(I[0])} ${I[1]} °C, ${fmtF(M[0])} ${String(M[1]).replace('-', '−')} °C.</p>`, 1);
  }
  const I = pick(ION), M = pick(MOL), E = pick(MET);
  const opts = shuffle([fmtF(I[0]), fmtF(M[0]), fmtF(E[0])]);
  if (q === 'solid') return choiceTask('Hvilket av stoffene leder elektrisk strøm i fast form?', opts, fmtF(E[0]),
    `<p>${fmtF(E[0])} er et metall med frie elektroner som kan bevege seg. I fast ${fmtF(I[0])} sitter ionene fast i gitteret, og ${fmtF(M[0])} består av nøytrale molekyler.</p>`, 1);
  return choiceTask('Hvilket av stoffene leder strøm i smeltet form, men ikke i fast form?', opts, fmtF(I[0]),
    `<p>${fmtF(I[0])} er et salt. I smeltet form kan ionene bevege seg fritt og lede strøm, men i fast form sitter de fast. ${fmtF(E[0])} leder også i fast form, og ${fmtF(M[0])} har ingen ioner.</p>`, 1);
}

/* =========================================================
   Konsentrasjon: andre enheter (nivå 3)
   ========================================================= */
function genKonsAndre() {
  const type = pick(['gL', 'molToGL', 'massepst', 'volpst', 'ppm']);
  if (type === 'gL' || type === 'molToGL') {
    const s = pick(SUBST.filter(x => x.sol)), M = molarMass(s.f);
    if (type === 'gL') {
      const km = kPick(), m = genGiven(0.5, 50, km), { v: VmL, k: kV } = genVmL(), c = m / (VmL / 1000), sig = Math.min(km, kV);
      return numTask({ prompt: `${fmtNum(m, km)} g ${sname(s)} løses i vann til ${fmtNum(VmL, kV)} mL løsning. Hva er konsentrasjonen i g/L?`,
        expected: c, sig, unit: 'g/L', hint: 'Konsentrasjon i g/L = masse (g) / volum (L).',
        solution: `<p>c = ${fmtNum(m, km)} g / ${fmtNum(VmL / 1000, kV)} L = <b>${fmtNum(c, sig)} g/L</b></p>` });
    }
    const kc = kPick(), c = genGiven(0.0100, 2.00, kc), g = c * M, toGL = Math.random() < 0.5;
    if (toGL) return numTask({ prompt: `En løsning av ${sname(s)} har konsentrasjon ${fmtNum(c, kc)} mol/L. Hva er konsentrasjonen i g/L?`,
      expected: g, sig: kc, unit: 'g/L', hint: 'Gang med molar masse: g/L = mol/L · g/mol.',
      solution: `<p>${mLine(s.f)}</p><p>${fmtNum(c, kc)} mol/L · ${fmt2(M)} g/mol = <b>${fmtNum(g, kc)} g/L</b></p>` });
    const gg = genGiven(1, 100, kc), cc = gg / M;
    return numTask({ prompt: `En løsning av ${sname(s)} har konsentrasjon ${fmtNum(gg, kc)} g/L. Hva er konsentrasjonen i mol/L?`,
      expected: cc, sig: kc, unit: U.c, hint: 'Del på molar masse: mol/L = (g/L) / (g/mol).',
      solution: `<p>${mLine(s.f)}</p><p>${fmtNum(gg, kc)} g/L / ${fmt2(M)} g/mol = <b>${fmtNum(cc, kc)} mol/L</b></p>` });
  }
  if (type === 'massepst') {
    const s = pick(SUBST.filter(x => x.sol && x.t !== 'mol' || x.f === 'C6H12O6' || x.f === 'C12H22O11'));
    const k = 3, ms = genGiven(1, 40, k), mw = genGiven(50, 400, k), p = ms / (ms + mw) * 100;
    return numTask({ prompt: `${fmtNum(ms, k)} g ${sname(s)} løses i ${fmtNum(mw, k)} g vann. Hva er masseprosenten av ${esc(s.n)} i løsningen?`,
      expected: p, sig: k, unit: '%', hint: 'Masseprosent = masse løst stoff / masse av hele løsningen · 100 %. Husk at løsningen = løst stoff + vann.',
      solution: `<p>Masse løsning = ${fmtNum(ms, k)} g + ${fmtNum(mw, k)} g = ${fmtNum(ms + mw, 4)} g</p><p>Masseprosent = ${fmtNum(ms, k)} / ${fmtNum(ms + mw, 4)} · 100 % = <b>${fmtNum(p, k)} %</b></p>` });
  }
  if (type === 'volpst') {
    const drink = pick([['en flaske øl', 330, [4.5, 4.7, 6.0]], ['et glass vin', 150, [12.0, 13.5, 14.0]], ['en flaske rusbrus', 275, [4.5, 4.7]]]);
    const back = Math.random() < 0.5, pct = pick(drink[2]), V = drink[1], ve = V * pct / 100;
    if (!back) return numTask({ prompt: `${drink[0][0].toUpperCase() + drink[0].slice(1)} (${V} mL) inneholder ${fmtNum(ve, 3)} mL etanol. Hva er volumprosenten av etanol?`,
      expected: pct, sig: 3, unit: '%', hint: 'Volumprosent = volum av stoffet / totalvolum · 100 %.',
      solution: `<p>${fmtNum(ve, 3)} mL / ${V} mL · 100 % = <b>${fmtNum(pct, 3)} %</b></p>` });
    return numTask({ prompt: `${drink[0][0].toUpperCase() + drink[0].slice(1)} (${V} mL) inneholder ${String(pct).replace('.', ',')} volumprosent etanol. Hvor mange mL etanol er det?`,
      expected: ve, sig: 3, unit: U.mL, hint: 'Volum etanol = volumprosent / 100 · totalvolum.',
      solution: `<p>${String(pct).replace('.', ',')} / 100 · ${V} mL = <b>${fmtNum(ve, 3)} mL</b></p>` });
  }
  const st = pick([['bly', 'Pb'], ['nitrat', 'NO3^-'], ['kobber', 'Cu'], ['fluorid', 'F^-'], ['jern', 'Fe']]);
  const k = 2, mg = genGiven(0.010, 5, k), V = pick([250, 500, 1000, 2000]), ppm = mg / (V / 1000);
  return numTask({ prompt: `En vannprøve på ${V} mL inneholder ${fmtNum(mg, k)} mg ${st[0]} (${fmtF(st[1])}). Hva er konsentrasjonen i ppm (mg/L)?`,
    expected: ppm, sig: k, unit: 'ppm', hint: 'I fortynnede vannløsninger er 1 ppm = 1 mg/L. Del massen i mg på volumet i liter.',
    solution: `<p>${fmtNum(mg, k)} mg / ${fmtNum(V / 1000, 4)} L = <b>${fmtNum(ppm, k)} mg/L = ${fmtNum(ppm, k)} ppm</b></p>` });
}

/* =========================================================
   OMRÅDE (Kjemi 2): Oksidasjonstall og redoks
   ========================================================= */
/* f: formel (ladning med ^), ox: oksidasjonstall per grunnstoff, ask: hva det spørres om, l: nivå */
const OXS = [
  {f:'H2O', ox:{H:1,O:-2}, ask:['O'], l:1}, {f:'Na', ox:{Na:0}, ask:['Na'], l:1}, {f:'Cl2', ox:{Cl:0}, ask:['Cl'], l:1},
  {f:'O2', ox:{O:0}, ask:['O'], l:1}, {f:'Fe^3+', ox:{Fe:3}, ask:['Fe'], l:1}, {f:'S^2-', ox:{S:-2}, ask:['S'], l:1},
  {f:'NaCl', ox:{Na:1,Cl:-1}, ask:['Cl','Na'], l:1}, {f:'MgO', ox:{Mg:2,O:-2}, ask:['Mg'], l:1}, {f:'Al2O3', ox:{Al:3,O:-2}, ask:['Al'], l:1},
  {f:'FeCl3', ox:{Fe:3,Cl:-1}, ask:['Fe'], l:1}, {f:'FeO', ox:{Fe:2,O:-2}, ask:['Fe'], l:1}, {f:'Fe2O3', ox:{Fe:3,O:-2}, ask:['Fe'], l:1},
  {f:'CuO', ox:{Cu:2,O:-2}, ask:['Cu'], l:1}, {f:'Cu2O', ox:{Cu:1,O:-2}, ask:['Cu'], l:1}, {f:'SO2', ox:{S:4,O:-2}, ask:['S'], l:1},
  {f:'SO3', ox:{S:6,O:-2}, ask:['S'], l:1}, {f:'H2S', ox:{H:1,S:-2}, ask:['S'], l:1}, {f:'H2SO4', ox:{H:1,S:6,O:-2}, ask:['S'], l:1},
  {f:'HNO3', ox:{H:1,N:5,O:-2}, ask:['N'], l:1}, {f:'NO2', ox:{N:4,O:-2}, ask:['N'], l:1}, {f:'NO', ox:{N:2,O:-2}, ask:['N'], l:1},
  {f:'NH3', ox:{N:-3,H:1}, ask:['N'], l:1}, {f:'CO2', ox:{C:4,O:-2}, ask:['C'], l:1}, {f:'CO', ox:{C:2,O:-2}, ask:['C'], l:1},
  {f:'HCl', ox:{H:1,Cl:-1}, ask:['Cl'], l:1}, {f:'SO4^2-', ox:{S:6,O:-2}, ask:['S'], l:1}, {f:'NH4^+', ox:{N:-3,H:1}, ask:['N'], l:1},
  {f:'NO3^-', ox:{N:5,O:-2}, ask:['N'], l:1}, {f:'CO3^2-', ox:{C:4,O:-2}, ask:['C'], l:1}, {f:'H3PO4', ox:{H:1,P:5,O:-2}, ask:['P'], l:1},
  {f:'KMnO4', ox:{K:1,Mn:7,O:-2}, ask:['Mn'], l:2}, {f:'MnO4^-', ox:{Mn:7,O:-2}, ask:['Mn'], l:2}, {f:'MnO2', ox:{Mn:4,O:-2}, ask:['Mn'], l:2},
  {f:'K2Cr2O7', ox:{K:1,Cr:6,O:-2}, ask:['Cr'], l:2}, {f:'Cr2O7^2-', ox:{Cr:6,O:-2}, ask:['Cr'], l:2}, {f:'CrO4^2-', ox:{Cr:6,O:-2}, ask:['Cr'], l:2},
  {f:'S2O3^2-', ox:{S:2,O:-2}, ask:['S'], l:2}, {f:'SO3^2-', ox:{S:4,O:-2}, ask:['S'], l:2}, {f:'NO2^-', ox:{N:3,O:-2}, ask:['N'], l:2},
  {f:'N2O', ox:{N:1,O:-2}, ask:['N'], l:2}, {f:'ClO^-', ox:{Cl:1,O:-2}, ask:['Cl'], l:2}, {f:'ClO3^-', ox:{Cl:5,O:-2}, ask:['Cl'], l:2},
  {f:'ClO4^-', ox:{Cl:7,O:-2}, ask:['Cl'], l:2}, {f:'IO3^-', ox:{I:5,O:-2}, ask:['I'], l:2}, {f:'PbO2', ox:{Pb:4,O:-2}, ask:['Pb'], l:2},
  {f:'C2O4^2-', ox:{C:3,O:-2}, ask:['C'], l:2}, {f:'VO2^+', ox:{V:5,O:-2}, ask:['V'], l:2},
  {f:'H2O2', ox:{H:1,O:-1}, ask:['O'], l:2, note:'H₂O₂ er et peroksid, så O har oksidasjonstall −1.'},
  {f:'Na2O2', ox:{Na:1,O:-1}, ask:['O'], l:2, note:'Na₂O₂ er et peroksid, så O har oksidasjonstall −1.'},
  {f:'NaH', ox:{Na:1,H:-1}, ask:['H'], l:2, note:'NaH er et metallhydrid, så H har oksidasjonstall −1.'},
  {f:'CaH2', ox:{Ca:2,H:-1}, ask:['H'], l:2, note:'CaH₂ er et metallhydrid, så H har oksidasjonstall −1.'},
  {f:'OF2', ox:{O:2,F:-1}, ask:['O'], l:2, note:'F er alltid −1. Da må O ha +2 her.'},
  {f:'CH4', ox:{C:-4,H:1}, ask:['C'], l:2}, {f:'CH3OH', ox:{C:-2,H:1,O:-2}, ask:['C'], l:2}, {f:'CH2O', ox:{C:0,H:1,O:-2}, ask:['C'], l:2},
  {f:'HCOOH', ox:{C:2,H:1,O:-2}, ask:['C'], l:2}
];
const ROM = { 1:'I', 2:'II', 3:'III', 4:'IV', 5:'V', 6:'VI', 7:'VII', 8:'VIII' };
const oxStr = n => n > 0 ? '+' + n : n < 0 ? '−' + (-n) : '0';
const chargeOf = f => { const m = /\^(\d*)([+-])$/.exec(f); return m ? (m[2] === '+' ? 1 : -1) * (m[1] ? +m[1] : 1) : 0; };
const bodyOf = f => f.replace(/\^.*$/, '');
function parseOx(inp) {
  let s = inp.trim().replace(/−/g, '-').replace(/\s+/g, '');
  if (!s) return null;
  const m = /^([+-]?)([IVX]+)$/i.exec(s);
  if (m) { const v = Object.entries(ROM).find(([, r]) => r === m[2].toUpperCase()); if (!v) return NaN; return (m[1] === '-' ? -1 : 1) * +v[0]; }
  if (/^[+-]?\d+$/.test(s)) return +s;
  return NaN;
}
function oxTask(sp, el) {
  const cnt = parseFormula(bodyOf(sp.f)), q = chargeOf(sp.f), x = sp.ox[el];
  const terms = Object.keys(cnt).map(e => e === el ? (cnt[e] > 1 ? cnt[e] + 'x' : 'x') : `${cnt[e] > 1 ? cnt[e] + '·' : ''}(${oxStr(sp.ox[e])})`);
  const isEl = Object.keys(cnt).length === 1 && !q;
  const isMono = Object.keys(cnt).length === 1 && q;
  const sol = isEl ? `<p>${fmtF(sp.f)} er et grunnstoff, så oksidasjonstallet er <b>0</b>.</p>`
    : isMono ? `<p>Et enatomig ion har oksidasjonstall lik ladningen: <b>${oxStr(x)}</b>.</p>`
    : (sp.note ? `<p>${sp.note}</p>` : '') + `<p>Summen av oksidasjonstallene = ladningen (${q ? oxStr(q) : '0'}):</p><p>${terms.join(' + ')} = ${q ? oxStr(q) : '0'} &nbsp;→&nbsp; x = <b>${oxStr(x)}</b></p>`;
  return {
    kind: 'number', unit: '', sigInfo: null,
    prompt: `Hva er oksidasjonstallet til <b>${el}</b> i ${fmtF(sp.f)}?`,
    answerHTML: oxStr(x),
    hint: 'Regler: grunnstoffer har 0. Enatomige ioner har ladningen sin. O er −2 (−1 i peroksider), H er +1 (−1 i metallhydrider), F er −1. Summen av oksidasjonstallene er lik ladningen til stoffet.',
    solution: sol,
    check(inp) {
      const v = parseOx(inp);
      if (v === null) return { ok: false, noCount: true, msg: 'Skriv et oksidasjonstall, f.eks. +6, −2 eller 0.' };
      if (isNaN(v)) return { ok: false, noCount: true, msg: 'Klarte ikke å lese svaret. Skriv f.eks. +6, −2, 0 eller +VI.' };
      if (v === x) return { ok: true };
      if (v === -x) return { ok: false, msg: 'Sjekk fortegnet.' };
      return { ok: false, msg: 'Feil – prøv igjen.' };
    }
  };
}

/* Reaksjoner. oxd/red: stoffet som oksideres/reduseres, oa/ra: [atom, før, etter] */
const REDOX = [
  {eq:'Zn + Cu^2+ -> Zn^2+ + Cu', oxd:'Zn', red:'Cu^2+', oa:['Zn',0,2], ra:['Cu',2,0], e:2, l:1},
  {eq:'Fe + Cu^2+ -> Fe^2+ + Cu', oxd:'Fe', red:'Cu^2+', oa:['Fe',0,2], ra:['Cu',2,0], e:2, l:1},
  {eq:'Mg + 2H^+ -> Mg^2+ + H2', oxd:'Mg', red:'H^+', oa:['Mg',0,2], ra:['H',1,0], e:2, l:1},
  {eq:'Zn + 2H^+ -> Zn^2+ + H2', oxd:'Zn', red:'H^+', oa:['Zn',0,2], ra:['H',1,0], e:2, l:1},
  {eq:'2Na + Cl2 -> 2NaCl', oxd:'Na', red:'Cl2', oa:['Na',0,1], ra:['Cl',0,-1], e:2, l:1},
  {eq:'Cl2 + 2Br^- -> 2Cl^- + Br2', oxd:'Br^-', red:'Cl2', oa:['Br',-1,0], ra:['Cl',0,-1], e:2, l:1},
  {eq:'Cu + 2Ag^+ -> Cu^2+ + 2Ag', oxd:'Cu', red:'Ag^+', oa:['Cu',0,2], ra:['Ag',1,0], e:2, l:1},
  {eq:'2Mg + O2 -> 2MgO', oxd:'Mg', red:'O2', oa:['Mg',0,2], ra:['O',0,-2], e:4, l:1},
  {eq:'2Fe^3+ + 2I^- -> 2Fe^2+ + I2', oxd:'I^-', red:'Fe^3+', oa:['I',-1,0], ra:['Fe',3,2], e:2, l:2},
  {eq:'CuO + H2 -> Cu + H2O', oxd:'H2', red:'CuO', oa:['H',0,1], ra:['Cu',2,0], e:2, l:2},
  {eq:'Fe2O3 + 3CO -> 2Fe + 3CO2', oxd:'CO', red:'Fe2O3', oa:['C',2,4], ra:['Fe',3,0], e:6, l:2},
  {eq:'2Al + 3Cu^2+ -> 2Al^3+ + 3Cu', oxd:'Al', red:'Cu^2+', oa:['Al',0,3], ra:['Cu',2,0], e:6, l:2},
  {eq:'MnO4^- + 5Fe^2+ + 8H^+ -> Mn^2+ + 5Fe^3+ + 4H2O', oxd:'Fe^2+', red:'MnO4^-', oa:['Fe',2,3], ra:['Mn',7,2], e:5, l:3},
  {eq:'Cr2O7^2- + 6Fe^2+ + 14H^+ -> 2Cr^3+ + 6Fe^3+ + 7H2O', oxd:'Fe^2+', red:'Cr2O7^2-', oa:['Fe',2,3], ra:['Cr',6,3], e:6, l:3},
  {eq:'2MnO4^- + 5SO3^2- + 6H^+ -> 2Mn^2+ + 5SO4^2- + 3H2O', oxd:'SO3^2-', red:'MnO4^-', oa:['S',4,6], ra:['Mn',7,2], e:10, l:3},
  {eq:'3Cu + 8H^+ + 2NO3^- -> 3Cu^2+ + 2NO + 4H2O', oxd:'Cu', red:'NO3^-', oa:['Cu',0,2], ra:['N',5,2], e:6, l:3},
  {eq:'2H2S + SO2 -> 3S + 2H2O', oxd:'H2S', red:'SO2', oa:['S',-2,0], ra:['S',4,0], e:4, l:3},
  {eq:'H2O2 + 2I^- + 2H^+ -> I2 + 2H2O', oxd:'I^-', red:'H2O2', oa:['I',-1,0], ra:['O',-1,-2], e:2, l:3},
  {eq:'2MnO4^- + 5H2C2O4 + 6H^+ -> 2Mn^2+ + 10CO2 + 8H2O', oxd:'H2C2O4', red:'MnO4^-', oa:['C',3,4], ra:['Mn',7,2], e:10, l:3}
];
const NOREDOX = ['AgNO3 + NaCl -> AgCl + NaNO3', 'HCl + NaOH -> NaCl + H2O', 'CaCO3 -> CaO + CO2', 'NH3 + HCl -> NH4Cl',
  'BaCl2 + Na2SO4 -> BaSO4 + 2NaCl', 'H2SO4 + 2KOH -> K2SO4 + 2H2O', 'CO2 + H2O -> H2CO3', 'Pb^2+ + 2I^- -> PbI2'];
const eqStrH = s => {
  const side = x => x.split(' + ').map(t => { const m = /^(\d*)(.+)$/.exec(t); return (m[1] ? m[1] + ' ' : '') + fmtF(m[2]); }).join(' + ');
  const [l, r] = s.split(' -> ');
  return `<div class="eq">${side(l)} → ${side(r)}</div><br>`;
};
const reactantsOf = s => s.split(' -> ')[0].split(' + ').map(t => /^(\d*)(.+)$/.exec(t)[2]);
const changeTxt = R => `<p>${R.oa[0]} går fra ${oxStr(R.oa[1])} til ${oxStr(R.oa[2])}: oksidasjonstallet øker, så ${fmtF(R.oxd)} <b>oksideres</b> (avgir elektroner).</p>` +
  `<p>${R.ra[0]} går fra ${oxStr(R.ra[1])} til ${oxStr(R.ra[2])}: oksidasjonstallet minker, så ${fmtF(R.red)} <b>reduseres</b> (tar opp elektroner).</p>`;

function genOksidasjonstall(level) {
  if (level === 1) { const sp = pick(OXS.filter(s => s.l === 1)); return oxTask(sp, pick(sp.ask)); }
  if (level === 2) {
    const r = Math.random();
    if (r < 0.45) { const sp = pick(OXS.filter(s => s.l === 2)); return oxTask(sp, pick(sp.ask)); }
    if (r < 0.65) {
      const yes = Math.random() < 0.5, eq = yes ? pick(REDOX.filter(x => x.l <= 2)).eq : pick(NOREDOX);
      const R = REDOX.find(x => x.eq === eq);
      return choiceTask(eqStrH(eq) + 'Er dette en redoksreaksjon?', ['Ja', 'Nei'], yes ? 'Ja' : 'Nei',
        yes ? changeTxt(R) : '<p>Ingen atomer endrer oksidasjonstall, så dette er ikke en redoksreaksjon.</p>', 1);
    }
    const R = pick(REDOX.filter(x => x.l <= 2)), askOx = Math.random() < 0.5;
    const opts = reactantsOf(R.eq);
    return choiceTask(eqStrH(R.eq) + `Hvilket stoff ${askOx ? 'oksideres' : 'reduseres'}?`, opts.map(fmtF), fmtF(askOx ? R.oxd : R.red), changeTxt(R), opts.length > 2 ? 2 : 1);
  }
  const R = pick(REDOX), type = pick(['agent', 'agent', 'perAtom', 'total']);
  if (type === 'agent') {
    const askOx = Math.random() < 0.5, opts = reactantsOf(R.eq);
    return choiceTask(eqStrH(R.eq) + `Hvilket stoff er ${askOx ? 'oksidasjonsmiddel' : 'reduksjonsmiddel'}?`, opts.map(fmtF), fmtF(askOx ? R.red : R.oxd),
      changeTxt(R) + `<p>Oksidasjonsmiddelet er stoffet som reduseres: <b>${fmtF(R.red)}</b>. Reduksjonsmiddelet er stoffet som oksideres: <b>${fmtF(R.oxd)}</b>.</p>`, opts.length > 2 ? 2 : 1);
  }
  if (type === 'perAtom') {
    const ox = Math.random() < 0.5, [at, a, b] = ox ? R.oa : R.ra, n = Math.abs(b - a);
    return numTask({
      prompt: eqStrH(R.eq) + `Hvor mange elektroner ${ox ? 'avgir' : 'tar opp'} hvert ${at}-atom i reaksjonen?`,
      expected: n, sig: 1, unit: '', sigCheck: false, tol: 0, answer: String(n),
      hint: `Finn oksidasjonstallet til ${at} før og etter reaksjonen. Endringen tilsvarer antall elektroner per atom.`,
      solution: `<p>${at}: ${oxStr(a)} → ${oxStr(b)}. Endringen er ${n}, så hvert ${at}-atom ${ox ? 'avgir' : 'tar opp'} <b>${n}</b> elektron${n > 1 ? 'er' : ''}.</p>`
    });
  }
  return numTask({
    prompt: eqStrH(R.eq) + 'Hvor mange elektroner overføres totalt i reaksjonen slik den er skrevet?',
    expected: R.e, sig: 1, unit: '', sigCheck: false, tol: 0, answer: String(R.e),
    hint: 'Finn endringen i oksidasjonstall for atomet som oksideres, og gang med antall slike atomer i likningen. Kontroller at det stemmer med det som tas opp.',
    solution: changeTxt(R) + `<p>Totalt overføres <b>${R.e}</b> elektroner: like mange avgis som tas opp.</p>`
  });
}

/* =========================================================
   OMRÅDE (Kjemi 2): Balansering av redokslikninger
   ========================================================= */
const RBAL1 = [
  ['2Al + 3Cu^2+ -> 2Al^3+ + 3Cu', ['Al -> Al^3+ + 3e^-', 'Cu^2+ + 2e^- -> Cu']],
  ['Zn + 2Ag^+ -> Zn^2+ + 2Ag', ['Zn -> Zn^2+ + 2e^-', 'Ag^+ + e^- -> Ag']],
  ['Cu + 2Ag^+ -> Cu^2+ + 2Ag', ['Cu -> Cu^2+ + 2e^-', 'Ag^+ + e^- -> Ag']],
  ['2Fe^3+ + 2I^- -> 2Fe^2+ + I2', ['2I^- -> I2 + 2e^-', 'Fe^3+ + e^- -> Fe^2+']],
  ['Cl2 + 2Br^- -> 2Cl^- + Br2', ['2Br^- -> Br2 + 2e^-', 'Cl2 + 2e^- -> 2Cl^-']],
  ['Cl2 + 2I^- -> 2Cl^- + I2', ['2I^- -> I2 + 2e^-', 'Cl2 + 2e^- -> 2Cl^-']],
  ['2Fe^3+ + Fe -> 3Fe^2+', ['Fe -> Fe^2+ + 2e^-', 'Fe^3+ + e^- -> Fe^2+']],
  ['Sn^2+ + 2Fe^3+ -> Sn^4+ + 2Fe^2+', ['Sn^2+ -> Sn^4+ + 2e^-', 'Fe^3+ + e^- -> Fe^2+']],
  ['3Mg + 2Al^3+ -> 3Mg^2+ + 2Al', ['Mg -> Mg^2+ + 2e^-', 'Al^3+ + 3e^- -> Al']],
  ['2Al + 3Fe^2+ -> 2Al^3+ + 3Fe', ['Al -> Al^3+ + 3e^-', 'Fe^2+ + 2e^- -> Fe']],
  ['3Zn + 2Au^3+ -> 3Zn^2+ + 2Au', ['Zn -> Zn^2+ + 2e^-', 'Au^3+ + 3e^- -> Au']],
  ['2Ce^4+ + Sn^2+ -> 2Ce^3+ + Sn^4+', ['Sn^2+ -> Sn^4+ + 2e^-', 'Ce^4+ + e^- -> Ce^3+']],
  ['Mg + 2Ag^+ -> Mg^2+ + 2Ag', ['Mg -> Mg^2+ + 2e^-', 'Ag^+ + e^- -> Ag']],
  ['2Al + 3Sn^2+ -> 2Al^3+ + 3Sn', ['Al -> Al^3+ + 3e^-', 'Sn^2+ + 2e^- -> Sn']]
];
const RBAL3 = [
  ['MnO4^- + 5Fe^2+ + 8H^+ -> Mn^2+ + 5Fe^3+ + 4H2O', ['Fe^2+ -> Fe^3+ + e^-', 'MnO4^- + 8H^+ + 5e^- -> Mn^2+ + 4H2O']],
  ['Cr2O7^2- + 6Fe^2+ + 14H^+ -> 2Cr^3+ + 6Fe^3+ + 7H2O', ['Fe^2+ -> Fe^3+ + e^-', 'Cr2O7^2- + 14H^+ + 6e^- -> 2Cr^3+ + 7H2O']],
  ['2MnO4^- + 10Cl^- + 16H^+ -> 2Mn^2+ + 5Cl2 + 8H2O', ['2Cl^- -> Cl2 + 2e^-', 'MnO4^- + 8H^+ + 5e^- -> Mn^2+ + 4H2O']],
  ['Cr2O7^2- + 6I^- + 14H^+ -> 2Cr^3+ + 3I2 + 7H2O', ['2I^- -> I2 + 2e^-', 'Cr2O7^2- + 14H^+ + 6e^- -> 2Cr^3+ + 7H2O']],
  ['H2O2 + 2I^- + 2H^+ -> I2 + 2H2O', ['2I^- -> I2 + 2e^-', 'H2O2 + 2H^+ + 2e^- -> 2H2O']],
  ['2MnO4^- + 5SO3^2- + 6H^+ -> 2Mn^2+ + 5SO4^2- + 3H2O', null],
  ['3Cu + 8H^+ + 2NO3^- -> 3Cu^2+ + 2NO + 4H2O', ['Cu -> Cu^2+ + 2e^-', 'NO3^- + 4H^+ + 3e^- -> NO + 2H2O']],
  ['Cu + 4H^+ + 2NO3^- -> Cu^2+ + 2NO2 + 2H2O', ['Cu -> Cu^2+ + 2e^-', 'NO3^- + 2H^+ + e^- -> NO2 + H2O']],
  ['2MnO4^- + 5H2C2O4 + 6H^+ -> 2Mn^2+ + 10CO2 + 8H2O', null],
  ['Cr2O7^2- + 3SO3^2- + 8H^+ -> 2Cr^3+ + 3SO4^2- + 4H2O', null],
  ['2MnO4^- + 5H2O2 + 6H^+ -> 2Mn^2+ + 5O2 + 8H2O', null],
  ['IO3^- + 5I^- + 6H^+ -> 3I2 + 3H2O', null],
  ['3Ag + 4H^+ + NO3^- -> 3Ag^+ + NO + 2H2O', ['Ag -> Ag^+ + e^-', 'NO3^- + 4H^+ + 3e^- -> NO + 2H2O']]
];
const splitEq = s => s.split(' -> ').map(x => x.split(' + ').map(t => { const m = /^(\d*)(.+)$/.exec(t); return [m[1] ? +m[1] : 1, m[2]]; }));
const halfE = s => { const t = splitEq(s).flat().find(x => x[1] === 'e^-'); return t ? t[0] : 0; };
function rbTot(side) { const m = { q: 0 }; side.forEach(([c, f]) => { if (f === 'e^-') { m.q -= c; return; } const p = parseFormula(bodyOf(f)); for (const e in p) m[e] = (m[e] || 0) + c * p[e]; m.q += c * chargeOf(f); }); return m; }
function rbTask(eq, halves, level) {
  const [L, R] = splitEq(eq), terms = [...L, ...R].map(x => x[1]), nL = L.length, want = [...L, ...R].map(x => x[0]);
  const acid = terms.includes('H^+');
  let halfHTML = '', halfSol = '';
  if (level === 2) {
    halfHTML = '<p style="margin:0 0 4px">Halvreaksjoner:</p>' + halves.map(h => eqStrH(h)).join('').replace(/<br>/g, '<br>') ;
    const e1 = halfE(halves[0]), e2 = halfE(halves[1]), l = e1 * e2 / gcd(e1, e2);
    halfSol = `<p>Elektronene må gå opp: ${halves.map((h, i) => { const k = l / (i ? e2 : e1); return `${k > 1 ? k + ' × ' : ''}(${eqStrH(h).replace(/<div class="eq">|<\/div><br>/g, '')})`; }).join('<br>')}</p><p>Begge gir ${l} e<sup>−</sup>. Legg sammen og stryk elektronene${acid ? ' (og like mange H<sup>+</sup> og H<sub>2</sub>O på begge sider)' : ''}.</p>`;
  }
  const hint = level === 2 ? 'Gang halvreaksjonene med tall som gjør at antall elektroner blir likt. Legg dem sammen og stryk elektronene.'
    : acid ? 'Finn oksidasjonstallene som endres og balanser elektronoverføringen først. Balanser deretter ladningen med H⁺, og til slutt O og H med H₂O.'
    : 'Antall elektroner som avgis, må være lik antall elektroner som tas opp. Sjekk både atomer og ladning.';
  return {
    kind: 'coef', terms, nL,
    prompt: halfHTML + (level === 2 ? 'Fyll inn koeffisientene i totalreaksjonen. ' : 'Balanser redokslikningen. ') + 'Et tomt felt betyr koeffisient 1.' + (acid && level === 3 ? ' Reaksjonen skjer i sur løsning.' : ''),
    answerHTML: eqStrH(eq).replace(/<div class="eq">|<\/div><br>/g, ''), hint,
    solution: halfSol + `<p>Balansert likning:</p>${eqStrH(eq)}<p>Kontroll: like mange av hvert atom og samme totale ladning (${oxStr(rbTot(L).q)}) på begge sider.</p>`,
    check(vals) {
      if (vals.some(v => v === null)) return { ok: false, noCount: true, msg: 'Skriv bare hele tall i feltene.' };
      if (vals.some(v => v === 0)) return { ok: false, noCount: true, msg: 'En koeffisient kan ikke være 0.' };
      const a = rbTot(L.map((x, i) => [vals[i], x[1]])), b = rbTot(R.map((x, i) => [vals[nL + i], x[1]]));
      const off = Object.keys({ ...a, ...b }).filter(k => k !== 'q').find(e => a[e] !== b[e]);
      if (off) return { ok: false, msg: `Ikke balansert – sjekk antall ${off}-atomer.` };
      if (a.q !== b.q) return { ok: false, msg: `Atomene stemmer, men ikke ladningen (${oxStr(a.q)} mot ${oxStr(b.q)}). Sjekk at elektronene som avgis og tas opp går opp.` };
      if (vals.reduce((x, y) => gcd(x, y)) > 1) return { ok: false, msg: 'Balansert, men bruk minste mulige hele tall som koeffisienter.' };
      return { ok: true };
    }
  };
}
/* Nivå 3: eleven skriver hele likningen, også H+ og H2O */
const ionKeyF = f => { const q = chargeOf(f); return canonFormula(bodyOf(f)) + (q ? '^' + Math.abs(q) + (q > 0 ? '+' : '-') : ''); };
const keyTot = side => { const m = { q: 0 }; for (const k in side) { const [b, ch] = k.split('^'); const p = parseFormula(b); for (const e in p) m[e] = (m[e] || 0) + side[k] * p[e];
  if (ch) m.q += side[k] * (ch.endsWith('+') ? 1 : -1) * parseInt(ch); } return m; };
function rbTyped(eq) {
  const [L, R] = splitEq(eq);
  const skel = s => s.filter(x => x[1] !== 'H^+' && x[1] !== 'H2O').map(x => fmtF(x[1])).join(' + ');
  const tl = {}, tr = {}; L.forEach(([c, f]) => tl[ionKeyF(f)] = c); R.forEach(([c, f]) => tr[ionKeyF(f)] = c);
  const nameK = k => fmtF(k.replace(/\^1([+-])$/, '^$1'));
  return {
    kind: 'equation',
    prompt: `<div class="eq">${skel(L)} → ${skel(R)}</div><br>Reaksjonen skjer i sur løsning. Skriv den balanserte redokslikningen. Legg til H<sup>+</sup> og H<sub>2</sub>O der det trengs.`,
    answerHTML: eqStrH(eq).replace(/<div class="eq">|<\/div><br>/g, ''),
    hint: 'Finn oksidasjonstallene som endres og balanser elektronoverføringen. Balanser så ladningen med H⁺ og til slutt O og H med H₂O. Skriv f.eks. MnO4^- + 5Fe^2+ + 8H^+ -> Mn^2+ + 5Fe^3+ + 4H2O.',
    solution: `<p>Balansert likning:</p>${eqStrH(eq)}<p>Kontroll: like mange av hvert atom og samme totale ladning (${oxStr(rbTot(L).q)}) på begge sider.</p>`,
    check(inp) {
      if (!inp.trim()) return { ok: false, noCount: true, msg: 'Skriv inn likningen.' };
      if (/(^|[\s+\d])e\s*(\^?-|⁻)/.test(inp)) return { ok: false, msg: 'Elektroner skal ikke stå i totalreaksjonen – de skal gå opp mot hverandre.' };
      const p = parseIonEq(inp);
      if (p.err) return { ok: false, noCount: true, msg: p.err };
      const [a, b] = p.sides, ak = Object.keys(a), bk = Object.keys(b);
      if ([...ak, ...bk].some(k => /^e\^/.test(k) || k === 'e')) return { ok: false, msg: 'Elektroner skal ikke stå i totalreaksjonen – de skal gå opp mot hverandre.' };
      const extra = [...ak, ...bk].find(k => !(k in tl) && !(k in tr));
      if (extra) return { ok: false, msg: `${nameK(extra)} skal ikke være med i likningen. Sjekk formler og ladninger.` };
      const missing = [...Object.keys(tl).filter(k => !(k in a)), ...Object.keys(tr).filter(k => !(k in b))];
      if (missing.length) {
        if (missing.every(k => k === 'H^1+' || k === 'H2O')) return { ok: false, msg: 'Husk H⁺ og H₂O. I sur løsning brukes H⁺ til å balansere ladning og H₂O til å balansere O.' };
        return { ok: false, msg: `Sjekk hvilken side stoffene står på – ${missing.map(nameK).join(', ')} mangler.` };
      }
      const A = keyTot(a), B = keyTot(b);
      const off = Object.keys({ ...A, ...B }).filter(k => k !== 'q').find(e => (A[e] || 0) !== (B[e] || 0));
      if (off) return { ok: false, msg: `Ikke balansert – sjekk antall ${off}-atomer.` };
      if (A.q !== B.q) return { ok: false, msg: `Atomene stemmer, men ikke ladningen (${oxStr(A.q)} mot ${oxStr(B.q)}).` };
      if ([...Object.values(a), ...Object.values(b)].reduce((x, y) => gcd(x, y)) > 1) return { ok: false, msg: 'Balansert, men bruk minste mulige hele tall som koeffisienter.' };
      return { ok: true };
    }
  };
}
function genRedoksbal(level) {
  if (level === 1) { const [eq, h] = pick(RBAL1); return rbTask(eq, h, 1); }
  if (level === 2) { const [eq, h] = pick([...RBAL1, ...RBAL3.filter(x => x[1])]); return rbTask(eq, h, 2); }
  const [eq] = pick(RBAL3); return rbTyped(eq);
}

/* =========================================================
   OMRÅDE (Kjemi 2): Galvaniske celler
   ========================================================= */
/* Halvreaksjon skrevet som reduksjon: oxC oxF + n e- -> redC redF, E° i V */
const COUPLES = [
  {oxF:'Li^+', redF:'Li', n:1, E:-3.04, m:'litium'}, {oxF:'K^+', redF:'K', n:1, E:-2.93, m:'kalium'},
  {oxF:'Ca^2+', redF:'Ca', n:2, E:-2.87, m:'kalsium'}, {oxF:'Na^+', redF:'Na', n:1, E:-2.71, m:'natrium'},
  {oxF:'Mg^2+', redF:'Mg', n:2, E:-2.37, m:'magnesium'}, {oxF:'Al^3+', redF:'Al', n:3, E:-1.66, m:'aluminium'},
  {oxF:'Zn^2+', redF:'Zn', n:2, E:-0.76, m:'sink'}, {oxF:'Fe^2+', redF:'Fe', n:2, E:-0.45, m:'jern'},
  {oxF:'Ni^2+', redF:'Ni', n:2, E:-0.26, m:'nikkel'}, {oxF:'Sn^2+', redF:'Sn', n:2, E:-0.14, m:'tinn'},
  {oxF:'Pb^2+', redF:'Pb', n:2, E:-0.13, m:'bly'}, {oxF:'H^+', oxC:2, redF:'H2', n:2, E:0.00},
  {oxF:'Cu^2+', redF:'Cu', n:2, E:0.34, m:'kobber'}, {oxF:'I2', redF:'I^-', redC:2, n:2, E:0.54},
  {oxF:'Fe^3+', redF:'Fe^2+', n:1, E:0.77}, {oxF:'Ag^+', redF:'Ag', n:1, E:0.80, m:'sølv'},
  {oxF:'Br2', redF:'Br^-', redC:2, n:2, E:1.09}, {oxF:'Cl2', redF:'Cl^-', redC:2, n:2, E:1.36},
  {oxF:'Au^3+', redF:'Au', n:3, E:1.40, m:'gull'}, {oxF:'F2', redF:'F^-', redC:2, n:2, E:2.87}
].map(c => Object.assign({ oxC: 1, redC: 1 }, c));
const METALS = COUPLES.filter(c => c.m && !['Li', 'K', 'Ca', 'Na'].includes(c.redF));
const halfStr = c => `${c.oxC > 1 ? c.oxC : ''}${c.oxF} + ${c.n > 1 ? c.n : ''}e^- -> ${c.redC > 1 ? c.redC : ''}${c.redF}`;
const Estr = E => (E > 0 ? '+' : E < 0 ? '−' : '') + Math.abs(E).toFixed(2).replace('.', ',');
function eTable(cs, extra = 3) {
  const set = new Set(cs);
  const others = COUPLES.filter(c => !set.has(c));
  for (let i = 0; i < extra && others.length; i++) set.add(others.splice(Math.floor(Math.random() * others.length), 1)[0]);
  const rows = [...set].sort((a, b) => a.E - b.E).map(c => [eqStrH(halfStr(c)).replace(/<div class="eq">|<\/div><br>/g, '').replace(/→/, '⇌'), Estr(c.E)]);
  return '<p class="help" style="font-size:.85rem;margin-top:12px">Utdrag av spenningsrekka (standard reduksjonspotensialer):</p>' + tableHTML(['Halvreaksjon', 'E° (V)'], rows);
}
/* Totalreaksjon: katode (reduksjon) + anode (oksidasjon) */
function cellEq(cat, an) {
  const l = cat.n * an.n / gcd(cat.n, an.n), kc = l / cat.n, ka = l / an.n;
  let terms = [[kc * cat.oxC, cat.oxF], [ka * an.redC, an.redF], [kc * cat.redC, cat.redF], [ka * an.oxC, an.oxF]];
  const g = terms.map(x => x[0]).reduce((a, b) => gcd(a, b)); terms = terms.map(([c, f]) => [c / g, f]);
  const s = t => (t[0] > 1 ? t[0] : '') + t[1];
  return `${s(terms[0])} + ${s(terms[1])} -> ${s(terms[2])} + ${s(terms[3])}`;
}
const cellDiag = (an, cat) => `${an.redF}(s) | ${an.oxF}(aq) || ${cat.oxF}(aq) | ${cat.redF}(s)`;
const diagHTML = s => s.split(' ').map(w => /^[|]+$/.test(w) ? w : fmtF(w.replace(/\((s|aq)\)/, '')) + (w.match(/\((s|aq)\)/) || [''])[0]).join(' ');
const mName = c => `${c.m} (${c.redF})`;
const pickPair = (pool, minDiff = 0.15) => { let a, b; do { a = pick(pool); b = pick(pool); } while (a === b || Math.abs(a.E - b.E) < minDiff); return a.E > b.E ? [a, b] : [b, a]; };
function eTask(prompt, E, sol, hint) {
  return numTask({ prompt, expected: E, sig: 3, unit: 'V', sigCheck: false, tol: 0, absTol: 0.011, answer: E.toFixed(2).replace('.', ',') + ' V', hint, solution: sol });
}
const ECELL_HINT = 'E°celle = E°(katode) − E°(anode). Katoden er halvreaksjonen med høyest E° (der reduksjonen skjer). Halvreaksjonene skal ikke ganges med noe – E° endres ikke med koeffisientene.';

/* Generell sjekk for en ionelikning med ladning */
function ionEqTask(eq, prompt, solution, hint) {
  const [L, R] = splitEq(eq);
  const tl = {}, tr = {}; L.forEach(([c, f]) => tl[ionKeyF(f)] = c); R.forEach(([c, f]) => tr[ionKeyF(f)] = c);
  const nameK = k => fmtF(k.replace(/\^1([+-])$/, '^$1'));
  return {
    kind: 'equation', prompt, solution, hint,
    answerHTML: eqStrH(eq).replace(/<div class="eq">|<\/div><br>/g, ''),
    check(inp) {
      if (!inp.trim()) return { ok: false, noCount: true, msg: 'Skriv inn likningen.' };
      if (/(^|[\s+\d])e\s*(\^?-|⁻)/.test(inp)) return { ok: false, msg: 'Elektroner skal ikke stå i totalreaksjonen – de skal gå opp mot hverandre.' };
      const p = parseIonEq(inp);
      if (p.err) return { ok: false, noCount: true, msg: p.err };
      const [a, b] = p.sides, ak = Object.keys(a), bk = Object.keys(b);
      const all = [...Object.keys(tl), ...Object.keys(tr)];
      if (ak.every(k => k in tr) && bk.every(k => k in tl) && ak.length === Object.keys(tr).length) return { ok: false, msg: 'Reaktanter og produkter har byttet side – sjekk hva som oksideres og reduseres.' };
      const extra = [...ak, ...bk].find(k => !all.includes(k));
      if (extra) return { ok: false, msg: `${nameK(extra)} skal ikke være med. Sjekk formler og ladninger.` };
      const missing = [...Object.keys(tl).filter(k => !(k in a)), ...Object.keys(tr).filter(k => !(k in b))];
      if (missing.length) return { ok: false, msg: `Sjekk hvilken side stoffene står på – ${missing.map(nameK).join(', ')} mangler.` };
      const A = keyTot(a), B = keyTot(b);
      const off = Object.keys({ ...A, ...B }).filter(k => k !== 'q').find(e => (A[e] || 0) !== (B[e] || 0));
      if (off) return { ok: false, msg: `Ikke balansert – sjekk antall ${off}-atomer.` };
      if (A.q !== B.q) return { ok: false, msg: `Atomene stemmer, men ikke ladningen (${oxStr(A.q)} mot ${oxStr(B.q)}). Elektronene må gå opp.` };
      if ([...Object.values(a), ...Object.values(b)].reduce((x, y) => gcd(x, y)) > 1) return { ok: false, msg: 'Balansert, men bruk minste mulige hele tall som koeffisienter.' };
      return { ok: true };
    }
  };
}

function genGalvanisk(level) {
  if (level === 1) {
    const [cat, an] = pickPair(METALS), type = pick(['anode', 'neg', 'E', 'E']);
    const intro = `En galvanisk celle er laget av ${mName(cat)} i en løsning med ${fmtF(cat.oxF)} og ${mName(an)} i en løsning med ${fmtF(an.oxF)}. `;
    const why = `<p>${fmtF(cat.oxF)}/${cat.redF} har høyest E° (${Estr(cat.E)} V), så der skjer reduksjonen: ${cat.redF} er <b>katode</b> (positiv pol).</p>` +
      `<p>${an.redF} oksideres: ${an.redF} er <b>anode</b> (negativ pol).</p>`;
    if (type === 'anode') return choiceTask(intro + 'Hvilket metall blir anode?' + eTable([cat, an]), shuffle([mName(cat), mName(an)]), mName(an), why, 1);
    if (type === 'neg') return choiceTask(intro + 'Hvilken elektrode er negativ pol?' + eTable([cat, an]), shuffle([mName(cat), mName(an)]), mName(an), why, 1);
    const E = Math.round((cat.E - an.E) * 100) / 100;
    return eTask(intro + 'Beregn standard cellespenning, E°celle.' + eTable([cat, an]), E,
      why + `<p>E°celle = E°(katode) − E°(anode) = ${Estr(cat.E)} V − (${Estr(an.E)} V) = <b>${E.toFixed(2).replace('.', ',')} V</b></p>`, ECELL_HINT);
  }
  if (level === 2) {
    const type = pick(['spont', 'spont', 'acid', 'E']);
    if (type === 'spont') {
      const [hi, lo] = pickPair(METALS), yes = Math.random() < 0.5;
      const metal = yes ? lo : hi, ion = yes ? hi : lo;
      return choiceTask(`Du legger en bit ${mName(metal)} i en løsning med ${fmtF(ion.oxF)}-ioner. Skjer det en spontan reaksjon?` + eTable([hi, lo]),
        ['Ja', 'Nei'], yes ? 'Ja' : 'Nei',
        yes ? `<p>${fmtF(ion.oxF)}/${ion.redF} har høyere E° enn ${fmtF(metal.oxF)}/${metal.redF}, så ${fmtF(ion.oxF)} reduseres og ${metal.redF} oksideres. Reaksjonen er spontan:</p>${eqStrH(cellEq(ion, metal))}`
          : `<p>${fmtF(ion.oxF)}/${ion.redF} har lavere E° enn ${fmtF(metal.oxF)}/${metal.redF}. ${metal.redF} er et svakere reduksjonsmiddel og kan ikke redusere ${fmtF(ion.oxF)}. Ingen spontan reaksjon.</p>`, 1);
    }
    if (type === 'acid') {
      const H = COUPLES.find(c => c.redF === 'H2'), good = pick(METALS.filter(c => c.E < -0.1)), bad = shuffle(METALS.filter(c => c.E > 0)).slice(0, 2);
      return choiceTask('Hvilket av metallene løser seg i saltsyre og danner hydrogengass?' + eTable([H, good, ...bad], 1), shuffle([good, ...bad].map(mName)), mName(good),
        `<p>Et metall reagerer med H<sup>+</sup> hvis det står under hydrogen i spenningsrekka (E° &lt; 0). ${good.redF} har E° = ${Estr(good.E)} V:</p>${eqStrH(cellEq(H, good))}<p>${bad.map(b => b.redF).join(' og ')} har E° &gt; 0 og reagerer ikke.</p>`, 1);
    }
    const pool = COUPLES.filter(c => !['Li', 'K', 'Ca', 'Na', 'F^-'].includes(c.redF));
    let cat, an; do { [cat, an] = pickPair(pool, 0.2); } while (cat.m && an.m);
    const E = Math.round((cat.E - an.E) * 100) / 100;
    return eTask(`En galvanisk celle bygger på reaksjonen mellom halvcellene ${eqStrH(halfStr(cat)).replace(/<div class="eq">|<\/div><br>/g, '').replace('→', '⇌')} og ${eqStrH(halfStr(an)).replace(/<div class="eq">|<\/div><br>/g, '').replace('→', '⇌')}. Beregn E°celle.` + eTable([cat, an]),
      E, `<p>Katode (reduksjon): høyest E°, ${Estr(cat.E)} V. Anode (oksidasjon): ${Estr(an.E)} V.</p><p>E°celle = ${Estr(cat.E)} − (${Estr(an.E)}) = <b>${E.toFixed(2).replace('.', ',')} V</b></p><p>Totalreaksjon:</p>${eqStrH(cellEq(cat, an))}`, ECELL_HINT);
  }
  // Nivå 3
  const type = pick(['diagChoice', 'diagE', 'total', 'total']);
  const [cat, an] = pickPair(METALS);
  const d = cellDiag(an, cat), E = Math.round((cat.E - an.E) * 100) / 100;
  if (type === 'diagChoice') {
    const wrong1 = cellDiag(cat, an), wrong2 = `${an.oxF}(aq) | ${an.redF}(s) || ${cat.redF}(s) | ${cat.oxF}(aq)`;
    const opts = shuffle([d, wrong1, wrong2]).map(diagHTML);
    return choiceTask(`En galvanisk celle består av en ${an.m}-elektrode i ${fmtF(an.oxF)}-løsning og en ${cat.m}-elektrode i ${fmtF(cat.oxF)}-løsning. Hvilket cellediagram er riktig?` + eTable([cat, an]),
      opts, diagHTML(d), `<p>I et cellediagram står anoden (oksidasjon) til venstre og katoden (reduksjon) til høyre. Enkel strek | er grenseflate mellom elektrode og løsning, dobbel strek || er saltbroen. Elektrodene står ytterst.</p><p>${an.redF} har lavest E° og er anode: <b>${diagHTML(d)}</b></p>`, 1);
  }
  if (type === 'diagE') return eTask(`Cellediagram: ${diagHTML(d)}<br><br>Beregn E°celle.` + eTable([cat, an]), E,
    `<p>Venstre side er anode (${an.redF}), høyre side er katode (${cat.redF}).</p><p>E°celle = ${Estr(cat.E)} − (${Estr(an.E)}) = <b>${E.toFixed(2).replace('.', ',')} V</b></p>`, ECELL_HINT);
  const eq = cellEq(cat, an);
  return ionEqTask(eq, `Cellediagram: ${diagHTML(d)}<br><br>Skriv den balanserte totalreaksjonen for cellen.` + eTable([cat, an]),
    `<p>Anode (oksidasjon): ${eqStrH(`${an.redF} -> ${an.oxF} + ${an.n > 1 ? an.n : ''}e^-`).replace(/<div class="eq">|<\/div><br>/g, '')}</p>` +
    `<p>Katode (reduksjon): ${eqStrH(halfStr(cat)).replace(/<div class="eq">|<\/div><br>/g, '')}</p><p>Gang slik at elektronene går opp, og legg sammen:</p>${eqStrH(eq)}`,
    'Venstre side i cellediagrammet er anoden (oksidasjon), høyre side er katoden (reduksjon). Skriv halvreaksjonene, gang slik at antall elektroner blir likt, og legg sammen. Skriv f.eks. Zn + Cu^2+ -> Zn^2+ + Cu.');
}

/* =========================================================
   OMRÅDE (Kjemi 2): Elektrolyse og batterier
   ========================================================= */
const FARADAY = 96485;
/* Saltsmelter: kation (metall, ladning z), anion -> gass/stoff ved anoden */
const MELTS = [
  {s:'NaCl', n:'natriumklorid', m:'Na', mn:'natrium', z:1, x:'Cl2', xn:'klorgass', xa:'Cl^-', xz:1, gas:true},
  {s:'KBr', n:'kaliumbromid', m:'K', mn:'kalium', z:1, x:'Br2', xn:'brom', xa:'Br^-', xz:1, gas:false},
  {s:'MgCl2', n:'magnesiumklorid', m:'Mg', mn:'magnesium', z:2, x:'Cl2', xn:'klorgass', xa:'Cl^-', xz:1, gas:true},
  {s:'CaCl2', n:'kalsiumklorid', m:'Ca', mn:'kalsium', z:2, x:'Cl2', xn:'klorgass', xa:'Cl^-', xz:1, gas:true},
  {s:'LiCl', n:'litiumklorid', m:'Li', mn:'litium', z:1, x:'Cl2', xn:'klorgass', xa:'Cl^-', xz:1, gas:true},
  {s:'PbBr2', n:'bly(II)bromid', m:'Pb', mn:'bly', z:2, x:'Br2', xn:'brom', xa:'Br^-', xz:1, gas:false},
  {s:'ZnCl2', n:'sinkklorid', m:'Zn', mn:'sink', z:2, x:'Cl2', xn:'klorgass', xa:'Cl^-', xz:1, gas:true},
  {s:'Al2O3', n:'aluminiumoksid', m:'Al', mn:'aluminium', z:3, x:'O2', xn:'oksygengass', xa:'O^2-', xz:2, gas:true},
  {s:'NaBr', n:'natriumbromid', m:'Na', mn:'natrium', z:1, x:'Br2', xn:'brom', xa:'Br^-', xz:1, gas:false}
];
const catHalf = M => `${M.m}^${M.z > 1 ? M.z : ''}+ + ${M.z > 1 ? M.z : ''}e^- -> ${M.m}`;
const anHalf = M => M.xz === 2 ? `2O^2- -> O2 + 4e^-` : `2${M.xa} -> ${M.x} + 2e^-`;
const eOfAnode = M => M.xz === 2 ? 4 : 2;     // elektroner per molekyl ved anoden
const half = s => eqStrH(s).replace(/<div class="eq">|<\/div><br>/g, '');
const QTXT = 'Elektrisk ladning: Q = I · t (t i sekunder). Stoffmengde elektroner: n(e⁻) = Q / F, der F = 96 485 C/mol.';
function genTime() {          // tid som tekst + sekunder
  const u = pick(['min', 'h']);
  if (u === 'min') { const v = genGiven(5, 90, 3); return { txt: `${fmtNum(v, 3)} minutter`, s: v * 60, k: 3, conv: `${fmtNum(v, 3)} min · 60 s/min = ${fmtNum(v * 60, 4)} s` }; }
  const v = genGiven(1, 12, 3); return { txt: `${fmtNum(v, 3)} timer`, s: v * 3600, k: 3, conv: `${fmtNum(v, 3)} h · 3600 s/h = ${fmtNum(v * 3600, 4)} s` };
}
const BATT = [
  {n:'alkalisk batteri', el:'Zn', en:'sink', half:'Zn -> Zn^2+ + 2e^-', z:2, U:1.5},
  {n:'litiumbatteri', el:'Li', en:'litium', half:'Li -> Li^+ + e^-', z:1, U:3.0, mr:[0.2, 3]},
  {n:'blybatteri (én celle)', el:'Pb', en:'bly', half:'Pb + SO4^2- -> PbSO4 + 2e^-', z:2, U:2.0},
  {n:'nikkel-kadmium-batteri', el:'Cd', en:'kadmium', half:'Cd + 2OH^- -> Cd(OH)2 + 2e^-', z:2, U:1.2},
  {art:'En', n:'sølvoksid-knappcelle', el:'Zn', en:'sink', half:'Zn + 2OH^- -> ZnO + H2O + 2e^-', z:2, U:1.55, mr:[0.1, 0.9]}
];
Object.assign(AM, { Cd: 112.41 });

function genElektrolyse(level) {
  const M = pick(MELTS), Mm = molarMass(M.m), Mx = molarMass(M.x);
  const intro = `En smelte av ${M.n} (${fmtF(M.s)}) elektrolyseres. `;
  const halves = `<p>Katode (reduksjon): ${half(catHalf(M))}<br>Anode (oksidasjon): ${half(anHalf(M))}</p>`;
  if (level === 1) {
    if (Math.random() < 0.4) {
      const atCat = Math.random() < 0.5;
      const opts = shuffle([`${M.mn} (${M.m})`, `${M.xn} (${fmtF(M.x)})`]);
      return choiceTask(intro + `Hva dannes ved ${atCat ? 'katoden (negativ elektrode)' : 'anoden (positiv elektrode)'}?`, opts,
        atCat ? `${M.mn} (${M.m})` : `${M.xn} (${fmtF(M.x)})`,
        `<p>Positive ioner (${fmtF(M.m + '^' + (M.z > 1 ? M.z : '') + '+')}) trekkes mot katoden og reduseres. Negative ioner (${fmtF(M.xa)}) trekkes mot anoden og oksideres.</p>` + halves, 1);
    }
    const I = genGiven(1, 20, 3), T = genTime(), Q = I * T.s, ne = Q / FARADAY, nm = ne / M.z, m = nm * Mm, sig = 3;
    return numTask({
      prompt: intro + `Strømstyrken er ${fmtNum(I, 3)} A, og elektrolysen pågår i ${T.txt}. Hvor mange gram ${M.mn} dannes ved katoden?`,
      expected: m, sig, unit: U.g,
      hint: QTXT + ` Hvert ${M.m}-atom trenger ${M.z} elektron${M.z > 1 ? 'er' : ''}. Gjør om til masse med m = n · M.`,
      solution: halves + `<p>t = ${T.conv}</p><p>Q = I · t = ${fmtNum(I, 3)} A · ${fmtNum(T.s, 4)} s = ${fmtNum(Q, 4)} C</p>` +
        `<p>n(e⁻) = ${fmtNum(Q, 4)} C / 96 485 C/mol = ${fmtNum(ne, 4)} mol</p><p>n(${M.m}) = n(e⁻) / ${M.z} = ${fmtNum(nm, 4)} mol</p>` +
        `<p>m = ${fmtNum(nm, 4)} mol · ${fmt2(Mm)} g/mol = <b>${fmtNum(m, sig)} g</b></p>`
    });
  }
  if (level === 2) {
    const type = pick(M.gas ? ['time', 'current', 'gas', 'gas', 'ne'] : ['time', 'current', 'ne']);
    if (type === 'ne') {
      const I = genGiven(1, 20, 3), T = genTime(), Q = I * T.s, ne = Q / FARADAY;
      return numTask({
        prompt: intro + `Strømstyrken er ${fmtNum(I, 3)} A i ${T.txt}. Hvor mange mol elektroner går gjennom cellen?`,
        expected: ne, sig: 3, unit: U.mol, hint: QTXT,
        solution: `<p>t = ${T.conv}</p><p>Q = ${fmtNum(I, 3)} A · ${fmtNum(T.s, 4)} s = ${fmtNum(Q, 4)} C</p><p>n(e⁻) = ${fmtNum(Q, 4)} / 96 485 = <b>${fmtNum(ne, 3)} mol</b></p>`
      });
    }
    if (type === 'gas') {
      const I = genGiven(1, 20, 3), T = genTime(), Q = I * T.s, ne = Q / FARADAY, ng = ne / eOfAnode(M), V = ng * 24.5;
      return numTask({
        prompt: intro + `Strømstyrken er ${fmtNum(I, 3)} A i ${T.txt}. Hvor mange liter ${M.xn} dannes ved anoden ved 25 °C og 1 atm? (V<sub>m</sub> = 24,5 L/mol)`,
        expected: V, sig: 3, unit: U.L,
        hint: QTXT + ` Se på halvreaksjonen ved anoden: det trengs ${eOfAnode(M)} elektroner per ${fmtF(M.x)}-molekyl. V = n · V<sub>m</sub>.`,
        solution: halves + `<p>Q = ${fmtNum(I, 3)} A · ${fmtNum(T.s, 4)} s = ${fmtNum(Q, 4)} C &nbsp;→&nbsp; n(e⁻) = ${fmtNum(ne, 4)} mol</p>` +
          `<p>n(${fmtF(M.x)}) = n(e⁻) / ${eOfAnode(M)} = ${fmtNum(ng, 4)} mol</p><p>V = ${fmtNum(ng, 4)} mol · 24,5 L/mol = <b>${fmtNum(V, 3)} L</b></p>`
      });
    }
    const m = genGiven(0.5, 50, 3), nm = m / Mm, ne = nm * M.z, Q = ne * FARADAY;
    if (type === 'time') {
      const I = genGiven(2, 25, 3), ts = Q / I, inMin = ts < 7200, ans = inMin ? ts / 60 : ts / 3600;
      return numTask({
        prompt: intro + `Hvor lang tid tar det å lage ${fmtNum(m, 3)} g ${M.mn} med en strøm på ${fmtNum(I, 3)} A? Svar i ${inMin ? 'minutter' : 'timer'}.`,
        expected: ans, sig: 3, unit: inMin ? 'min' : 'h',
        hint: `Finn n(${M.m}) = m / M og n(e⁻) = ${M.z} · n(${M.m}). Ladningen er Q = n(e⁻) · F, og t = Q / I.`,
        solution: halves + `<p>n(${M.m}) = ${fmtNum(m, 3)} g / ${fmt2(Mm)} g/mol = ${fmtNum(nm, 4)} mol &nbsp;→&nbsp; n(e⁻) = ${M.z} · ${fmtNum(nm, 4)} = ${fmtNum(ne, 4)} mol</p>` +
          `<p>Q = ${fmtNum(ne, 4)} mol · 96 485 C/mol = ${fmtNum(Q, 4)} C</p><p>t = Q / I = ${fmtNum(Q, 4)} C / ${fmtNum(I, 3)} A = ${fmtNum(ts, 4)} s = <b>${fmtNum(ans, 3)} ${inMin ? 'min' : 'h'}</b></p>`
      });
    }
    const T = genTime(), I = Q / T.s;
    return numTask({
      prompt: intro + `Du vil lage ${fmtNum(m, 3)} g ${M.mn} på ${T.txt}. Hvor stor strøm trengs?`,
      expected: I, sig: 3, unit: 'A',
      hint: `Finn n(${M.m}), deretter n(e⁻) = ${M.z} · n(${M.m}) og Q = n(e⁻) · F. Strømmen er I = Q / t (t i sekunder).`,
      solution: halves + `<p>n(${M.m}) = ${fmtNum(nm, 4)} mol &nbsp;→&nbsp; n(e⁻) = ${fmtNum(ne, 4)} mol &nbsp;→&nbsp; Q = ${fmtNum(Q, 4)} C</p>` +
        `<p>t = ${T.conv}</p><p>I = ${fmtNum(Q, 4)} C / ${fmtNum(T.s, 4)} s = <b>${fmtNum(I, 3)} A</b></p>`
    });
  }
  // Nivå 3: batterier
  const B = pick(BATT), Me = molarMass(B.el), type = pick(['cap', 'energy', 'time']);
  const m = genGiven(...(B.mr || [1, 30]), 3), n = m / Me, ne = n * B.z, Q = ne * FARADAY, Ah = Q / 3600;
  const base = `${B.art || 'Et'} ${B.n} har spenning ${String(B.U).replace('.', ',')} V. Reaksjonen ved anoden er ${half(B.half)}. Batteriet inneholder ${fmtNum(m, 3)} g ${B.en}, som er begrensende. `;
  const capSol = `<p>n(${B.el}) = ${fmtNum(m, 3)} g / ${fmt2(Me)} g/mol = ${fmtNum(n, 4)} mol &nbsp;→&nbsp; n(e⁻) = ${B.z > 1 ? B.z + ' · ' : ''}${fmtNum(n, 4)} = ${fmtNum(ne, 4)} mol</p>` +
    `<p>Q = n(e⁻) · F = ${fmtNum(ne, 4)} mol · 96 485 C/mol = ${fmtNum(Q, 4)} C</p><p>1 Ah = 3600 C, så kapasiteten er ${fmtNum(Q, 4)} / 3600 = ${fmtNum(Ah, 4)} Ah</p>`;
  if (type === 'cap') {
    const mAh = Math.random() < 0.5, ans = mAh ? Ah * 1000 : Ah;
    return numTask({
      prompt: base + `Beregn den teoretiske kapasiteten til batteriet i ${mAh ? 'mAh' : 'Ah'}.`,
      expected: ans, sig: 3, unit: mAh ? 'mAh' : 'Ah',
      hint: `Finn n(e⁻) fra massen og halvreaksjonen. Q = n(e⁻) · F. Kapasitet i Ah = Q / 3600 (1 Ah = 3600 C).`,
      solution: capSol + (mAh ? `<p>= <b>${fmtNum(ans, 3)} mAh</b></p>` : `<p>= <b>${fmtNum(ans, 3)} Ah</b></p>`)
    });
  }
  if (type === 'energy') {
    const Wh = Ah * B.U;
    return numTask({
      prompt: base + 'Hvor mye energi kan batteriet teoretisk levere? Svar i Wh.',
      expected: Wh, sig: 2, unit: 'Wh',
      hint: 'Finn kapasiteten i Ah først. Energi (Wh) = kapasitet (Ah) · spenning (V).',
      solution: capSol + `<p>Energi = ${fmtNum(Ah, 4)} Ah · ${String(B.U).replace('.', ',')} V = <b>${fmtNum(Wh, 2)} Wh</b></p>`
    });
  }
  const ImA = genGiven(20, 500, 3), h = Ah / (ImA / 1000);
  return numTask({
    prompt: base + `Hvor mange timer kan batteriet levere en strøm på ${fmtNum(ImA, 3)} mA?`,
    expected: h, sig: 3, unit: 'h',
    hint: 'Finn kapasiteten i Ah. Tiden er t = kapasitet / strøm (husk å gjøre om mA til A).',
    solution: capSol + `<p>t = ${fmtNum(Ah, 4)} Ah / ${fmtNum(ImA / 1000, 3)} A = <b>${fmtNum(h, 3)} h</b></p>`
  });
}

/* =========================================================
   OMRÅDE (Kjemi 2): Entropi og Gibbs fri energi
   Termodynamiske data ved 25 °C fra Udir-vedlegget: [ΔHf (kJ/mol), S (J/(mol·K))]
   ========================================================= */
const TD = {
  'CH4(g)':[-74.6,186.3],'C2H2(g)':[227.4,200.9],'C2H6(g)':[-84.0,229.2],'C2H5OH(l)':[-277.6,160.7],'C2H5OH(g)':[-234.8,281.6],
  'C3H8(g)':[-103.9,270.3],'C4H10(g)':[-125.7,310],'C6H12O6(s)':[-1273,209],'Al(s)':[0,28.3],'Al2O3(s)':[-1676,50.9],
  'Br2(l)':[0,152.2],'Br2(g)':[30.9,245.5],'C(s)':[0,5.74],'CaCO3(s)':[-1206.9,92.9],'CaO(s)':[-635.1,39.8],'Cl2(g)':[0,223.1],
  'CO(g)':[-110.5,197.7],'CO2(g)':[-393.5,213.8],'Cu(s)':[0,33.1],'CuO(s)':[-157.3,42.6],'H2(g)':[0,130.7],'HCl(g)':[-92.3,186.9],
  'HI(g)':[25.9,206.3],'H2O(g)':[-241.8,188.8],'H2O(l)':[-285.8,70.0],'I2(s)':[0,116.1],'Mg(s)':[0,32.7],'MgO(s)':[-601.2,26.9],
  'N2(g)':[0,191.6],'NH3(g)':[-46.1,192.8],'NH4Cl(s)':[-314.4,94.6],'NO(g)':[90.3,210.8],'NO2(g)':[33.2,240.1],'O2(g)':[0,205.2],
  'O3(g)':[143,238.8],'SO2(g)':[-296.8,248.1],'SO3(g)':[-396,256.7],'Zn(s)':[0,41.6],'ZnO(s)':[-348.0,43.9],'ZnS(s)':[-203,57.7]
};
const GREACT = [
  [[[1,'CaCO3','s']], [[1,'CaO','s'],[1,'CO2','g']]],
  [[[1,'N2','g'],[3,'H2','g']], [[2,'NH3','g']]],
  [[[2,'SO2','g'],[1,'O2','g']], [[2,'SO3','g']]],
  [[[1,'CH4','g'],[2,'O2','g']], [[1,'CO2','g'],[2,'H2O','l']]],
  [[[2,'Mg','s'],[1,'O2','g']], [[2,'MgO','s']]],
  [[[1,'NH4Cl','s']], [[1,'NH3','g'],[1,'HCl','g']]],
  [[[1,'H2','g'],[1,'I2','s']], [[2,'HI','g']]],
  [[[2,'NO','g'],[1,'O2','g']], [[2,'NO2','g']]],
  [[[1,'N2','g'],[1,'O2','g']], [[2,'NO','g']]],
  [[[1,'C','s'],[1,'H2O','g']], [[1,'CO','g'],[1,'H2','g']]],
  [[[1,'CuO','s'],[1,'H2','g']], [[1,'Cu','s'],[1,'H2O','g']]],
  [[[2,'ZnS','s'],[3,'O2','g']], [[2,'ZnO','s'],[2,'SO2','g']]],
  [[[1,'ZnO','s'],[1,'C','s']], [[1,'Zn','s'],[1,'CO','g']]],
  [[[3,'O2','g']], [[2,'O3','g']]],
  [[[1,'C2H2','g'],[2,'H2','g']], [[1,'C2H6','g']]],
  [[[1,'C3H8','g'],[5,'O2','g']], [[3,'CO2','g'],[4,'H2O','l']]],
  [[[2,'H2O','l']], [[2,'H2','g'],[1,'O2','g']]],
  [[[1,'H2','g'],[1,'Cl2','g']], [[2,'HCl','g']]],
  [[[1,'CO','g'],[1,'H2O','g']], [[1,'CO2','g'],[1,'H2','g']]]
];
const PHASE = [
  { r:'C2H5OH(l)', p:'C2H5OH(g)', n:'etanol', bp:78 },
  { r:'Br2(l)', p:'Br2(g)', n:'brom', bp:59 }
];
const tdKey = sp => sp[1] + '(' + sp[2] + ')';
const dSum = (R, i) => R[1].reduce((s, x) => s + x[0] * TD[tdKey(x)][i], 0) - R[0].reduce((s, x) => s + x[0] * TD[tdKey(x)][i], 0);
const dTerms = (side, i) => side.map(x => `${x[0] > 1 ? x[0] + ' · ' : ''}${String(TD[tdKey(x)][i]).replace('.', ',').replace('-', '−')}`).join(' + ');
const r1 = x => Math.round(x * 10) / 10;
const num1 = x => r1(x).toString().replace('.', ',').replace('-', '−');
function tdTable(R, cols) {
  const sp = [...R[0], ...R[1]].filter((x, i, a) => a.findIndex(y => tdKey(y) === tdKey(x)) === i);
  const head = cols === 'S' ? ['Stoff', 'S° (J/(mol·K))'] : ['Stoff', 'ΔHf° (kJ/mol)', 'S° (J/(mol·K))'];
  const rows = sp.map(x => { const v = TD[tdKey(x)]; return [fmtF(x[1]) + '(' + x[2] + ')', ...(cols === 'S' ? [] : [String(v[0]).replace('.', ',').replace('-', '−')]), String(v[1]).replace('.', ',')]; });
  return `<table class="tbl"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
const GT = (o, ans) => numTask(Object.assign({ sigCheck: false, sig: 4, tol: 0.01, absTol: 0.5, answer: num1(ans) + ' ' + o.unit }, o, { expected: ans }));
const spontTxt = dG => dG < 0 ? 'ΔG &lt; 0, så reaksjonen er <b>spontan</b>.' : 'ΔG &gt; 0, så reaksjonen er <b>ikke spontan</b>.';
const R_GAS = 8.31;

function genGibbs(level) {
  if (level === 1) {
    const type = pick(['dS', 'dS', 'dG', 'spont']);
    if (type === 'dS') {
      const R = pick(GREACT), dS = dSum(R, 1);
      return GT({
        prompt: eqF(R) + 'Bruk tabellen og beregn entropiendringen ΔS° for reaksjonen.' + tdTable(R, 'S'), unit: 'J/K',
        hint: 'ΔS° = Σ S°(produkter) − Σ S°(reaktanter). Gang hver verdi med koeffisienten. Merk: grunnstoffer har ikke S° = 0.',
        solution: `<p>Σ produkter: ${dTerms(R[1], 1)} = ${num1(R[1].reduce((s, x) => s + x[0] * TD[tdKey(x)][1], 0))} J/K</p>` +
          `<p>Σ reaktanter: ${dTerms(R[0], 1)} = ${num1(R[0].reduce((s, x) => s + x[0] * TD[tdKey(x)][1], 0))} J/K</p><p>ΔS° = <b>${num1(dS)} J/K</b></p>`
      }, dS);
    }
    const dH = Math.round(rnd(-400, 400)), dS = Math.round(rnd(-300, 300)), TC = pick([25, 25, 100, 200, 500, 1000]), T = TC + 273;
    const dG = dH - T * dS / 1000;
    if (type === 'dG') return GT({
      prompt: `En reaksjon har ΔH = ${kJ(dH)} kJ og ΔS = ${kJ(dS)} J/K. Beregn ΔG ved ${TC} °C.`, unit: 'kJ',
      hint: 'ΔG = ΔH − T · ΔS. Temperaturen må være i kelvin (T = t + 273), og ΔS må gjøres om fra J/K til kJ/K.',
      solution: `<p>T = ${TC} + 273 = ${T} K, ΔS = ${kJ(dS)} J/K = ${(dS / 1000).toString().replace('.', ',').replace('-', '−')} kJ/K</p>` +
        `<p>ΔG = ${kJ(dH)} kJ − ${T} K · (${(dS / 1000).toString().replace('.', ',').replace('-', '−')} kJ/K) = <b>${num1(dG)} kJ</b></p><p>${spontTxt(dG)}</p>`
    }, dG);
    if (Math.abs(dG) < 5) return genGibbs(1);
    return choiceTask(`En reaksjon har ΔH = ${kJ(dH)} kJ og ΔS = ${kJ(dS)} J/K. Er reaksjonen spontan ved ${TC} °C?`, ['Ja', 'Nei'], dG < 0 ? 'Ja' : 'Nei',
      `<p>ΔG = ΔH − TΔS = ${kJ(dH)} − ${T} · (${(dS / 1000).toString().replace('.', ',').replace('-', '−')}) = ${num1(dG)} kJ</p><p>${spontTxt(dG)}</p>`, 1);
  }
  if (level === 2) {
    const type = pick(['dG', 'dG', 'spont', 'signs']);
    if (type === 'signs') {
      const sH = pick([-1, 1]), sS = pick([-1, 1]);
      const ans = sH < 0 && sS > 0 ? 'Spontan ved alle temperaturer' : sH > 0 && sS < 0 ? 'Aldri spontan' : sH < 0 ? 'Spontan ved lave temperaturer' : 'Spontan ved høye temperaturer';
      const opts = ['Spontan ved alle temperaturer', 'Aldri spontan', 'Spontan ved lave temperaturer', 'Spontan ved høye temperaturer'];
      return choiceTask(`En reaksjon har ΔH ${sH < 0 ? '&lt;' : '&gt;'} 0 og ΔS ${sS < 0 ? '&lt;' : '&gt;'} 0. Når er reaksjonen spontan?`, opts, ans,
        `<p>ΔG = ΔH − TΔS. ${sH < 0 && sS > 0 ? 'Begge ledd gjør ΔG negativ, så ΔG &lt; 0 ved alle temperaturer.'
          : sH > 0 && sS < 0 ? 'Begge ledd gjør ΔG positiv, så ΔG &gt; 0 ved alle temperaturer.'
          : sH < 0 ? 'ΔH er negativ, men −TΔS er positiv og vokser med T. ΔG er bare negativ ved lave temperaturer.'
          : 'ΔH er positiv, men −TΔS er negativ og blir stor ved høy T. ΔG blir negativ ved høye temperaturer.'}</p>`, 2);
    }
    let R, dH, dS, dG; do { R = pick(GREACT); dH = dSum(R, 0); dS = dSum(R, 1); dG = dH - 298 * dS / 1000; } while (type === 'spont' && Math.abs(dG) < 5);
    const sol = `<p>ΔH° = Σ ΔHf°(produkter) − Σ ΔHf°(reaktanter) = ${num1(dH)} kJ</p><p>ΔS° = Σ S°(produkter) − Σ S°(reaktanter) = ${num1(dS)} J/K</p>` +
      `<p>ΔG° = ΔH° − TΔS° = ${num1(dH)} kJ − 298 K · ${(r1(dS) / 1000).toFixed(4).replace('.', ',').replace('-', '−')} kJ/K = <b>${num1(dG)} kJ</b></p><p>${spontTxt(dG)}</p>`;
    if (type === 'spont') return choiceTask(eqF(R) + 'Er reaksjonen spontan ved 25 °C og standardbetingelser?' + tdTable(R), ['Ja', 'Nei'], dG < 0 ? 'Ja' : 'Nei', sol, 1);
    return GT({
      prompt: eqF(R) + 'Bruk tabellen og beregn ΔG° for reaksjonen ved 25 °C.' + tdTable(R), unit: 'kJ',
      hint: 'Finn ΔH° og ΔS° fra tabellen (produkter minus reaktanter, med koeffisienter). Bruk så ΔG° = ΔH° − TΔS° med T = 298 K og ΔS i kJ/K.',
      solution: sol
    }, dG);
  }
  // Nivå 3
  const type = pick(['T', 'T', 'bp', 'K', 'E']);
  if (type === 'bp') {
    const P = pick(PHASE), R = [[[1, P.r.split('(')[0], P.r.slice(-2, -1)]], [[1, P.p.split('(')[0], 'g']]];
    const dH = TD[P.p][0] - TD[P.r][0], dS = TD[P.p][1] - TD[P.r][1], T = dH * 1000 / dS, TC = T - 273;
    return GT({
      prompt: eqF(R) + `Bruk tabellen og beregn kokepunktet til ${P.n} i °C. Ved kokepunktet er væske og gass i likevekt, så ΔG = 0.` + tdTable(R), unit: '°C', tol: 0.01, absTol: 2, answer: Math.round(TC) + ' °C',
      hint: 'Ved kokepunktet er ΔG = 0, så T = ΔH / ΔS. Husk å gjøre ΔS om til kJ/K (eller ΔH til J), og trekk fra 273 for å få °C.',
      solution: `<p>ΔH = ${num1(dH)} kJ, ΔS = ${num1(dS)} J/K</p><p>T = ΔH / ΔS = ${num1(dH)} kJ / ${(dS / 1000).toFixed(4).replace('.', ',')} kJ/K = ${Math.round(T)} K = <b>${Math.round(TC)} °C</b></p><p>(Målt kokepunkt: ${P.bp} °C)</p>`
    }, TC);
  }
  if (type === 'T') {
    let R, dH, dS; do { R = pick(GREACT); dH = dSum(R, 0); dS = dSum(R, 1); } while (!(Math.sign(dH) === Math.sign(dS)) || Math.abs(dS) < 20 || Math.abs(dH * 1000 / dS) > 3000);
    const T = dH * 1000 / dS, above = dH > 0;
    return GT({
      prompt: eqF(R) + `Over eller under hvilken temperatur er reaksjonen spontan? Bruk tabellen og beregn temperaturen i kelvin der ΔG = 0.` + tdTable(R), unit: 'K', tol: 0.01, absTol: 2, answer: Math.round(dH * 1000 / dS) + ' K',
      hint: 'Finn ΔH° og ΔS° fra tabellen. Sett ΔG = 0 i ΔG = ΔH − TΔS, og løs for T = ΔH / ΔS (med ΔS i kJ/K).',
      solution: `<p>ΔH° = ${num1(dH)} kJ, ΔS° = ${num1(dS)} J/K</p><p>T = ΔH° / ΔS° = ${num1(dH)} / ${(dS / 1000).toFixed(4).replace('.', ',').replace('-', '−')} = <b>${Math.round(T)} K</b></p>` +
        `<p>Siden ΔH og ΔS er ${above ? 'positive' : 'negative'}, er reaksjonen spontan ${above ? 'over' : 'under'} denne temperaturen.</p>`
    }, T);
  }
  if (type === 'K') {
    let R, dG; do { R = pick(GREACT); dG = r1(dSum(R, 0) - 298 * dSum(R, 1) / 1000); } while (Math.abs(dG) > 60 || Math.abs(dG) < 1);
    const lnK = -dG * 1000 / (R_GAS * 298), K = Math.exp(lnK);
    return numTask({
      prompt: eqF(R) + `For reaksjonen er ΔG° = ${num1(dG)} kJ ved 25 °C. Beregn likevektskonstanten K.`, expected: K, sig: 2, unit: '', sigCheck: false, tol: 0.05,
      answer: fmtNum(K, 2),
      hint: 'Bruk ΔG° = −R · T · ln K, med R = 8,31 J/(mol·K) og T = 298 K. Husk å gjøre ΔG° om til J. Løs for K = e^(−ΔG°/(RT)).',
      solution: `<p>ln K = −ΔG° / (RT) = −(${num1(dG * 1000)} J) / (8,31 · 298) = ${lnK.toFixed(2).replace('.', ',').replace('-', '−')}</p><p>K = e<sup>${lnK.toFixed(2).replace('.', ',').replace('-', '−')}</sup> = <b>${fmtNum(K, 2)}</b></p>` +
        `<p>${K > 1 ? 'K &gt; 1: likevekten ligger på produktsiden.' : 'K &lt; 1: likevekten ligger på reaktantsiden.'}</p>`
    }, K);
  }
  const [cat, an] = pickPair(METALS), l = cat.n * an.n / gcd(cat.n, an.n), E = Math.round((cat.E - an.E) * 100) / 100, dG = -l * FARADAY * E / 1000;
  return GT({
    prompt: `En galvanisk celle har totalreaksjonen ${eqStrH(cellEq(cat, an)).replace(/<div class="eq">|<\/div><br>/g, '')} og E°celle = ${E.toFixed(2).replace('.', ',')} V. Beregn ΔG° for reaksjonen.`, unit: 'kJ',
    hint: 'Bruk ΔG° = −n · F · E°, der n er antall mol elektroner som overføres i totalreaksjonen og F = 96 485 C/mol. Svaret blir i J – gjør om til kJ.',
    solution: `<p>I totalreaksjonen overføres n = ${l} mol elektroner.</p><p>ΔG° = −${l} · 96 485 C/mol · ${E.toFixed(2).replace('.', ',')} V = ${num1(dG * 1000)} J = <b>${num1(dG)} kJ</b></p><p>ΔG° &lt; 0, så cellereaksjonen er spontan.</p>`
  }, dG);
}

/* =========================================================
   OMRÅDE (Kjemi 2): Løselighet og Ksp (verdier fra Udir-vedlegget)
   [navn, kation, ladning, antall, anion, ladning, antall, Ksp, gjeldende siffer]
   ========================================================= */
const KSP = [
  ['sølvklorid','Ag',1,1,'Cl',1,1,1.77e-10,3], ['sølvbromid','Ag',1,1,'Br',1,1,5.35e-13,3], ['sølvjodid','Ag',1,1,'I',1,1,8.52e-17,3],
  ['bariumsulfat','Ba',2,1,'SO4',2,1,1.08e-10,3], ['kalsiumkarbonat','Ca',2,1,'CO3',2,1,3.36e-9,3], ['bariumkarbonat','Ba',2,1,'CO3',2,1,2.58e-9,3],
  ['bly(II)sulfat','Pb',2,1,'SO4',2,1,2.53e-8,3], ['kalsiumoksalat','Ca',2,1,'C2O4',2,1,3.32e-9,3], ['kalsiumsulfat','Ca',2,1,'SO4',2,1,4.93e-5,3],
  ['bly(II)jodid','Pb',2,1,'I',1,2,9.80e-9,3], ['kalsiumfluorid','Ca',2,1,'F',1,2,3.45e-11,3], ['bariumfluorid','Ba',2,1,'F',1,2,1.84e-7,3],
  ['magnesiumhydroksid','Mg',2,1,'OH',1,2,5.61e-12,3], ['bly(II)klorid','Pb',2,1,'Cl',1,2,1.70e-5,3], ['bly(II)bromid','Pb',2,1,'Br',1,2,6.60e-6,3],
  ['kalsiumhydroksid','Ca',2,1,'OH',1,2,5.02e-6,3], ['sølvkromat','Ag',1,2,'CrO4',2,1,1.12e-12,3], ['sølvkarbonat','Ag',1,2,'CO3',2,1,8.46e-12,3],
  ['sølvsulfat','Ag',1,2,'SO4',2,1,1.20e-5,3], ['jern(III)hydroksid','Fe',3,1,'OH',1,3,2.79e-39,3], ['kalsiumfosfat','Ca',2,3,'PO4',3,2,2.07e-33,3],
  ['magnesiumfosfat','Mg',2,3,'PO4',3,2,1.04e-24,3]
].map(([n, c, cq, a, x, xq, b, K, k]) => ({ n, c, cq, a, x, xq, b, K, k }));
const kspF = S => { const p = (f, n, poly) => n > 1 ? (poly ? `(${f})${n}` : f + n) : f; return p(S.c, S.a, false) + p(S.x, S.b, S.x.length > 2 || S.x === 'OH'); };
const kIon = (f, q, s) => f + '^' + (q > 1 ? q : '') + s;
const kName = S => `${S.n} (${fmtF(kspF(S))})`;
const kSol = S => Math.pow(S.K / (Math.pow(S.a, S.a) * Math.pow(S.b, S.b)), 1 / (S.a + S.b));
const kspExpr = (S, mode) => {
  const t = (f, q, s, n) => `[${fmtF(kIon(f, q, s))}]` + (n > 1 ? (mode === 'factor' ? '' : `<sup>${n}</sup>`) : '');
  const tf = (f, q, s, n) => (mode === 'factor' && n > 1 ? n : '') + t(f, q, s, n);
  if (mode === 'frac') return `<span class="kexpr">K<sub>sp</sub> = <span class="frac"><span>${t(S.c, S.cq, '+', S.a)} · ${t(S.x, S.xq, '-', S.b)}</span><span>[${fmtF(kspF(S))}]</span></span></span>`;
  if (mode === 'sum') return `<span class="kexpr">K<sub>sp</sub> = ${t(S.c, S.cq, '+', S.a)} + ${t(S.x, S.xq, '-', S.b)}</span>`;
  return `<span class="kexpr">K<sub>sp</sub> = ${tf(S.c, S.cq, '+', S.a)} · ${tf(S.x, S.xq, '-', S.b)}</span>`;
};
const kspEq = S => `<div class="eq">${fmtF(kspF(S))}(s) ⇌ ${S.a > 1 ? S.a + ' ' : ''}${fmtF(kIon(S.c, S.cq, '+'))}(aq) + ${S.b > 1 ? S.b + ' ' : ''}${fmtF(kIon(S.x, S.xq, '-'))}(aq)</div><br>`;
const sExprTxt = S => `${S.a > 1 ? '(' + S.a + 's)' : 's'}${S.a > 1 ? '<sup>' + S.a + '</sup>' : ''} · ${S.b > 1 ? '(' + S.b + 's)' : 's'}${S.b > 1 ? '<sup>' + S.b + '</sup>' : ''} = ${Math.pow(S.a, S.a) * Math.pow(S.b, S.b) > 1 ? Math.pow(S.a, S.a) * Math.pow(S.b, S.b) : ''}s<sup>${S.a + S.b}</sup>`;
Object.assign(AM, {});

function genKsp(level) {
  if (level === 1) {
    const S = pick(KSP);
    if (Math.random() < 0.45) {
      const right = kspExpr(S, 'ok'), c = new Set([right, kspExpr(S, 'frac'), kspExpr(S, 'sum')]);
      if (S.a > 1 || S.b > 1) c.add(kspExpr(S, 'factor'));
      return { kind: 'choice', maxWrong: 1, wide: true, prompt: kspEq(S) + `Hvilket uttrykk er riktig for løselighetsproduktet til ${kName(S)}?`,
        options: shuffle([...c]).map(o => ({ value: o, html: o })), answerHTML: right, hint: '',
        solution: `<p>Ksp er produktet av ionekonsentrasjonene, opphøyd i koeffisientene. Det faste saltet tas ikke med.</p><p>${right}</p>`,
        check: v => v === right ? { ok: true } : { ok: false, msg: 'Feil.' } };
    }
    const sTrue = kSol(S), s = roundSig(sTrue, 3), K = Math.pow(S.a, S.a) * Math.pow(S.b, S.b) * Math.pow(s, S.a + S.b);
    return numTask({
      prompt: kspEq(S) + `Løseligheten til ${kName(S)} er ${fmtNum(s, 3)} mol/L. Beregn K<sub>sp</sub>.`, expected: K, sig: 3, unit: '',
      hint: `Når s mol/L løses, blir [${fmtF(kIon(S.c, S.cq, '+'))}] = ${S.a > 1 ? S.a : ''}s og [${fmtF(kIon(S.x, S.xq, '-'))}] = ${S.b > 1 ? S.b : ''}s. Sett inn i Ksp-uttrykket.`,
      solution: `<p>${kspExpr(S, 'ok')}</p><p>K<sub>sp</sub> = ${sExprTxt(S)} = ${Math.pow(S.a, S.a) * Math.pow(S.b, S.b) > 1 ? Math.pow(S.a, S.a) * Math.pow(S.b, S.b) + ' · ' : ''}(${fmtNum(s, 3)})<sup>${S.a + S.b}</sup> = <b>${fmtNum(K, 3)}</b></p>`
    });
  }
  if (level === 2) {
    if (Math.random() < 0.55) {
      const S = pick(KSP.filter(x => x.K > 1e-30)), s = kSol(S), gL = Math.random() < 0.4, M = molarMass(kspF(S)), ans = gL ? s * M : s;
      return numTask({
        prompt: kspEq(S) + `K<sub>sp</sub> for ${kName(S)} er ${fmtNum(S.K, S.k)}. Beregn løseligheten i ${gL ? 'g/L' : 'mol/L'}.`, expected: ans, sig: 3, unit: gL ? 'g/L' : U.c,
        hint: `La s være løseligheten i mol/L. Da er K<sub>sp</sub> = ${sExprTxt(S)}. Løs for s.` + (gL ? ' Gang med molar masse for å få g/L.' : ''),
        solution: `<p>K<sub>sp</sub> = ${sExprTxt(S)} = ${fmtNum(S.K, S.k)}</p><p>s = ${fmtNum(s, 4)} mol/L</p>` + (gL ? `<p>${mLine(kspF(S))}</p><p>${fmtNum(s, 4)} mol/L · ${fmt2(M)} g/mol = <b>${fmtNum(ans, 3)} g/L</b></p>` : `<p><b>s = ${fmtNum(s, 3)} mol/L</b></p>`)
      });
    }
    // Q mot Ksp ved blanding
    let S, c1, c2, V1, V2, Q, tries = 0;
    do {
      S = pick(KSP.filter(x => x.K > 1e-20)); c1 = roundSig(Math.pow(10, rnd(-5, -1)), 2); c2 = roundSig(Math.pow(10, rnd(-5, -1)), 2);
      V1 = pick([10, 20, 25, 50, 100]); V2 = pick([10, 20, 25, 50, 100]);
      const cm = c1 * V1 / (V1 + V2), cx = c2 * V2 / (V1 + V2); Q = Math.pow(cm, S.a) * Math.pow(cx, S.b); tries++;
    } while ((Math.abs(Math.log10(Q / S.K)) < 0.5) && tries < 200);
    const cm = c1 * V1 / (V1 + V2), cx = c2 * V2 / (V1 + V2), yes = Q > S.K;
    return choiceTask(`Du blander ${V1} mL ${fmtNum(c1, 2)} mol/L ${fmtF(kIon(S.c, S.cq, '+'))}-løsning med ${V2} mL ${fmtNum(c2, 2)} mol/L ${fmtF(kIon(S.x, S.xq, '-'))}-løsning. Dannes det bunnfall av ${kName(S)}? K<sub>sp</sub> = ${fmtNum(S.K, S.k)}.`,
      ['Ja', 'Nei'], yes ? 'Ja' : 'Nei',
      `<p>Etter blanding (totalvolum ${V1 + V2} mL): [${fmtF(kIon(S.c, S.cq, '+'))}] = ${fmtNum(cm, 3)} mol/L, [${fmtF(kIon(S.x, S.xq, '-'))}] = ${fmtNum(cx, 3)} mol/L</p>` +
      `<p>Q = (${fmtNum(cm, 3)})${S.a > 1 ? '<sup>' + S.a + '</sup>' : ''} · (${fmtNum(cx, 3)})${S.b > 1 ? '<sup>' + S.b + '</sup>' : ''} = ${fmtNum(Q, 2)}</p>` +
      `<p>${yes ? `Q &gt; K<sub>sp</sub>, så det dannes <b>bunnfall</b>.` : `Q &lt; K<sub>sp</sub>, så det dannes <b>ikke</b> bunnfall.`}</p>`, 1);
  }
  // Nivå 3
  if (Math.random() < 0.6) {
    const opts = [
      { S: KSP.find(x => x.n === 'sølvklorid'), salt: 'NaCl', ion: 'Cl^-', mult: 1 }, { S: KSP.find(x => x.n === 'sølvbromid'), salt: 'KBr', ion: 'Br^-', mult: 1 },
      { S: KSP.find(x => x.n === 'bariumsulfat'), salt: 'Na2SO4', ion: 'SO4^2-', mult: 1 }, { S: KSP.find(x => x.n === 'kalsiumkarbonat'), salt: 'Na2CO3', ion: 'CO3^2-', mult: 1 },
      { S: KSP.find(x => x.n === 'bly(II)jodid'), salt: 'KI', ion: 'I^-', mult: 2 }, { S: KSP.find(x => x.n === 'kalsiumfluorid'), salt: 'NaF', ion: 'F^-', mult: 2 },
      { S: KSP.find(x => x.n === 'magnesiumhydroksid'), salt: 'NaOH', ion: 'OH^-', mult: 2 }, { S: KSP.find(x => x.n === 'sølvkromat'), salt: 'K2CrO4', ion: 'CrO4^2-', mult: 0 }
    ];
    const o = pick(opts), S = o.S, c = roundSig(pick([0.010, 0.050, 0.10, 0.20, 0.0050]), 2);
    const s = o.mult === 1 ? S.K / c : o.mult === 2 ? S.K / (c * c) : 0.5 * Math.sqrt(S.K / c);
    const s0 = kSol(S);
    return numTask({
      prompt: kspEq(S) + `Beregn løseligheten (mol/L) til ${kName(S)} i en ${fmtNum(c, 2)} mol/L løsning av ${fmtF(o.salt)}. K<sub>sp</sub> = ${fmtNum(S.K, S.k)}.`,
      expected: s, sig: 2, unit: U.c,
      hint: `Fellesioneffekt: ${fmtF(o.ion)} fra ${fmtF(o.salt)} er allerede i løsningen. Sett [${fmtF(o.ion)}] ≈ ${fmtNum(c, 2)} mol/L (bidraget fra saltet som løses er lite), og løs Ksp-uttrykket for s.`,
      solution: `<p>${kspExpr(S, 'ok')}</p>` + (o.mult === 1 ? `<p>${fmtNum(S.K, S.k)} = s · ${fmtNum(c, 2)} &nbsp;→&nbsp; s = <b>${fmtNum(s, 2)} mol/L</b></p>`
        : o.mult === 2 ? `<p>${fmtNum(S.K, S.k)} = s · (${fmtNum(c, 2)})<sup>2</sup> &nbsp;→&nbsp; s = <b>${fmtNum(s, 2)} mol/L</b></p>`
        : `<p>[Ag<sup>+</sup>] = 2s og [CrO<sub>4</sub><sup>2−</sup>] ≈ ${fmtNum(c, 2)}: ${fmtNum(S.K, S.k)} = (2s)<sup>2</sup> · ${fmtNum(c, 2)} &nbsp;→&nbsp; s = <b>${fmtNum(s, 2)} mol/L</b></p>`) +
        `<p>Til sammenlikning er løseligheten i rent vann ${fmtNum(s0, 2)} mol/L – fellesionet gjør saltet mindre løselig.</p>`
    });
  }
  let trio, t = 0;
  do { trio = shuffle(KSP.slice()).slice(0, 3); t++; } while ((new Set(trio.map(x => x.a + x.b)).size < 2 || trio.map(kSol).sort((a, b) => b - a).reduce((r, v, i, arr) => r || (i > 0 && arr[i - 1] / v < 1.5), false)) && t < 300);
  const best = trio.reduce((m, x) => kSol(x) > kSol(m) ? x : m);
  return choiceTask('Hvilket av saltene har størst løselighet i mol/L i rent vann?' + tableHTML(['Salt', 'K<sub>sp</sub>'], trio.map(x => [kName(x), fmtNum(x.K, x.k)])),
    trio.map(kName), kName(best),
    `<p>Salter med ulikt antall ioner kan ikke sammenliknes direkte med Ksp – regn ut løseligheten s for hvert:</p><p>${trio.map(x => `${fmtF(kspF(x))}: K<sub>sp</sub> = ${sExprTxt(x)} → s = ${fmtNum(kSol(x), 2)} mol/L`).join('<br>')}</p><p>Størst løselighet: <b>${kName(best)}</b></p>`, 2);
}

/* =========================================================
   OMRÅDE (Kjemi 2): Likevekt med Q og likevektskonsentrasjoner
   ========================================================= */
const gasEq = R => eqEq(R);
const qExprTxt = (R, vals) => {
  const t = (arr, off) => arr.map((s, i) => `(${fmtNum(vals[off + i], 3)})${s[0] > 1 ? `<sup>${s[0]}</sup>` : ''}`).join(' · ');
  return `(${t(R[1], R[0].length)}) / (${t(R[0], 0)})`;
};
const qVal = (R, vals) => R[1].reduce((p, s, i) => p * Math.pow(vals[R[0].length + i], s[0]), 1) / R[0].reduce((p, s, i) => p * Math.pow(vals[i], s[0]), 1);
function iceTable(R, start, change, eq) {
  const sp = [...R[0], ...R[1]];
  const head = '<tr><th></th>' + sp.map(s => `<th>[${fmtF(s[1])}]</th>`).join('') + '</tr>';
  const row = (lab, arr) => `<tr><th>${lab}</th>${arr.map(v => `<td>${v}</td>`).join('')}</tr>`;
  return `<table class="tbl ice">${head}${row('Start', start)}${row('Endring', change)}${row('Likevekt', eq)}</table>`;
}
const ICE2 = [
  { R: [[[1,'H2','g'],[1,'I2','g']], [[2,'HI','g']]], type: 'sq', K: [20, 80] },
  { R: [[[1,'CO','g'],[1,'H2O','g']], [[1,'CO2','g'],[1,'H2','g']]], type: 'sq1', K: [1, 10] },
  { R: [[[1,'N2O4','g']], [[2,'NO2','g']]], type: 'q2', K: [0.005, 0.5] },
  { R: [[[1,'PCl5','g']], [[1,'PCl3','g'],[1,'Cl2','g']]], type: 'q1', K: [0.01, 1] }
];

function genLikevekt2(level) {
  const R = pick(EQUIL), sp = [...R[0], ...R[1]];
  if (level <= 2) {
    const k = 3, vals = sp.map(() => roundSig(rnd(0.05, 2.5), k)), Q = qVal(R, vals);
    const lines = sp.map((s, i) => `[${fmtF(s[1])}] = ${fmtNum(vals[i], k)} mol/L`).join(', ');
    const sol0 = `<p>${kExpr(R).replace(/K =/, 'Q =')}</p><p>Q = ${qExprTxt(R, vals)} = ${fmtNum(Q, 3)}</p>`;
    if (level === 1 && Math.random() < 0.55) return numTask({
      prompt: gasEq(R) + `I en reaksjonsblanding er ${lines}. Beregn reaksjonskvotienten Q.`, expected: Q, sig: 3, unit: '',
      hint: 'Q settes opp på samme måte som K (produkter over reaktanter, koeffisientene som eksponenter), men med konsentrasjonene slik de er nå.',
      solution: sol0
    });
    const where = level === 1 ? pick(['eq', 'not']) : pick(['eq', 'right', 'left', 'right', 'left']);
    const K = where === 'eq' ? roundSig(Q, 3) : where === 'right' ? roundSig(Q * Math.pow(10, rnd(0.6, 2)), 2) : roundSig(Q / Math.pow(10, rnd(0.6, 2)), 2);
    const Kshow = fmtNum(K, where === 'eq' ? 3 : 2);
    const realWhere = where === 'not' ? (Math.random() < 0.5 ? 'right' : 'left') : where;
    const Kfinal = where === 'not' ? (realWhere === 'right' ? roundSig(Q * Math.pow(10, rnd(0.6, 2)), 2) : roundSig(Q / Math.pow(10, rnd(0.6, 2)), 2)) : K;
    const KfinalShow = where === 'not' ? fmtNum(Kfinal, 2) : Kshow;
    const expl = realWhere === 'eq' ? 'Q = K, så systemet er <b>i likevekt</b>.'
      : realWhere === 'right' ? 'Q &lt; K: det er for lite produkter. Reaksjonen går <b>mot høyre</b> (danner mer produkter) til Q = K.'
      : 'Q &gt; K: det er for mye produkter. Reaksjonen går <b>mot venstre</b> (danner mer reaktanter) til Q = K.';
    const sol = sol0 + `<p>K = ${KfinalShow}. ${expl}</p>`;
    if (level === 1) return choiceTask(gasEq(R) + `I en reaksjonsblanding er ${lines}. Likevektskonstanten er K = ${KfinalShow}. Er systemet i likevekt?`,
      ['Ja', 'Nei'], realWhere === 'eq' ? 'Ja' : 'Nei', sol, 1);
    const lab = { right: 'Mot høyre (mer produkter)', left: 'Mot venstre (mer reaktanter)', eq: 'Systemet er i likevekt' };
    return choiceTask(gasEq(R) + `I en reaksjonsblanding er ${lines}. Likevektskonstanten er K = ${KfinalShow}. Hvilken vei går reaksjonen for å nå likevekt?`,
      Object.values(lab), lab[realWhere], sol, 1);
  }
  // Nivå 3: ICE
  if (Math.random() < 0.5) {
    const k = 3, c0 = R[0].map(() => roundSig(rnd(0.2, 2.0), k));
    const xmax = Math.min(...R[0].map((s, i) => c0[i] / s[0])), xt = xmax * rnd(0.2, 0.8);
    const P = R[1][Math.floor(Math.random() * R[1].length)], pi = R[1].indexOf(P);
    const peq = roundSig(P[0] * xt, k), x = peq / P[0];
    const eqR = R[0].map((s, i) => c0[i] - s[0] * x), eqP = R[1].map(s => s[0] * x), vals = [...eqR, ...eqP], K = qVal(R, vals);
    return numTask({
      prompt: gasEq(R) + `Startkonsentrasjonene er ${R[0].map((s, i) => `[${fmtF(s[1])}] = ${fmtNum(c0[i], k)} mol/L`).join(' og ')}, og det er ingen produkter i starten. Ved likevekt er [${fmtF(P[1])}] = ${fmtNum(peq, k)} mol/L. Beregn K.`,
      expected: K, sig: 3, unit: '',
      hint: 'Sett opp en tabell med start, endring og likevekt. Bruk den kjente likevektskonsentrasjonen til å finne x, og regn ut de andre likevektskonsentrasjonene. Sett inn i K-uttrykket.',
      solution: iceTable(R, [...c0.map(v => fmtNum(v, k)), ...R[1].map(() => '0')],
        [...R[0].map(s => `−${s[0] > 1 ? s[0] : ''}x`), ...R[1].map(s => `+${s[0] > 1 ? s[0] : ''}x`)],
        [...eqR.map(v => fmtNum(v, 3)), ...eqP.map(v => fmtNum(v, 3))]) +
        `<p>${P[0] > 1 ? P[0] + 'x' : 'x'} = ${fmtNum(peq, k)} → x = ${fmtNum(x, 3)} mol/L</p><p>K = ${qExprTxt(R, vals)} = <b>${fmtNum(K, 3)}</b></p>`
    });
  }
  const I = pick(ICE2), R2 = I.R, K = roundSig(Math.exp(rnd(Math.log(I.K[0]), Math.log(I.K[1]))), 2), c0 = roundSig(rnd(0.2, 1.5), 3);
  let x;
  if (I.type === 'sq') x = Math.sqrt(K) * c0 / (2 + Math.sqrt(K));
  else if (I.type === 'sq1') x = Math.sqrt(K) * c0 / (1 + Math.sqrt(K));
  else if (I.type === 'q2') x = (-K + Math.sqrt(K * K + 16 * K * c0)) / 8;
  else x = (-K + Math.sqrt(K * K + 4 * K * c0)) / 2;
  const nR = R2[0].length, eqR = R2[0].map(() => c0 - x), eqP = R2[1].map(s => s[0] * x);
  const askP = Math.random() < 0.6, target = askP ? R2[1][0] : R2[0][0], ans = askP ? eqP[0] : eqR[0];
  const startTxt = nR === 2 ? `[${fmtF(R2[0][0][1])}] = [${fmtF(R2[0][1][1])}] = ${fmtNum(c0, 3)} mol/L` : `[${fmtF(R2[0][0][1])}] = ${fmtNum(c0, 3)} mol/L`;
  const how = {
    sq: `K = (2x)<sup>2</sup> / (${fmtNum(c0, 3)} − x)<sup>2</sup>. Ta kvadratroten: 2x / (${fmtNum(c0, 3)} − x) = √K = ${fmtNum(Math.sqrt(K), 3)}`,
    sq1: `K = x<sup>2</sup> / (${fmtNum(c0, 3)} − x)<sup>2</sup>. Ta kvadratroten: x / (${fmtNum(c0, 3)} − x) = √K = ${fmtNum(Math.sqrt(K), 3)}`,
    q2: `K = (2x)<sup>2</sup> / (${fmtNum(c0, 3)} − x) gir andregradslikningen 4x<sup>2</sup> + ${fmtNum(K, 2)}x − ${fmtNum(K * c0, 3)} = 0`,
    q1: `K = x<sup>2</sup> / (${fmtNum(c0, 3)} − x) gir andregradslikningen x<sup>2</sup> + ${fmtNum(K, 2)}x − ${fmtNum(K * c0, 3)} = 0`
  }[I.type];
  return numTask({
    prompt: gasEq(R2) + `K = ${fmtNum(K, 2)}. Startkonsentrasjonen er ${startTxt}, og det er ingen produkter i starten. Beregn [${fmtF(target[1])}] ved likevekt.`,
    expected: ans, sig: 2, unit: U.c,
    hint: 'Sett opp en tabell med start, endring (−x for reaktanter, +x ganger koeffisient for produkter) og likevekt. Sett likevektsuttrykkene inn i K og løs for x.' + (I.type.startsWith('sq') ? ' Her kan du ta kvadratroten på begge sider.' : ' Du får en andregradslikning.'),
    solution: iceTable(R2, [...R2[0].map(() => fmtNum(c0, 3)), ...R2[1].map(() => '0')],
      [...R2[0].map(() => '−x'), ...R2[1].map(s => '+' + (s[0] > 1 ? s[0] : '') + 'x')],
      [...R2[0].map(() => `${fmtNum(c0, 3)} − x`), ...R2[1].map(s => (s[0] > 1 ? s[0] : '') + 'x')]) +
      `<p>${how}</p><p>x = ${fmtNum(x, 3)} mol/L</p><p>[${fmtF(target[1])}] = <b>${fmtNum(ans, 2)} mol/L</b></p>`
  });
}

/* =========================================================
   OMRÅDE: Protolyse av salter (Kjemi 2)
   Verdier fra Udir-tabellen (Ka/Kb ved 25 °C), Kw = 1,0 · 10⁻¹⁴
   ========================================================= */
const KW = 1.0e-14;
const KW_HTML = 'K<sub>w</sub> = 1,0 · 10<sup>−14</sup>';
const eqTerm = ([c, f]) => (c > 1 ? c + ' ' : '') + fmtF(f);
const eqRev = (L, R) => L.map(eqTerm).join(' + ') + ' ⇌ ' + R.map(eqTerm).join(' + ');
const eqArr = (L, R) => L.map(eqTerm).join(' + ') + ' → ' + R.map(eqTerm).join(' + ');

/* Basiske salter: anionet er en svak base (HB er den korresponderende syren) */
const BSALT = [
  {s:'CH3COONa', sn:'natriumacetat', c:'Na^+', B:'CH3COO^-', bn:'acetationet', HB:'CH3COOH', hn:'eddiksyre', Ka:1.8e-5},
  {s:'HCOONa', sn:'natriumformiat', c:'Na^+', B:'HCOO^-', bn:'formiationet', HB:'HCOOH', hn:'maursyre', Ka:1.8e-4},
  {s:'NaF', sn:'natriumfluorid', c:'Na^+', B:'F^-', bn:'fluoridionet', HB:'HF', hn:'hydrogenfluorid', Ka:6.3e-4},
  {s:'KCN', sn:'kaliumcyanid', c:'K^+', B:'CN^-', bn:'cyanidionet', HB:'HCN', hn:'hydrogencyanid', Ka:6.2e-10},
  {s:'NaClO', sn:'natriumhypokloritt', c:'Na^+', B:'ClO^-', bn:'hypoklorittionet', HB:'HClO', hn:'hypoklorsyre', Ka:4.0e-8},
  {s:'Na2CO3', sn:'natriumkarbonat', c:'Na^+', B:'CO3^2-', bn:'karbonationet', HB:'HCO3^-', hn:'hydrogenkarbonationet', Ka:4.7e-11},
  {s:'C6H5COONa', sn:'natriumbenzoat', c:'Na^+', B:'C6H5COO^-', bn:'benzoationet', HB:'C6H5COOH', hn:'benzosyre', Ka:6.3e-5}
];
/* Sure salter: kationet er en svak syre */
const ASALT = [
  {s:'NH4Cl', sn:'ammoniumklorid', a:'Cl^-', A:'NH4^+', an:'ammoniumionet', B:'NH3', bn:'ammoniakk', Kb:1.8e-5, k:1},
  {s:'NH4NO3', sn:'ammoniumnitrat', a:'NO3^-', A:'NH4^+', an:'ammoniumionet', B:'NH3', bn:'ammoniakk', Kb:1.8e-5, k:1},
  {s:'(NH4)2SO4', sn:'ammoniumsulfat', a:'SO4^2-', A:'NH4^+', an:'ammoniumionet', B:'NH3', bn:'ammoniakk', Kb:1.8e-5, k:2},
  {s:'CH3NH3Cl', sn:'metylammoniumklorid', a:'Cl^-', A:'CH3NH3^+', an:'metylammoniumionet', B:'CH3NH2', bn:'metylamin', Kb:4.6e-4, k:1}
];
/* Nøytrale salter: ionene er korresponderende til sterke syrer/baser */
const NSALT = [
  ['NaCl', 'natriumklorid'], ['KCl', 'kaliumklorid'], ['KNO3', 'kaliumnitrat'], ['NaNO3', 'natriumnitrat'], ['KBr', 'kaliumbromid'],
  ['CaCl2', 'kalsiumklorid'], ['NaI', 'natriumjodid'], ['Ba(NO3)2', 'bariumnitrat'], ['LiCl', 'litiumklorid']
];
/* Amfolytter: ionet kan både avgi og ta opp et proton */
const AMFO = [
  {s:'NaHCO3', sn:'natriumhydrogenkarbonat', ion:'HCO3^-', in:'hydrogenkarbonationet', Ka:4.7e-11, acid:'H2CO3', acn:'karbonsyre', KaA:4.5e-7, base:'CO3^2-'},
  {s:'NaH2PO4', sn:'natriumdihydrogenfosfat', ion:'H2PO4^-', in:'dihydrogenfosfationet', Ka:6.2e-8, acid:'H3PO4', acn:'fosforsyre', KaA:6.9e-3, base:'HPO4^2-'},
  {s:'Na2HPO4', sn:'dinatriumhydrogenfosfat', ion:'HPO4^2-', in:'hydrogenfosfationet', Ka:4.8e-13, acid:'H2PO4^-', acn:'dihydrogenfosfationet', KaA:6.2e-8, base:'PO4^3-'},
  {s:'NaHSO3', sn:'natriumhydrogensulfitt', ion:'HSO3^-', in:'hydrogensulfittionet', Ka:6.3e-8, acid:'H2SO3', acn:'svovelsyrling', KaA:1.4e-2, base:'SO3^2-'},
  {s:'NaHSO4', sn:'natriumhydrogensulfat', ion:'HSO4^-', in:'hydrogensulfationet', Ka:1.0e-2, acid:'H2SO4', acn:'svovelsyre', KaA:null, base:'SO4^2-'},
  {s:'NaHS', sn:'natriumhydrogensulfid', ion:'HS^-', in:'hydrogensulfidionet', Ka:1.0e-19, acid:'H2S', acn:'hydrogensulfid', KaA:8.9e-8, base:'S^2-'}
];
/* Oksider i vann */
const OXIDES = [
  {f:'CO2', n:'karbondioksid', t:'sur', L:[[1,'CO2'],[1,'H2O']], R:[[1,'H2CO3']]},
  {f:'SO2', n:'svoveldioksid', t:'sur', L:[[1,'SO2'],[1,'H2O']], R:[[1,'H2SO3']]},
  {f:'SO3', n:'svoveltrioksid', t:'sur', L:[[1,'SO3'],[1,'H2O']], R:[[1,'H2SO4']]},
  {f:'NO2', n:'nitrogendioksid', t:'sur', L:[[2,'NO2'],[1,'H2O']], R:[[1,'HNO3'],[1,'HNO2']]},
  {f:'P4O10', n:'tetrafosfordekaoksid', t:'sur', L:[[1,'P4O10'],[6,'H2O']], R:[[4,'H3PO4']]},
  {f:'Na2O', n:'natriumoksid', t:'basisk', L:[[1,'Na2O'],[1,'H2O']], R:[[2,'NaOH']]},
  {f:'K2O', n:'kaliumoksid', t:'basisk', L:[[1,'K2O'],[1,'H2O']], R:[[2,'KOH']]},
  {f:'Li2O', n:'litiumoksid', t:'basisk', L:[[1,'Li2O'],[1,'H2O']], R:[[2,'LiOH']]},
  {f:'CaO', n:'kalsiumoksid', t:'basisk', L:[[1,'CaO'],[1,'H2O']], R:[[1,'Ca(OH)2']]},
  {f:'MgO', n:'magnesiumoksid', t:'basisk', L:[[1,'MgO'],[1,'H2O']], R:[[1,'Mg(OH)2']]},
  {f:'BaO', n:'bariumoksid', t:'basisk', L:[[1,'BaO'],[1,'H2O']], R:[[1,'Ba(OH)2']]}
];
const SBN = ['Sur', 'Basisk', 'Nøytral'];

/* Skrevet protolyselikning: én partikkel fra saltet + vann ⇌ produkter */
function protEqTask(L, R, spect, prompt, solution, hint) {
  const keys = side => { const m = {}; side.forEach(([c, f]) => m[ionKeyF(f)] = c); return m; };
  const tl = keys(L), tr = keys(R), sp = spect.map(ionKeyF);
  const same = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => b[k] === a[k]);
  const sameK = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => k in b);
  return {
    kind: 'equation', prompt: prompt + '<p class="help" style="font-size:.9rem">Bruk &lt;=&gt; som likevektspil, f.eks. NH3 + H2O &lt;=&gt; NH4^+ + OH^-</p>',
    solution, hint, answerHTML: eqRev(L, R),
    check(inp) {
      if (!inp.trim()) return { ok: false, noCount: true, msg: 'Skriv inn likningen.' };
      const p = parseIonEq(inp);
      if (p.err) return { ok: false, noCount: true, msg: p.err };
      const [a, b] = p.sides, all = [...Object.keys(a), ...Object.keys(b)];
      if (same(a, tl) && same(b, tr)) return { ok: true };
      if (same(a, tr) && same(b, tl)) return { ok: false, msg: 'Likningen er snudd. Ionet fra saltet og vann skal stå på venstre side.' };
      if (all.some(k => sp.includes(k))) return { ok: false, msg: 'Tilskuerionet reagerer ikke med vann – finn ionet som er en svak syre eller base.' };
      if (all.includes('H^1+')) return { ok: false, noCount: true, msg: `Skriv likningen med H<sub>2</sub>O og ${fmtF('H3O^+')} i stedet for H<sup>+</sup>.` };
      if (sameK(a, tl) && sameK(b, tr)) return { ok: false, msg: 'Riktige stoffer, men sjekk koeffisientene.' };
      if (sameK(a, tl)) {
        const A = keyTot(a), B = keyTot(b);
        const off = Object.keys({ ...A, ...B }).filter(k => k !== 'q').find(e => (A[e] || 0) !== (B[e] || 0));
        if (off) return { ok: false, msg: `Venstre side er riktig, men likningen er ikke balansert – sjekk antall ${off}-atomer.` };
        if (A.q !== B.q) return { ok: false, msg: 'Venstre side er riktig, men ladningen stemmer ikke. Sjekk produktene.' };
        return { ok: false, msg: 'Venstre side er riktig – sjekk produktene. Tas det opp eller avgis et proton?' };
      }
      return { ok: false, msg: 'Feil – prøv igjen. Start med ionet fra saltet som reagerer med vann.' };
    }
  };
}

function genSaltprot(level) {
  if (level === 1) {
    if (Math.random() < 0.4) {
      LASTCAT = 'Oksider i vann';
      const O = pick(OXIDES);
      return choiceTask(`${esc(O.n[0].toUpperCase() + O.n.slice(1))} (${fmtF(O.f)}) reagerer med vann. Blir løsningen sur eller basisk?`,
        ['Sur', 'Basisk'], O.t === 'sur' ? 'Sur' : 'Basisk',
        `<p>${eqArr(O.L, O.R)}</p><p>${O.t === 'sur' ? 'Ikke-metalloksider gir syrer med vann – løsningen blir <b>sur</b>.' : 'Metalloksider gir hydroksider med vann – løsningen blir <b>basisk</b>.'}</p>`);
    }
    LASTCAT = 'Sur, basisk eller nøytral';
    const r = Math.random();
    if (r < 0.37) {
      const S = pick(BSALT);
      return choiceTask(`Saltet ${S.sn} (${fmtF(S.s)}) løses i vann. Blir løsningen sur, basisk eller nøytral?`, SBN, 'Basisk',
        `<p>Saltet består av ${fmtF(S.c)} og ${fmtF(S.B)}. ${fmtF(S.c)} påvirker ikke pH.</p><p>${esc(S.bn[0].toUpperCase() + S.bn.slice(1))} er den korresponderende basen til ${esc(S.hn)}, som er en svak syre. Derfor er ${fmtF(S.B)} en svak base:</p>` +
        `<p>${eqRev([[1, S.B], [1, 'H2O']], [[1, S.HB], [1, 'OH^-']])}</p><p>Løsningen blir <b>basisk</b>.</p>`);
    }
    if (r < 0.67) {
      const S = pick(ASALT);
      return choiceTask(`Saltet ${S.sn} (${fmtF(S.s)}) løses i vann. Blir løsningen sur, basisk eller nøytral?`, SBN, 'Sur',
        `<p>Saltet består av ${fmtF(S.A)} og ${fmtF(S.a)}. ${fmtF(S.a)} er korresponderende base til en sterk syre og påvirker ikke pH.</p>` +
        `<p>${esc(S.an[0].toUpperCase() + S.an.slice(1))} er den korresponderende syren til ${esc(S.bn)}, som er en svak base. Derfor er ${fmtF(S.A)} en svak syre:</p>` +
        `<p>${eqRev([[1, S.A], [1, 'H2O']], [[1, S.B], [1, 'H3O^+']])}</p><p>Løsningen blir <b>sur</b>.</p>`);
    }
    const [f, n] = pick(NSALT);
    return choiceTask(`Saltet ${n} (${fmtF(f)}) løses i vann. Blir løsningen sur, basisk eller nøytral?`, SBN, 'Nøytral',
      `<p>Kationet kommer fra en sterk base og anionet fra en sterk syre. Ingen av ionene protolyseres i vann, så løsningen blir <b>nøytral</b>.</p>`);
  }

  if (level === 2) {
    if (Math.random() < 0.5) {
      LASTCAT = 'Ka · Kb = Kw';
      const typ = pick(['b', 'b', 'a', 'p']);
      if (typ === 'b') {
        const S = pick(BSALT), Kb = KW / S.Ka;
        return numTask({
          prompt: `K<sub>a</sub> for ${esc(S.hn)} (${fmtF(S.HB)}) er ${sci(S.Ka)}. Beregn K<sub>b</sub> for den korresponderende basen, ${esc(S.bn)} (${fmtF(S.B)}).`,
          expected: Kb, sig: 2, unit: '', sigCheck: false, tol: 0.03, answer: sci(Kb, 2),
          hint: `For et korresponderende syre-basepar er K<sub>a</sub> · K<sub>b</sub> = K<sub>w</sub>, der ${KW_HTML}.`,
          solution: `<p>K<sub>b</sub> = K<sub>w</sub> / K<sub>a</sub> = 1,0 · 10<sup>−14</sup> / ${sci(S.Ka)} = <b>${sci(Kb, 2)}</b></p>`
        });
      }
      if (typ === 'a') {
        const S = pick(ASALT.filter(x => x.s !== 'NH4NO3' && x.s !== '(NH4)2SO4')), Ka = KW / S.Kb;
        return numTask({
          prompt: `K<sub>b</sub> for ${esc(S.bn)} (${fmtF(S.B)}) er ${sci(S.Kb)}. Beregn K<sub>a</sub> for den korresponderende syren, ${esc(S.an)} (${fmtF(S.A)}).`,
          expected: Ka, sig: 2, unit: '', sigCheck: false, tol: 0.03, answer: sci(Ka, 2),
          hint: `For et korresponderende syre-basepar er K<sub>a</sub> · K<sub>b</sub> = K<sub>w</sub>, der ${KW_HTML}.`,
          solution: `<p>K<sub>a</sub> = K<sub>w</sub> / K<sub>b</sub> = 1,0 · 10<sup>−14</sup> / ${sci(S.Kb)} = <b>${sci(Ka, 2)}</b></p>`
        });
      }
      const S = pick(BSALT), pKa = -lg(S.Ka), pKaR = Math.round(pKa * 100) / 100, pKb = 14 - pKaR;
      return pHTask({
        prompt: `${esc(S.hn[0].toUpperCase() + S.hn.slice(1))} (${fmtF(S.HB)}) har pK<sub>a</sub> = ${dfix(pKaR, 2)}. Hva er pK<sub>b</sub> for ${esc(S.bn)} (${fmtF(S.B)})?`,
        val: pKb, dec: 2, label: 'pKb',
        hint: 'Fra K<sub>a</sub> · K<sub>b</sub> = K<sub>w</sub> følger pK<sub>a</sub> + pK<sub>b</sub> = 14,00 (ved 25 °C).',
        solution: `<p>pK<sub>b</sub> = 14,00 − pK<sub>a</sub> = 14,00 − ${dfix(pKaR, 2)} = <b>${dfix(pKb, 2)}</b></p>`
      });
    }
    LASTCAT = 'Protolyselikninger';
    if (Math.random() < 0.6) {
      const S = pick(BSALT);
      const ok = eqRev([[1, S.B], [1, 'H2O']], [[1, S.HB], [1, 'OH^-']]);
      const opts = shuffle([ok,
        eqRev([[1, S.HB], [1, 'H2O']], [[1, S.B], [1, 'H3O^+']]),
        eqRev([[1, S.B], [1, 'H2O']], [[1, S.HB], [1, 'H3O^+']]),
        eqRev([[1, S.c], [2, 'H2O']], [[1, S.c.replace('^+', '') + 'OH'], [1, 'H3O^+']])]);
      const t = choiceTask(`Saltet ${S.sn} (${fmtF(S.s)}) løses i vann, og løsningen blir basisk. Hvilken likning viser hvorfor?`, opts, ok,
        `<p>${fmtF(S.B)} er en svak base og tar opp et proton fra vann, slik at det dannes ${fmtF('OH^-')}:</p><p><b>${ok}</b></p><p>${fmtF(S.c)} er et tilskuerion og reagerer ikke med vann.</p>`, 2);
      t.stack = true; return t;
    }
    const S = pick(ASALT);
    const ok = eqRev([[1, S.A], [1, 'H2O']], [[1, S.B], [1, 'H3O^+']]);
    const aHB = { 'Cl^-': 'HCl', 'NO3^-': 'HNO3', 'SO4^2-': 'HSO4^-' }[S.a];
    const opts = shuffle([ok,
      eqRev([[1, S.B], [1, 'H2O']], [[1, S.A], [1, 'OH^-']]),
      eqRev([[1, S.A], [1, 'H2O']], [[1, S.B], [1, 'OH^-']]),
      eqRev([[1, S.a], [1, 'H2O']], [[1, aHB], [1, 'OH^-']])]);
    const t = choiceTask(`Saltet ${S.sn} (${fmtF(S.s)}) løses i vann, og løsningen blir sur. Hvilken likning viser hvorfor?`, opts, ok,
      `<p>${fmtF(S.A)} er en svak syre og gir et proton til vann, slik at det dannes ${fmtF('H3O^+')}:</p><p><b>${ok}</b></p><p>${fmtF(S.a)} er korresponderende base til en sterk syre og reagerer ikke med vann.</p>`, 2);
    t.stack = true; return t;
  }

  // Nivå 3
  if (Math.random() < 0.3) {
    LASTCAT = 'Protolyselikninger';
    if (Math.random() < 0.6) {
      const S = pick(BSALT), L = [[1, S.B], [1, 'H2O']], R = [[1, S.HB], [1, 'OH^-']];
      return protEqTask(L, R, [S.c], `Saltet ${S.sn} (${fmtF(S.s)}) løses i vann, og løsningen blir basisk. Skriv likningen for protolysen som gjør løsningen basisk.`,
        `<p>${fmtF(S.B)} er en svak base og tar opp et proton fra vann:</p><p><b>${eqRev(L, R)}</b></p><p>${fmtF(S.c)} er et tilskuerion.</p>`,
        `Hvilket ion i saltet er en svak base? Den tar opp et proton (H<sup>+</sup>) fra vann, og det dannes ${fmtF('OH^-')}.`);
    }
    const S = pick(ASALT), L = [[1, S.A], [1, 'H2O']], R = [[1, S.B], [1, 'H3O^+']];
    return protEqTask(L, R, [S.a], `Saltet ${S.sn} (${fmtF(S.s)}) løses i vann, og løsningen blir sur. Skriv likningen for protolysen som gjør løsningen sur.`,
      `<p>${fmtF(S.A)} er en svak syre og gir et proton til vann:</p><p><b>${eqRev(L, R)}</b></p><p>${fmtF(S.a)} er et tilskuerion.</p>`,
      `Hvilket ion i saltet er en svak syre? Det gir et proton (H<sup>+</sup>) til vann, og det dannes ${fmtF('H3O^+')}.`);
  }
  if (Math.random() < 0.4) {
    LASTCAT = 'Amfolytter';
    const X = pick(AMFO), Kb = X.KaA ? KW / X.KaA : 0, sur = X.Ka > Kb;
    const given = X.KaA
      ? `K<sub>a</sub> for ${esc(X.in)} (${fmtF(X.ion)}) er ${sci(X.Ka)}, og K<sub>a</sub> for ${esc(X.acn)} (${fmtF(X.acid)}) er ${sci(X.KaA)}.`
      : `K<sub>a</sub> for ${esc(X.in)} (${fmtF(X.ion)}) er ${sci(X.Ka)}. ${esc(X.acn[0].toUpperCase() + X.acn.slice(1))} (${fmtF(X.acid)}) er en sterk syre.`;
    const sol = `<p>${fmtF(X.ion)} er en amfolytt:</p><p>Som syre: ${eqRev([[1, X.ion], [1, 'H2O']], [[1, X.base], [1, 'H3O^+']])} &nbsp; K<sub>a</sub> = ${sci(X.Ka)}</p>` +
      `<p>Som base: ${eqRev([[1, X.ion], [1, 'H2O']], [[1, X.acid], [1, 'OH^-']])} &nbsp; ` +
      (X.KaA ? `K<sub>b</sub> = K<sub>w</sub> / K<sub>a</sub>(${fmtF(X.acid)}) = 1,0 · 10<sup>−14</sup> / ${sci(X.KaA)} = ${sci(Kb, 2)}</p>`
             : `${fmtF(X.acid)} er en sterk syre, så ${fmtF(X.ion)} er en svært svak base (K<sub>b</sub> ≈ 0).</p>`) +
      `<p>${sur ? 'K<sub>a</sub> > K<sub>b</sub>, så løsningen blir <b>sur</b>.' : 'K<sub>b</sub> > K<sub>a</sub>, så løsningen blir <b>basisk</b>.'}</p>`;
    const t = choiceTask(`Saltet ${X.sn} (${fmtF(X.s)}) løses i vann. ${given} Blir løsningen sur eller basisk?`, ['Sur', 'Basisk'], sur ? 'Sur' : 'Basisk', sol);
    t.hint = `${fmtF(X.ion)} kan både avgi og ta opp et proton. Finn K<sub>b</sub> for ionet med K<sub>a</sub> · K<sub>b</sub> = K<sub>w</sub>, og sammenlign med K<sub>a</sub>.`;
    return t;
  }
  LASTCAT = 'pH i saltløsninger';
  const useMass = Math.random() < 0.35, k = pick([2, 3]);
  const volOpts = [[100.0, 4], [250.0, 4], [500.0, 4]];
  if (Math.random() < 0.55) {
    const S = pick(BSALT), Kb = KW / S.Ka;
    let c; do { c = genConc(k, -2, -1); } while (c / Kb < 100);
    const M = molarMass(S.s);
    let lead = `Du har en ${fmtNum(c, k)} mol/L løsning av ${S.sn} (${fmtF(S.s)})`, csol = '';
    if (useMass) {
      const [V, kV] = pick(volOpts), m = roundSig(c * V / 1000 * M, k); c = m / M / (V / 1000);
      lead = `${fmtNum(m, k)} g ${S.sn} (${fmtF(S.s)}) løses i vann til ${fmtNum(V, kV)} mL løsning`;
      csol = `<p>${mLine(S.s)}</p><p>c = n / V = (${fmtNum(m, k)} g / ${fmt2(M)} g/mol) / ${fmtNum(V / 1000, kV)} L = ${fmtNum(c, 3)} mol/L</p>`;
    }
    const OH = Math.sqrt(Kb * c), pOH = -lg(OH), pH = 14 - pOH;
    return pHTask({
      prompt: `${lead}. K<sub>a</sub> for ${esc(S.hn)} (${fmtF(S.HB)}) er ${sci(S.Ka)}. Hva er pH i løsningen?`,
      val: pH, dec: Math.min(k, 2),
      hint: `${fmtF(S.B)} er en svak base. Finn K<sub>b</sub> = K<sub>w</sub> / K<sub>a</sub>, og bruk [${OHm}] = √(K<sub>b</sub> · c).`,
      solution: csol + `<p>${eqRev([[1, S.B], [1, 'H2O']], [[1, S.HB], [1, 'OH^-']])}</p>` +
        `<p>K<sub>b</sub> = 1,0 · 10<sup>−14</sup> / ${sci(S.Ka)} = ${sci(Kb, 2)}</p>` +
        `<p>[${OHm}] = √(${sci(Kb, 2)} · ${fmtNum(c, 3)}) = ${sci(OH, 3)} mol/L &nbsp;→&nbsp; pOH = ${dfix(pOH, 2)}</p><p>pH = 14,00 − ${dfix(pOH, 2)} = <b>${dfix(pH, Math.min(k, 2))}</b></p>`
    });
  }
  const S = pick(ASALT), Ka = KW / S.Kb;
  let c; do { c = genConc(k, -2, -1); } while (c * S.k / Ka < 100);
  const M = molarMass(S.s);
  let lead = `Du har en ${fmtNum(c, k)} mol/L løsning av ${S.sn} (${fmtF(S.s)})`, csol = '';
  if (useMass) {
    const [V, kV] = pick(volOpts), m = roundSig(c * V / 1000 * M, k); c = m / M / (V / 1000);
    lead = `${fmtNum(m, k)} g ${S.sn} (${fmtF(S.s)}) løses i vann til ${fmtNum(V, kV)} mL løsning`;
    csol = `<p>${mLine(S.s)}</p><p>c = n / V = (${fmtNum(m, k)} g / ${fmt2(M)} g/mol) / ${fmtNum(V / 1000, kV)} L = ${fmtNum(c, 3)} mol/L</p>`;
  }
  const cA = c * S.k, H = Math.sqrt(Ka * cA), pH = -lg(H);
  return pHTask({
    prompt: `${lead}. K<sub>b</sub> for ${esc(S.bn)} (${fmtF(S.B)}) er ${sci(S.Kb)}. Hva er pH i løsningen?`,
    val: pH, dec: Math.min(k, 2),
    hint: `${fmtF(S.A)} er en svak syre. Finn K<sub>a</sub> = K<sub>w</sub> / K<sub>b</sub>, og bruk [${H3O}] = √(K<sub>a</sub> · c).` + (S.k > 1 ? ` Husk at hver formelenhet gir to ${fmtF(S.A)}.` : ''),
    solution: csol + (S.k > 1 ? `<p>[${fmtF(S.A)}] = 2 · ${fmtNum(c, 3)} = ${fmtNum(cA, 3)} mol/L</p>` : '') +
      `<p>${eqRev([[1, S.A], [1, 'H2O']], [[1, S.B], [1, 'H3O^+']])}</p>` +
      `<p>K<sub>a</sub> = 1,0 · 10<sup>−14</sup> / ${sci(S.Kb)} = ${sci(Ka, 2)}</p>` +
      `<p>[${H3O}] = √(${sci(Ka, 2)} · ${fmtNum(cA, 3)}) = ${sci(H, 3)} mol/L</p><p>pH = <b>${dfix(pH, Math.min(k, 2))}</b></p>`
  });
}

/* =========================================================
   OMRÅDE: Bufferberegninger (Kjemi 2)
   ========================================================= */
const BUF2 = [
  {as:'CH3COOH', bs:'CH3COO^-', a:'CH3COOH', an:'eddiksyre', b:'CH3COONa', bn:'natriumacetat', Ka:1.8e-5, aSalt:false},
  {as:'HCOOH', bs:'HCOO^-', a:'HCOOH', an:'maursyre', b:'HCOONa', bn:'natriumformiat', Ka:1.8e-4, aSalt:false},
  {as:'HF', bs:'F^-', a:'HF', an:'hydrogenfluorid', b:'NaF', bn:'natriumfluorid', Ka:6.3e-4, aSalt:false},
  {as:'C6H5COOH', bs:'C6H5COO^-', a:'C6H5COOH', an:'benzosyre', b:'C6H5COONa', bn:'natriumbenzoat', Ka:6.3e-5, aSalt:false},
  {as:'HClO', bs:'ClO^-', a:'HClO', an:'hypoklorsyre', b:'NaClO', bn:'natriumhypokloritt', Ka:4.0e-8, aSalt:false},
  {as:'H2PO4^-', bs:'HPO4^2-', a:'NaH2PO4', an:'natriumdihydrogenfosfat', b:'Na2HPO4', bn:'dinatriumhydrogenfosfat', Ka:6.2e-8, aSalt:true},
  {as:'NH4^+', bs:'NH3', a:'NH4Cl', an:'ammoniumklorid', b:'NH3', bn:'ammoniakk', Ka:5.6e-10, aSalt:true},
  {as:'HCO3^-', bs:'CO3^2-', a:'NaHCO3', an:'natriumhydrogenkarbonat', b:'Na2CO3', bn:'natriumkarbonat', Ka:4.7e-11, aSalt:true}
];
const pKaOf = P => -lg(P.Ka);
const pairTxt = P => `${esc(P.an)} (${fmtF(P.a)}) og ${esc(P.bn)} (${fmtF(P.b)})`;
const isAcidWeak = P => !P.aSalt || P.a === 'NH4Cl';

function bufPH(P) {
  const pKa = pKaOf(P), na = roundSig(rnd(0.05, 0.5), 2), nb = roundSig(rnd(0.05, 0.5), 2);
  const intro = `En bufferløsning inneholder ${fmtNum(na, 2)} mol ${esc(P.an)} (${fmtF(P.a)}) og ${fmtNum(nb, 2)} mol ${esc(P.bn)} (${fmtF(P.b)}). K<sub>a</sub> for ${fmtF(P.as)} er ${sci(P.Ka)}.`;
  return { pKa, na, nb, intro };
}
function genBuffer2(level) {
  if (level === 1 && Math.random() < 0.35) {
    LASTCAT = 'pH i buffer';
    const P = pick(BUF2), { pKa, na, nb, intro } = bufPH(P), pH = pKa + lg(nb / na);
    return pHTask({
      prompt: intro + ' Hva er pH?', val: pH, dec: 2,
      hint: 'Bufferlikningen: pH = pK<sub>a</sub> + log(n<sub>base</sub> / n<sub>syre</sub>), der pK<sub>a</sub> = −log K<sub>a</sub>.',
      solution: `<p>pK<sub>a</sub> = −log(${sci(P.Ka)}) = ${dfix(pKa, 2)}</p><p>pH = ${dfix(pKa, 2)} + log(${fmtNum(nb, 2)} / ${fmtNum(na, 2)}) = <b>${dfix(pH, 2)}</b></p>`
    });
  }
  if (level === 3 && Math.random() < 0.45) {
    LASTCAT = 'pH etter tilsetning';
    const P = pick(BUF2), { pKa, na, nb, intro } = bufPH(P);
    const addAcid = Math.random() < 0.5, lim = addAcid ? nb : na, x = roundSig(rnd(0.1, 0.6) * lim, 2);
    const na2 = addAcid ? na + x : na - x, nb2 = addAcid ? nb - x : nb + x, pH = pKa + lg(nb2 / na2);
    const X = addAcid ? pick(STRONG_A) : pick(STRONG_B);
    return pHTask({
      prompt: intro + ` Du tilsetter ${fmtNum(x, 2)} mol ${X.n} (${fmtF(X.f)}). Hva blir pH?`, val: pH, dec: 2,
      hint: addAcid ? 'Den sterke syren reagerer med basen i bufferen: n<sub>base</sub> minker og n<sub>syre</sub> øker like mye. Bruk så bufferlikningen.'
        : 'Den sterke basen reagerer med syren i bufferen: n<sub>syre</sub> minker og n<sub>base</sub> øker like mye. Bruk så bufferlikningen.',
      solution: `<p>pK<sub>a</sub> = ${dfix(pKa, 2)}</p><p>Etter tilsetning: n<sub>syre</sub> = ${fmtNum(na, 2)} ${addAcid ? '+' : '−'} ${fmtNum(x, 2)} = ${fmtNum(na2, 3)} mol, ` +
        `n<sub>base</sub> = ${fmtNum(nb, 2)} ${addAcid ? '−' : '+'} ${fmtNum(x, 2)} = ${fmtNum(nb2, 3)} mol</p>` +
        `<p>pH = ${dfix(pKa, 2)} + log(${fmtNum(nb2, 3)} / ${fmtNum(na2, 3)}) = <b>${dfix(pH, 2)}</b></p>`
    });
  }
  if (level === 1) {
    if (Math.random() < 0.5) {
      LASTCAT = 'Er det en buffer?';
      const P = pick(BUF2.filter(x => ['CH3COOH', 'HCOOH', 'HF', 'NH4Cl'].includes(x.a)));
      const SA = pick(STRONG_A), SB = pick(STRONG_B);
      const n1 = roundSig(rnd(0.10, 0.50), 2), half = roundSig(n1 * rnd(0.3, 0.7), 2);
      const weakAcid = P.a !== 'NH4Cl';
      const cases = [
        [true, `${fmtNum(n1, 2)} mol ${fmtF(P.a)} og ${fmtNum(roundSig(rnd(0.10, 0.50), 2), 2)} mol ${fmtF(P.b)}`, `Blandingen inneholder en svak syre (${fmtF(P.as)}) og dens korresponderende base (${fmtF(P.bs)}). Det er en buffer.`],
        weakAcid
          ? [true, `${fmtNum(n1, 2)} mol ${fmtF(P.a)} og ${fmtNum(half, 2)} mol ${fmtF(SB.f)}`, `${fmtF(SB.f)} reagerer med en del av den svake syren og danner den korresponderende basen. Det blir igjen ${fmtNum(n1 - half, 2)} mol syre og ${fmtNum(half, 2)} mol base – det er en buffer.`]
          : [true, `${fmtNum(n1, 2)} mol ${fmtF('NH3')} og ${fmtNum(half, 2)} mol ${fmtF(SA.f)}`, `${fmtF(SA.f)} reagerer med en del av ammoniakken og danner ${fmtF('NH4^+')}. Det blir igjen både NH<sub>3</sub> og NH<sub>4</sub><sup>+</sup> – det er en buffer.`],
        weakAcid
          ? [false, `${fmtNum(n1, 2)} mol ${fmtF(P.a)} og ${fmtNum(n1, 2)} mol ${fmtF(SB.f)}`, `${fmtF(SB.f)} nøytraliserer all den svake syren. Det blir bare igjen den korresponderende basen, så det er ingen buffer.`]
          : [false, `${fmtNum(n1, 2)} mol ${fmtF('NH3')} og ${fmtNum(n1, 2)} mol ${fmtF(SA.f)}`, `${fmtF(SA.f)} reagerer med all ammoniakken. Det blir bare igjen ${fmtF('NH4^+')}, så det er ingen buffer.`],
        [false, `${fmtNum(n1, 2)} mol ${fmtF(SA.f)} og ${fmtNum(n1, 2)} mol ${fmtF(SA.f === 'HCl' ? 'NaCl' : SA.f === 'HNO3' ? 'NaNO3' : 'NaBr')}`, `${fmtF(SA.f)} er en sterk syre, og den korresponderende basen er så svak at den ikke tar opp protoner. Det er ingen buffer.`],
        [false, `${fmtNum(n1, 2)} mol ${fmtF(weakAcid ? P.a : 'NH3')} og ${fmtNum(roundSig(rnd(0.10, 0.50), 2), 2)} mol ${fmtF('NaCl')}`, `NaCl er ikke den korresponderende ${weakAcid ? 'basen' : 'syren'} til ${fmtF(weakAcid ? P.a : 'NH3')}. Det er ingen buffer.`],
        [false, `${fmtNum(n1, 2)} mol ${fmtF(weakAcid ? P.a : 'NH3')} og ${fmtNum(roundSig(rnd(0.05, 0.30), 2), 2)} mol ${fmtF(weakAcid ? SA.f : SB.f)}`, `En buffer må inneholde en svak syre og dens korresponderende base. ${weakAcid ? 'En svak og en sterk syre' : 'En svak og en sterk base'} gir ingen buffer.`]
      ];
      const C = Math.random() < 0.5 ? pick(cases.filter(x => x[0])) : pick(cases.filter(x => !x[0]));
      return choiceTask(`Du løser ${C[1]} i vann til 1,00 L løsning. Er løsningen en buffer?`, ['Ja', 'Nei'], C[0] ? 'Ja' : 'Nei', `<p>${C[2]}</p>`);
    }
    LASTCAT = 'Bufferområde og valg av buffer';
    if (Math.random() < 0.5) {
      const P = pick(BUF2), pKa = pKaOf(P), lo = pKa - 1, hi = pKa + 1;
      const ok = `${dfix(lo, 1)} – ${dfix(hi, 1)}`;
      const others = [...new Set(shuffle(BUF2.filter(x => Math.abs(pKaOf(x) - pKa) > 1.2)).map(x => `${dfix(pKaOf(x) - 1, 1)} – ${dfix(pKaOf(x) + 1, 1)}`))].filter(x => x !== ok).slice(0, 3);
      return choiceTask(`En buffer lages av ${pairTxt(P)}. K<sub>a</sub> for den sure komponenten er ${sci(P.Ka)}. Omtrent hvilket pH-område virker bufferen best i?`,
        shuffle([ok, ...others]), ok,
        `<p>pK<sub>a</sub> = −log(${sci(P.Ka)}) = ${dfix(pKa, 2)}</p><p>En buffer virker best når pH ≈ pK<sub>a</sub> ± 1, altså omtrent <b>${ok}</b>.</p>`);
    }
    const four = shuffle(BUF2).slice(0, 4), target = pick(four), pT = Math.round((pKaOf(target) + rnd(-0.4, 0.4)) * 10) / 10;
    if (four.some(x => x !== target && Math.abs(pKaOf(x) - pT) <= Math.abs(pKaOf(target) - pT) + 0.3)) return genBuffer2(1);
    const opts = four.map(x => `${fmtF(x.a)} / ${fmtF(x.b)}`), ok = `${fmtF(target.a)} / ${fmtF(target.b)}`;
    const t = choiceTask(`Du skal lage en buffer med pH = ${dfix(pT, 1)}. Hvilket syre-basepar passer best?` +
      tableHTML(['Syre / base', 'K<sub>a</sub> for syren'], four.map(x => [`${fmtF(x.a)} / ${fmtF(x.b)}`, sci(x.Ka)])), opts, ok,
      `<p>Velg paret der pK<sub>a</sub> ligger nærmest ønsket pH:</p><p>` + four.map(x => `${fmtF(x.a)}: pK<sub>a</sub> = ${dfix(pKaOf(x), 2)}`).join('<br>') +
      `</p><p>Best: <b>${ok}</b></p>`);
    t.hint = 'Regn ut pK<sub>a</sub> = −log K<sub>a</sub> for hvert par. Bufferen virker best når pH ligger nær pK<sub>a</sub>.';
    return t;
  }

  if (level === 2) {
    const P = pick(BUF2), pKa = pKaOf(P);
    const pH = Math.round((pKa + rnd(-0.8, 0.8)) * 100) / 100, r = Math.pow(10, pH - pKa);
    const typ = pick(['ratio', 'mass', 'mass', 'sb', 'sb']);
    if (typ === 'ratio') {
      LASTCAT = 'Lage buffer med ønsket pH';
      return numTask({
        prompt: `Du skal lage en buffer med pH = ${dfix(pH, 2)} av ${pairTxt(P)}. K<sub>a</sub> = ${sci(P.Ka)}. Hvilket forhold n(base) / n(syre) må du ha?`,
        expected: r, sig: 2, unit: '', sigCheck: false, tol: 0.05, answer: fmtNum(r, 2),
        hint: 'Bufferlikningen: pH = pK<sub>a</sub> + log(n<sub>base</sub> / n<sub>syre</sub>). Løs for forholdet: n<sub>base</sub> / n<sub>syre</sub> = 10<sup>pH − pK<sub>a</sub></sup>.',
        solution: `<p>pK<sub>a</sub> = ${dfix(pKa, 2)}</p><p>n<sub>base</sub> / n<sub>syre</sub> = 10<sup>${dfix(pH, 2)} − ${dfix(pKa, 2)}</sup> = <b>${fmtNum(r, 2)}</b></p>`
      });
    }
    if (typ === 'mass') {
      LASTCAT = 'Lage buffer med ønsket pH';
      const [V, kV] = pick([[100.0, 4], [250.0, 4], [500.0, 4], [1.00, 3]]), VL = V > 5 ? V / 1000 : V, Vtxt = V > 5 ? `${fmtNum(V, kV)} mL` : `${fmtNum(V, kV)} L`;
      const c = roundSig(rnd(0.05, 0.5), 3), nGiven = c * VL;
      const add = P.b === 'NH3' ? false : !P.aSalt ? true : Math.random() < 0.5;   // NH3 kan ikke veies – da veies NH4Cl
      const nNeed = add ? r * nGiven : nGiven / r, fAdd = add ? P.b : P.a, M = molarMass(fAdd), m = nNeed * M;
      return numTask({
        prompt: `Du har ${Vtxt} av en ${fmtNum(c, 3)} mol/L løsning av ${esc(add ? P.an : P.bn)} (${fmtF(add ? P.a : P.b)}). Hvor mange gram ${esc(add ? P.bn : P.an)} (${fmtF(fAdd)}) må du løse i den for å få en buffer med pH = ${dfix(pH, 2)}? K<sub>a</sub> = ${sci(P.Ka)}.`,
        expected: m, sig: 3, unit: U.g, tol: 0.03,
        hint: `Finn forholdet n<sub>base</sub> / n<sub>syre</sub> = 10<sup>pH − pK<sub>a</sub></sup>. Regn ut stoffmengden du har, finn stoffmengden du trenger, og gjør om til gram.`,
        solution: `<p>pK<sub>a</sub> = ${dfix(pKa, 2)} &nbsp;→&nbsp; n<sub>base</sub> / n<sub>syre</sub> = 10<sup>${dfix(pH, 2)} − ${dfix(pKa, 2)}</sup> = ${fmtNum(r, 3)}</p>` +
          `<p>n(${fmtF(add ? P.a : P.b)}) = ${fmtNum(c, 3)} mol/L · ${fmtNum(VL, 3)} L = ${fmtNum(nGiven, 3)} mol</p>` +
          `<p>n(${fmtF(fAdd)}) = ${add ? `${fmtNum(r, 3)} · ${fmtNum(nGiven, 3)}` : `${fmtNum(nGiven, 3)} / ${fmtNum(r, 3)}`} = ${fmtNum(nNeed, 3)} mol</p>` +
          `<p>${mLine(fAdd)}</p><p>m = ${fmtNum(nNeed, 3)} mol · ${fmt2(M)} g/mol = <b>${fmtNum(m, 3)} g</b></p>`
      });
    }
    LASTCAT = 'Buffer fra svak syre og sterk base';
    const W = pick(BUF2.filter(x => isAcidWeak(x)));
    const wAcid = W.a !== 'NH4Cl', wpKa = pKaOf(W);
    const Vw = pick([50.0, 100.0, 200.0, 250.0]), cw = roundSig(rnd(0.10, 0.50), 3), nw = cw * Vw / 1000;
    const X = wAcid ? pick(STRONG_B) : pick(STRONG_A), cx = roundSig(rnd(0.10, 0.50), 3);
    const weakF = wAcid ? W.a : 'NH3', weakN = wAcid ? W.an : 'ammoniakk';
    if (Math.random() < 0.5) {
      // finn pH etter tilsetning
      const frac = rnd(0.2, 0.8), Vx = roundSig(frac * nw / cx * 1000, 3), nx = cx * Vx / 1000;
      const nA = wAcid ? nw - nx : nx, nB = wAcid ? nx : nw - nx, pHr = wpKa + lg(nB / nA);
      return pHTask({
        prompt: `Du blander ${fmtNum(Vw, 3)} mL ${fmtNum(cw, 3)} mol/L ${esc(weakN)} (${fmtF(weakF)}) med ${fmtNum(Vx, 3)} mL ${fmtNum(cx, 3)} mol/L ${esc(X.n)} (${fmtF(X.f)}). K<sub>a</sub> for ${fmtF(wAcid ? W.a : 'NH4^+')} er ${sci(W.Ka)}. Hva er pH i blandingen?`,
        val: pHr, dec: 2,
        hint: wAcid ? `${fmtF(X.f)} reagerer med den svake syren og danner like mye av den korresponderende basen. Finn stoffmengdene etter reaksjonen og bruk bufferlikningen.`
          : `${fmtF(X.f)} reagerer med ammoniakk og danner like mye ${fmtF('NH4^+')}. Finn stoffmengdene etter reaksjonen og bruk bufferlikningen.`,
        solution: `<p>n(${fmtF(weakF)}) = ${fmtNum(cw, 3)} · ${fmtNum(Vw / 1000, 3)} = ${fmtNum(nw, 3)} mol, &nbsp; n(${fmtF(X.f)}) = ${fmtNum(cx, 3)} · ${fmtNum(Vx / 1000, 3)} = ${fmtNum(nx, 3)} mol</p>` +
          `<p>Etter reaksjonen: n<sub>syre</sub> = ${fmtNum(nA, 3)} mol, n<sub>base</sub> = ${fmtNum(nB, 3)} mol</p>` +
          `<p>pH = ${dfix(wpKa, 2)} + log(${fmtNum(nB, 3)} / ${fmtNum(nA, 3)}) = <b>${dfix(pHr, 2)}</b></p>` +
          (Math.abs(nA - nB) / nw < 0.02 ? '<p>Halvparten er nøytralisert, så pH = pK<sub>a</sub>.</p>' : '')
      });
    }
    // finn volum sterk base/syre for ønsket pH
    const pHw = Math.round((wpKa + rnd(-0.7, 0.7)) * 100) / 100, rw = Math.pow(10, pHw - wpKa);
    const nx = wAcid ? rw * nw / (1 + rw) : nw / (1 + rw), Vx = nx / cx * 1000;
    return numTask({
      prompt: `Du har ${fmtNum(Vw, 3)} mL ${fmtNum(cw, 3)} mol/L ${esc(weakN)} (${fmtF(weakF)}). Hvor mange mL ${fmtNum(cx, 3)} mol/L ${esc(X.n)} (${fmtF(X.f)}) må du tilsette for å få en buffer med pH = ${dfix(pHw, 2)}? K<sub>a</sub> for ${fmtF(wAcid ? W.a : 'NH4^+')} er ${sci(W.Ka)}.`,
      expected: Vx, sig: 3, unit: U.mL, tol: 0.03,
      hint: `Kall stoffmengden ${fmtF(X.f)} for x. Etter reaksjonen er ${wAcid ? 'n<sub>base</sub> = x og n<sub>syre</sub> = n − x' : 'n<sub>syre</sub> = x og n<sub>base</sub> = n − x'}. Sett inn i n<sub>base</sub> / n<sub>syre</sub> = 10<sup>pH − pK<sub>a</sub></sup> og løs for x.`,
      solution: `<p>pK<sub>a</sub> = ${dfix(wpKa, 2)} &nbsp;→&nbsp; n<sub>base</sub> / n<sub>syre</sub> = 10<sup>${dfix(pHw, 2)} − ${dfix(wpKa, 2)}</sup> = ${fmtNum(rw, 3)}</p>` +
        `<p>n(${fmtF(weakF)}) = ${fmtNum(cw, 3)} · ${fmtNum(Vw / 1000, 3)} = ${fmtNum(nw, 3)} mol</p>` +
        (wAcid ? `<p>x / (${fmtNum(nw, 3)} − x) = ${fmtNum(rw, 3)} &nbsp;→&nbsp; x = ${fmtNum(rw, 3)} · ${fmtNum(nw, 3)} / (1 + ${fmtNum(rw, 3)}) = ${fmtNum(nx, 3)} mol</p>`
               : `<p>(${fmtNum(nw, 3)} − x) / x = ${fmtNum(rw, 3)} &nbsp;→&nbsp; x = ${fmtNum(nw, 3)} / (1 + ${fmtNum(rw, 3)}) = ${fmtNum(nx, 3)} mol</p>`) +
        `<p>V = n / c = ${fmtNum(nx, 3)} mol / ${fmtNum(cx, 3)} mol/L = ${fmtNum(nx / cx, 3)} L = <b>${fmtNum(Vx, 3)} mL</b></p>`
    });
  }

  // Nivå 3: bufferkapasitet
  LASTCAT = 'Bufferkapasitet';
  const P = pick(BUF2), pKa = pKaOf(P);
  if (Math.random() < 0.6) {
    const na = roundSig(rnd(0.10, 0.50), 2), nb = roundSig(na * rnd(0.6, 1.6), 2), pH0 = pKa + lg(nb / na);
    const acid = Math.random() < 0.5, X = acid ? pick(STRONG_A) : pick(STRONG_B);
    const r = Math.pow(10, (acid ? pH0 - 1 : pH0 + 1) - pKa);
    const x = acid ? (nb - r * na) / (1 + r) : (r * na - nb) / (1 + r);
    return numTask({
      prompt: `En buffer inneholder ${fmtNum(na, 2)} mol ${esc(P.an)} (${fmtF(P.a)}) og ${fmtNum(nb, 2)} mol ${esc(P.bn)} (${fmtF(P.b)}). K<sub>a</sub> = ${sci(P.Ka)}. Hvor mange mol ${esc(X.n)} (${fmtF(X.f)}) kan du tilsette før pH har ${acid ? 'sunket' : 'steget'} med 1,00?`,
      expected: x, sig: 2, unit: U.mol, tol: 0.04,
      hint: `Finn start-pH med bufferlikningen. Ny pH er 1,00 ${acid ? 'lavere' : 'høyere'}. Kall stoffmengden ${fmtF(X.f)} for x: ${acid ? 'n<sub>base</sub> = n − x og n<sub>syre</sub> = n + x' : 'n<sub>syre</sub> = n − x og n<sub>base</sub> = n + x'}. Løs for x.`,
      solution: `<p>pK<sub>a</sub> = ${dfix(pKa, 2)}, start-pH = ${dfix(pKa, 2)} + log(${fmtNum(nb, 2)} / ${fmtNum(na, 2)}) = ${dfix(pH0, 2)}</p>` +
        `<p>Ny pH = ${dfix(acid ? pH0 - 1 : pH0 + 1, 2)} &nbsp;→&nbsp; n<sub>base</sub> / n<sub>syre</sub> = 10<sup>${dfix(acid ? pH0 - 1 : pH0 + 1, 2)} − ${dfix(pKa, 2)}</sup> = ${fmtNum(r, 3)}</p>` +
        (acid ? `<p>(${fmtNum(nb, 2)} − x) / (${fmtNum(na, 2)} + x) = ${fmtNum(r, 3)} &nbsp;→&nbsp; x = (${fmtNum(nb, 2)} − ${fmtNum(r, 3)} · ${fmtNum(na, 2)}) / (1 + ${fmtNum(r, 3)})</p>`
              : `<p>(${fmtNum(nb, 2)} + x) / (${fmtNum(na, 2)} − x) = ${fmtNum(r, 3)} &nbsp;→&nbsp; x = (${fmtNum(r, 3)} · ${fmtNum(na, 2)} − ${fmtNum(nb, 2)}) / (1 + ${fmtNum(r, 3)})</p>`) +
        `<p>x = <b>${fmtNum(x, 2)} mol</b></p>`
    });
  }
  const acid = Math.random() < 0.5;
  const amounts = shuffle([[0.10, 0.10], [0.50, 0.50], [0.10, 0.50], [0.50, 0.10]]);
  const score = ([a, b]) => acid ? b : a;
  const best = amounts.reduce((m, x) => score(x) > score(m) || (score(x) === score(m) && x[0] + x[1] > m[0] + m[1]) ? x : m);
  const opts = amounts.filter(x => !(score(x) === score(best) && x !== best));   // ingen to like gode svar
  const lab = ([a, b]) => `${fmtNum(a, 2)} mol ${fmtF(P.a)} + ${fmtNum(b, 2)} mol ${fmtF(P.b)}`;
  const t = choiceTask(`Bufferne nedenfor er laget av ${pairTxt(P)}, hver med totalvolum 1,00 L. Hvilken buffer kan ta opp mest tilsatt ${acid ? 'sterk syre' : 'sterk base'} før den brytes (før all ${acid ? 'basen' : 'syren'} er brukt opp)?`,
    opts.map(lab), lab(best),
    `<p>Tilsatt ${acid ? 'sterk syre reagerer med basen' : 'sterk base reagerer med syren'} i bufferen. Bufferen brytes når all ${acid ? 'basen' : 'syren'} er brukt opp.</p><p>Bufferen med mest ${acid ? 'base' : 'syre'} tåler mest: <b>${lab(best)}</b></p>`);
  t.hint = `Hvilken komponent i bufferen reagerer med ${acid ? 'en sterk syre' : 'en sterk base'}?`;
  return t;
}

/* =========================================================
   OMRÅDE: Organiske reaksjonstyper (Kjemi 2)
   Bygger på molekylmodellen fra organisk navnsetting (Kjemi 1):
   reaksjonene er transformasjoner av modellen.
   ========================================================= */
const OM = o => ({ cls: 'alkan', n: 2, ring: false, mb: null, fg: null, subs: [], r: 0, geo: null, ...o });
const oclone = m => JSON.parse(JSON.stringify(m));
const oname = m => orgName(m).name;
const RTYPES = ['Addisjon', 'Eliminasjon', 'Substitusjon', 'Kondensasjon', 'Hydrolyse', 'Oksidasjon', 'Reduksjon'];

/* Antall C-naboer og H-atomer på karbon i i en åpen kjede */
function oCdeg(m, i) { return (i > 1 ? 1 : 0) + (i < m.n ? 1 : 0) + m.subs.filter(s => s.p === i && (s.t === 'Me' || s.t === 'Et')).length; }
function oHcount(m, i) {
  const bo = j => (m.mb && m.mb.p === j ? m.mb.o : 1);
  let used = (i > 1 ? bo(i - 1) : 0) + (i < m.n ? bo(i) : 0) + m.subs.filter(s => s.p === i).length;
  if (m.fg === i) used += m.cls === 'on' ? 2 : 1;
  if (i === 1 && m.cls === 'al') used += 2;
  if (i === 1 && (m.cls === 'syre' || m.cls === 'ester')) used += 3;
  return 4 - used;
}
const randMe = (n, avoid = []) => {
  const k = Math.random() < 0.45 ? randInt(1, 2) : 0, out = [];
  for (let i = 0; i < k; i++) { const p = randInt(2, Math.max(2, n - 1)); if (!avoid.includes(p)) out.push({ p, t: 'Me' }); }
  return out;
};
function oTry(make, test = () => true) {
  for (let t = 0; t < 500; t++) { const m = make(); if (m && orgValid(m) && test(m)) return m; }
  return null;
}

/* ---- Tilfeldige utgangsstoffer ---- */
const rAlkene = test => oTry(() => { const n = randInt(2, 6); return OM({ cls: 'alken', n, mb: { p: randInt(1, n - 1), o: 2 }, subs: randMe(n) }); }, test);
const rAlkane = () => pick([OM({ n: 1 }), OM({ n: 2 }), OM({ ring: true, n: 5 }), OM({ ring: true, n: 6 }), OM({ n: 3, subs: [{ p: 2, t: 'Me' }, { p: 2, t: 'Me' }] })]);
const rAlcohol = test => oTry(() => { const n = randInt(1, 6), fg = randInt(1, n); return OM({ cls: 'ol', n, fg, subs: randMe(n) }); }, test);
const rHalo = test => oTry(() => { const n = randInt(1, 6), i = randInt(1, n); return OM({ n, subs: [...randMe(n, [i]), { p: i, t: pick(['Cl', 'Br', 'Br', 'I']) }] }); }, test);
const haloOf = m => m.subs.find(s => HALO.includes(s.t));
const alcType = m => { const d = oCdeg(m, m.fg); return d <= 1 ? 'primær' : d === 2 ? 'sekundær' : 'tertiær'; };

/* ---- Produkter ---- */
function pAdd(m, X, at) {             // X: 'H2' | 'OH' | 'Cl' | 'Br' | 'X2:Br'
  const x = oclone(m), p = m.mb.p; x.mb = null; x.cls = 'alkan';
  if (X === 'OH') { x.cls = 'ol'; x.fg = at; }
  else if (X.startsWith('X2:')) { const h = X.slice(3); x.subs.push({ p, t: h }, { p: p + 1, t: h }); }
  else if (X !== 'H2') x.subs.push({ p: at, t: X });
  return orgValid(x) ? x : null;
}
/* Markovnikov: X går til karbonet i dobbeltbindingen som har færrest H */
function markov(m) {
  const p = m.mb.p, q = p + 1, hp = oHcount(m, p), hq = oHcount(m, q);
  return hp === hq ? null : hp < hq ? { main: p, minor: q } : { main: q, minor: p };
}
/* Eliminasjon fra karbon i (OH eller halogen fjernes) */
function pElim(m, i) {
  const out = [];
  for (const j of [i - 1, i + 1]) {
    if (j < 1 || j > m.n || oHcount(m, j) < 1) continue;
    const x = oclone(m); x.cls = 'alken'; x.fg = null; x.subs = x.subs.filter(s => !(s.p === i && HALO.includes(s.t)));
    x.mb = { p: Math.min(i, j), o: 2 };
    if (!orgValid(x)) continue;
    x._deg = oCdeg(x, i) + oCdeg(x, j);
    if (!out.some(y => oname(y) === oname(x))) out.push(x);
  }
  return out;
}
function zaitsev(list) {
  const max = Math.max(...list.map(x => x._deg)), best = list.filter(x => x._deg === max);
  return best.length === 1 ? best[0] : null;
}
function pSubOH(h) { const x = oclone(h), X = haloOf(x); x.subs = x.subs.filter(s => s !== X); x.cls = 'ol'; x.fg = X.p; return orgValid(x) ? x : null; }
function pSubX(a, X) { const x = oclone(a); x.subs.push({ p: x.fg, t: X }); x.fg = null; x.cls = 'alkan'; return orgValid(x) ? x : null; }
function pSubCl2(m, X) {
  const x = oclone(m);
  if (x.ring) x.subs.push({ p: 1, t: X }); else x.subs.push({ p: 1, t: X });
  return orgValid(x) ? x : null;
}
function pOxPrim(a, toAcid) {
  const x = oclone(a), i = a.fg, n = a.n;
  x.cls = toAcid ? 'syre' : 'al'; x.fg = null;
  if (i === n && n > 1) x.subs = x.subs.map(s => ({ p: n + 1 - s.p, t: s.t }));
  return orgValid(x) ? x : null;
}
function pOxSec(a) { const x = oclone(a); x.cls = 'on'; return orgValid(x) ? x : null; }
function pAldToAcid(a) { const x = oclone(a); x.cls = 'syre'; return orgValid(x) ? x : null; }
function pRed(c) { const x = oclone(c); if (c.cls === 'al') { x.cls = 'ol'; x.fg = 1; } else x.cls = 'ol'; return orgValid(x) ? x : null; }
const primAlc = r => OM({ cls: 'ol', n: r, fg: 1 });

/* ---- Én reaksjon: {type, grp, L, R, lab, ask (indeks i R), expl, hint, opts?} ---- */
const T = f => ({ t: f });
const ON = s => s.charAt(0).toUpperCase() + s.slice(1);
const OXI = 'K<sub>2</sub>Cr<sub>2</sub>O<sub>7</sub> / H<sup>+</sup>';
function rxBuild(grp, mode) {         // mode: 'any' | 'unique' (nivå 2: bare ett produkt)
  for (let t = 0; t < 200; t++) {
    const r = rxTry(grp, mode); if (r) return r;
  }
  return null;
}
function rxTry(grp, mode) {
  if (grp === 'Addisjon') {
    const kind = pick(mode === 'L1' ? ['X2', 'HX', 'H2O'] : ['H2', 'X2', 'HX', 'H2O']);
    if (kind === 'H2') {
      const a = rAlkene(); if (!a) return null; const p = pAdd(a, 'H2'); if (!p) return null;
      return { type: 'Addisjon', grp, L: [{ m: a }, T('H2')], lab: 'katalysator (Pt)', R: [{ m: p }], ask: 0,
        expl: `H<sub>2</sub> adderes til dobbeltbindingen, og alkenet blir et alkan.`, hint: 'Ved addisjon brytes dobbeltbindingen, og et atom legges til på hvert av de to karbonatomene.' };
    }
    if (kind === 'X2') {
      const h = pick(['Br', 'Cl']), a = rAlkene(); if (!a) return null; const p = pAdd(a, 'X2:' + h); if (!p) return null;
      return { type: 'Addisjon', grp, L: [{ m: a }, T(h + '2')], lab: '', R: [{ m: p }], ask: 0,
        expl: `Ett ${h}-atom legges til på hvert av karbonatomene i dobbeltbindingen.`, hint: 'Ved addisjon brytes dobbeltbindingen, og et atom legges til på hvert av de to karbonatomene.' };
    }
    const X = kind === 'H2O' ? 'OH' : pick(['Cl', 'Br']);
    const a = rAlkene(m => { const x = pAdd(m, X, m.mb.p), y = pAdd(m, X, m.mb.p + 1); return x && y && (oname(x) === oname(y)); }); if (!a) return null;
    const p = pAdd(a, X, a.mb.p);
    return { type: 'Addisjon', grp, L: [{ m: a }, T(kind === 'H2O' ? 'H2O' : 'H' + X)], lab: kind === 'H2O' ? 'H<sup>+</sup> (katalysator)' : '', R: [{ m: p }], ask: 0,
      expl: kind === 'H2O' ? 'H og OH fra vann adderes til hvert sitt karbonatom i dobbeltbindingen, og det dannes en alkohol.' : `H og ${X} adderes til hvert sitt karbonatom i dobbeltbindingen.`,
      hint: 'Ved addisjon brytes dobbeltbindingen, og et atom eller en gruppe legges til på hvert av de to karbonatomene.' };
  }
  if (grp === 'Eliminasjon') {
    const fromAlc = Math.random() < 0.55;
    const s = fromAlc ? rAlcohol(m => m.n >= 2) : rHalo(m => m.n >= 2);
    if (!s) return null;
    const i = fromAlc ? s.fg : haloOf(s).p;
    if (mode !== 'L1' && s.subs.some(x => x.p === i && !HALO.includes(x.t))) return null;
    const ps = pElim(s, i); if (!ps.length || (mode !== 'L1' && ps.length !== 1)) return null;
    const p = mode === 'L1' ? (zaitsev(ps) || ps[0]) : ps[0];
    const X = fromAlc ? null : haloOf(s).t;
    return { type: 'Eliminasjon', grp, L: [{ m: s }], lab: fromAlc ? 'H<sub>2</sub>SO<sub>4</sub>, oppvarming' : 'KOH i etanol, oppvarming',
      R: [{ m: p }, T(fromAlc ? 'H2O' : 'H' + X)], ask: 0,
      expl: fromAlc ? 'OH-gruppen og et H-atom på nabokarbonet spaltes av som vann, og det dannes en dobbeltbinding.' : `${X}-atomet og et H-atom på nabokarbonet spaltes av som H${X}, og det dannes en dobbeltbinding.`,
      hint: 'Ved eliminasjon spaltes et lite molekyl av, og det dannes en dobbeltbinding mellom to nabokarbonatomer.' };
  }
  if (grp === 'Substitusjon') {
    const kind = pick(['Cl2', 'OH', 'HX']);
    if (kind === 'Cl2') {
      const a = rAlkane(), h = pick(['Cl', 'Br']), p = pSubCl2(a, h); if (!p) return null;
      return { type: 'Substitusjon', grp, L: [{ m: a }, T(h + '2')], lab: 'UV-lys', R: [{ m: p }, T('H' + h)], ask: 0,
        expl: `Et H-atom i alkanet byttes ut med et ${h}-atom. Alle H-atomene i ${esc(oname(a))} er likeverdige, så det blir bare ett monosubstituert produkt.`,
        hint: 'Ved substitusjon byttes ett atom eller én gruppe ut med et annet atom eller en annen gruppe.' };
    }
    if (kind === 'OH') {
      const h = rHalo(m => !m.subs.some(s => s.t === 'Me' && s.p === haloOf(m).p)); if (!h) return null; const p = pSubOH(h); if (!p) return null;
      const X = haloOf(h).t;
      return { type: 'Substitusjon', grp, L: [{ m: h }, T('OH^-')], lab: 'vannløsning', R: [{ m: p }, T(X + '^-')], ask: 0,
        expl: `${X}-atomet byttes ut med en OH-gruppe, og det dannes en alkohol.`, hint: 'Ved substitusjon byttes ett atom eller én gruppe ut med et annet atom eller en annen gruppe.' };
    }
    const a = rAlcohol(m => !m.subs.some(s => s.p === m.fg)), X = pick(['Cl', 'Br']); if (!a) return null; const p = pSubX(a, X); if (!p) return null;
    return { type: 'Substitusjon', grp, L: [{ m: a }, T('H' + X)], lab: '', R: [{ m: p }, T('H2O')], ask: 0,
      expl: `OH-gruppen byttes ut med et ${X}-atom, og det dannes vann.`, hint: 'Ved substitusjon byttes ett atom eller én gruppe ut med et annet atom eller en annen gruppe.' };
  }
  if (grp === 'Oksidasjon og reduksjon') {
    const kind = pick(mode === 'L1' ? ['prim', 'sec', 'ald', 'red', 'red'] : ['prim', 'prim', 'sec', 'sec', 'tert', 'ald', 'red', 'red']);
    if (kind === 'prim') {
      const a = rAlcohol(m => alcType(m) === 'primær' && (m.fg === 1 || m.fg === m.n)); if (!a) return null;
      const acid = Math.random() < 0.5, p = pOxPrim(a, acid); if (!p) return null;
      return { type: 'Oksidasjon', grp, L: [{ m: a }], lab: OXI + (acid ? ', overskudd' : ', destilleres av'), R: [{ m: p }], ask: 0,
        expl: `${ON(esc(oname(a)))} er en primær alkohol. Den oksideres først til et aldehyd${acid ? ', og med overskudd av oksidasjonsmiddel videre til en karboksylsyre' : '. Når aldehydet destilleres av med en gang, oksideres det ikke videre'}.`,
        hint: 'Primære alkoholer oksideres til aldehyder og videre til karboksylsyrer. Sekundære alkoholer gir ketoner. Tertiære alkoholer oksideres ikke.' };
    }
    if (kind === 'sec') {
      const a = rAlcohol(m => alcType(m) === 'sekundær'); if (!a) return null; const p = pOxSec(a); if (!p) return null;
      return { type: 'Oksidasjon', grp, L: [{ m: a }], lab: OXI, R: [{ m: p }], ask: 0,
        expl: `${ON(esc(oname(a)))} er en sekundær alkohol og oksideres til et keton.`,
        hint: 'Primære alkoholer oksideres til aldehyder og videre til karboksylsyrer. Sekundære alkoholer gir ketoner. Tertiære alkoholer oksideres ikke.' };
    }
    if (kind === 'tert') {
      const a = rAlcohol(m => alcType(m) === 'tertiær'); if (!a) return null;
      return { type: 'Oksidasjon', grp, L: [{ m: a }], lab: OXI, R: [{ none: true }], ask: 0, none: true,
        expl: `${ON(esc(oname(a)))} er en tertiær alkohol. Karbonatomet med OH-gruppen har ingen H-atomer, så alkoholen oksideres ikke.`,
        hint: 'Primære alkoholer oksideres til aldehyder og videre til karboksylsyrer. Sekundære alkoholer gir ketoner. Tertiære alkoholer oksideres ikke.' };
    }
    if (kind === 'ald') {
      const a = oTry(() => { const n = randInt(1, 6); return OM({ cls: 'al', n, subs: randMe(n).filter(s => s.p > 1) }); });
      if (!a) return null; const p = pAldToAcid(a); if (!p) return null;
      return { type: 'Oksidasjon', grp, L: [{ m: a }], lab: OXI, R: [{ m: p }], ask: 0,
        expl: `Aldehyder oksideres lett til karboksylsyrer.`, hint: 'Et aldehyd har et H-atom på karbonatomet i C=O-gruppen og kan oksideres videre.' };
    }
    const keto = Math.random() < 0.5;
    const c = oTry(() => { const n = randInt(keto ? 3 : 1, 6); return keto ? OM({ cls: 'on', n, fg: randInt(2, n - 1), subs: randMe(n) }) : OM({ cls: 'al', n, subs: randMe(n).filter(s => s.p > 1) }); });
    if (!c) return null; const p = pRed(c); if (!p) return null;
    return { type: 'Reduksjon', grp, L: [{ m: c }], lab: 'NaBH<sub>4</sub>', R: [{ m: p }], ask: 0,
      expl: keto ? 'Ketoner reduseres til sekundære alkoholer.' : 'Aldehyder reduseres til primære alkoholer.',
      hint: 'Reduksjon er det motsatte av oksidasjon: C=O-gruppen blir til C–OH.' };
  }
  // Kondensasjon og hydrolyse
  const n = randInt(1, 5), r = randInt(1, 4), acid = OM({ cls: 'syre', n }), alc = primAlc(r), est = OM({ cls: 'ester', n, r });
  if (Math.random() < 0.5) {
    return { type: 'Kondensasjon', grp, L: [{ m: acid }, { m: alc }], lab: 'H<sub>2</sub>SO<sub>4</sub> (katalysator)', R: [{ m: est }, T('H2O')], ask: 0,
      expl: `Karboksylsyren og alkoholen slås sammen til en ester, og det spaltes av vann. OH fra syren og H fra alkoholen danner vannet.`,
      hint: 'Ved kondensasjon slås to molekyler sammen, og et lite molekyl (ofte vann) spaltes av.' };
  }
  const askAlc = Math.random() < 0.5;
  return { type: 'Hydrolyse', grp, L: [{ m: est }, T('H2O')], lab: 'H<sup>+</sup>', R: [{ m: acid }, { m: alc }], ask: askAlc ? 1 : 0, askWhat: askAlc ? 'alkohol' : 'karboksylsyre',
    expl: `Esteren spaltes av vann til en karboksylsyre og en alkohol. Syredelen er den som inneholder C=O.`,
    hint: 'Ved hydrolyse spaltes et molekyl ved hjelp av vann.' };
}

/* ---- Visning ---- */
/* Ett-karbon-molekyler (metanal, metanol …) tegnes alltid som strekformel */
const molSVG = (m, full) => ((full || (m.n === 1 && m.cls !== 'ester')) && drawFull(m)) || drawSkeletal(m) || drawFull(m);
function oPic(m, full, cap) {
  const svg = molSVG(m, full);
  return `<figure>${svg || `<b>${esc(oname(m))}</b>`}${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
}
function rxHTML(rx, full, { hideIdx = -1, names = true } = {}) {
  const item = (it, i, side) => {
    if (side === 'R' && i === hideIdx) return '<span class="rxq">?</span>';
    if (it.none) return '<span class="rxt">Ingen reaksjon</span>';
    if (it.t) return `<span class="rxt">${fmtF(it.t)}</span>`;
    return oPic(it.m, full, names ? esc(oname(it.m)) : '');
  };
  const side = (arr, s) => arr.map((it, i) => item(it, i, s)).join('<span class="rxop">+</span>');
  return `<div class="rxn">${side(rx.L, 'L')}<span class="rxarrow"><small>${rx.lab || '&nbsp;'}</small>⟶</span>${side(rx.R, 'R')}</div>`;
}
const allMols = rx => [...rx.L, ...rx.R].filter(x => x.m).map(x => x.m);
const useFullFor = ms => Math.random() < 0.5 && ms.every(m => drawFull(m));

/* Navnesjekk (samme regler som i navnsettingen) */
function orgNameCheck(m) {
  const { name, alts } = orgName(m), acc = alts.map(orgNorm), accL = alts.map(orgLoose);
  return inp => {
    const n = orgNorm(inp);
    if (!n) return { ok: false, noCount: true, msg: 'Skriv inn et navn.' };
    if (acc.includes(n)) return { ok: true };
    const l = orgLoose(inp);
    if (accL.includes(l)) return { ok: true, note: `Husk bindestreker og komma: ${esc(name)}` };
    const nd = x => x.replace(/\d/g, '');
    if (accL.some(a => nd(a) === nd(l))) return { ok: false, msg: 'Navnet er nesten riktig – sjekk nummereringen. Gi lavest mulig nummer.' };
    return { ok: false, msg: 'Feil – prøv igjen.' };
  };
}
/* Flervalg med tegnede molekyler */
function molChoice(prompt, correct, wrongs, full, solution, hint) {
  const seen = new Set([oname(correct)]), ws = [];
  for (const w of wrongs) { if (!w || ws.length >= 3) continue; const nm = oname(w); if (seen.has(nm) || !orgValid(w)) continue; seen.add(nm); ws.push(w); }
  if (ws.length < 3) return null;
  const draw = m => `<div class="molopt">${molSVG(m, full) || esc(oname(m))}</div>`;
  const opts = shuffle([{ value: 'ok', html: draw(correct) }, ...ws.map((w, i) => ({ value: 'f' + i, html: draw(w) }))]);
  return { kind: 'choice', maxWrong: 2, wide: true, prompt, options: opts, answerHTML: esc(oname(correct)), hint, solution,
    check: v => v === 'ok' ? { ok: true } : { ok: false, msg: 'Feil – prøv igjen.' } };
}

const ORX_GROUPS = ['Addisjon', 'Eliminasjon', 'Substitusjon', 'Oksidasjon og reduksjon', 'Kondensasjon og hydrolyse'];
function genOrgreak(level) {
  if (level === 1) {
    LASTCAT = 'Gjenkjenne reaksjonstype';
    const rx = rxBuild(pick(ORX_GROUPS), 'L1'), full = useFullFor(allMols(rx));
    const t = choiceTask(`Hvilken reaksjonstype er dette?` + rxHTML(rx, full), RTYPES, rx.type,
      `<p><b>${rx.type}.</b> ${rx.expl}</p>`, 2);
    t.hint = 'Se på hva som skjer: legges noe til en dobbeltbinding, spaltes noe av, byttes noe ut, slås to molekyler sammen, spaltes et molekyl med vann – eller endres antall O/H-atomer på et karbonatom?';
    return t;
  }
  if (level === 2) {
    const grp = pick(ORX_GROUPS);
    const rx = rxBuild(grp, 'L2');
    LASTCAT = grp;
    const full = useFullFor(allMols(rx));
    const askM = rx.none ? null : rx.R[rx.ask].m;
    const sol = `<p>${rx.expl}</p>` + rxHTML(rx, full);
    const what = rx.askWhat ? `Hvilken ${rx.askWhat} dannes?` : 'Hva dannes?';
    if (rx.none) {
      const src = rx.L[0].m, ws = [];
      for (let i = 2; i < src.n; i++) { const x = oclone(src); x.cls = 'on'; x.fg = i; x.subs = x.subs.filter(s => s.p !== i); if (orgValid(x) && !ws.some(y => oname(y) === oname(x))) ws.push(x); }
      const al = oclone(src); al.cls = 'al'; al.fg = null; al.subs = al.subs.filter(s => s.p !== 1); if (orgValid(al)) ws.push(al);
      orgMutants(src, 3).forEach(x => { const y = oclone(x); y.cls = 'on'; if (y.fg >= 2 && y.fg < y.n) { y.subs = y.subs.filter(s => s.p !== y.fg); if (orgValid(y) && !ws.some(z => oname(z) === oname(y))) ws.push(y); } });
      if (ws.length < 3) return genOrgreak(2);
      const draw = m => `<div class="molopt">${molSVG(m, full) || esc(oname(m))}</div>`;
      const opts = shuffle([{ value: 'ok', html: '<div class="molopt">Ingen reaksjon</div>' }, ...shuffle(ws).slice(0, 3).map((w, i) => ({ value: 'f' + i, html: draw(w) }))]);
      return { kind: 'choice', maxWrong: 2, wide: true, prompt: `${what}` + rxHTML(rx, full, { hideIdx: 0 }), options: opts, answerHTML: 'Ingen reaksjon', hint: rx.hint, solution: sol,
        check: v => v === 'ok' ? { ok: true } : { ok: false, msg: 'Feil – prøv igjen.' } };
    }
    if (Math.random() < 0.55) {
      const src = rx.L.find(x => x.m).m;
      const wr = [];
      if (rx.type === 'Oksidasjon' || rx.type === 'Reduksjon') {
        if (src.cls === 'ol') { const a = pOxPrim(src, false), b = pOxPrim(src, true), c = pOxSec(src); wr.push(a, b, c); }
        if (src.cls === 'al') wr.push(pRed(src), pAldToAcid(src));
        if (src.cls === 'on') { const x = oclone(src); x.cls = 'al'; wr.push(x); }
      }
      if (rx.type === 'Addisjon' && src.cls === 'alken') wr.push(pAdd(src, 'H2'), pAdd(src, 'OH', src.mb.p), pAdd(src, 'Br', src.mb.p));
      if (rx.type === 'Hydrolyse' || rx.type === 'Kondensasjon') { const o = rx.R.find((x, i) => x.m && i !== rx.ask); if (o) wr.push(o.m); }
      wr.push(...orgMutants(askM, 4));
      const t = molChoice(`${what}` + rxHTML(rx, full, { hideIdx: rx.ask }), askM, wr, full, sol, rx.hint);
      if (t) return t;
    }
    const check = orgNameCheck(askM);
    return { kind: 'name', prompt: `${what} Skriv navnet.` + rxHTML(rx, full, { hideIdx: rx.ask }), answerHTML: esc(oname(askM)),
      hint: rx.hint, solution: sol, check };
  }

  // Nivå 3
  const r = Math.random();
  if (r < 0.3) {
    LASTCAT = 'Markovnikov og Zaitsev';
    const X = pick(['OH', 'Cl', 'Br', 'Br']);
    const a = rAlkene(m => { const mk = markov(m); if (!mk) return false; const x = pAdd(m, X, mk.main), y = pAdd(m, X, mk.minor); return x && y && oname(x) !== oname(y); });
    if (!a) return genOrgreak(3);
    const mk = markov(a), main = pAdd(a, X, mk.main), minor = pAdd(a, X, mk.minor);
    const rx = { L: [{ m: a }, T(X === 'OH' ? 'H2O' : 'H' + X)], lab: X === 'OH' ? 'H<sup>+</sup> (katalysator)' : '', R: [{ m: main }] };
    const full = useFullFor([a, main, minor]);
    const sol = `<p><b>Markovnikovs regel:</b> H-atomet går til det karbonatomet i dobbeltbindingen som allerede har flest H-atomer, og ${X === 'OH' ? 'OH-gruppen' : X + '-atomet'} går til karbonatomet med færrest H.</p>` +
      `<p>Hovedprodukt: <b>${esc(oname(main))}</b>. Biprodukt: ${esc(oname(minor))}.</p>` + rxHTML(rx, full);
    const hint = 'Markovnikovs regel: «de rike blir rikere» – H går til karbonatomet i dobbeltbindingen som har flest H-atomer fra før.';
    if (Math.random() < 0.6) {
      const t = molChoice(`Hva er hovedproduktet?` + rxHTML(rx, full, { hideIdx: 0 }), main, [minor, pAdd(a, 'H2'), ...orgMutants(main, 4)], full, sol, hint);
      if (t) return t;
    }
    return { kind: 'name', prompt: `Hva er hovedproduktet? Skriv navnet.` + rxHTML(rx, full, { hideIdx: 0 }), answerHTML: esc(oname(main)), hint, solution: sol,
      check: (() => { const c = orgNameCheck(main), cm = orgNameCheck(minor); return inp => { const x = c(inp); if (x.ok || x.noCount) return x; return cm(inp).ok ? { ok: false, msg: 'Det er biproduktet. Bruk Markovnikovs regel for å finne hovedproduktet.' } : x; }; })() };
  }
  if (r < 0.55) {
    LASTCAT = 'Markovnikov og Zaitsev';
    const fromAlc = Math.random() < 0.55;
    let s, ps, main;
    for (let t = 0; t < 300; t++) {
      s = fromAlc ? rAlcohol(m => m.n >= 3) : rHalo(m => m.n >= 3); if (!s) continue;
      ps = pElim(s, fromAlc ? s.fg : haloOf(s).p);
      if (ps.length >= 2 && (main = zaitsev(ps))) break;
      main = null;
    }
    if (!main) return genOrgreak(3);
    const X = fromAlc ? null : haloOf(s).t, minors = ps.filter(x => x !== main);
    const rx = { L: [{ m: s }], lab: fromAlc ? 'H<sub>2</sub>SO<sub>4</sub>, oppvarming' : 'KOH i etanol, oppvarming', R: [{ m: main }, T(fromAlc ? 'H2O' : 'H' + X)] };
    const full = useFullFor([s, ...ps]);
    const sol = `<p><b>Zaitsevs regel:</b> Hovedproduktet er det alkenet der dobbeltbindingen har flest karbonatomer bundet til seg (det mest substituerte alkenet).</p>` +
      `<p>Hovedprodukt: <b>${esc(oname(main))}</b>. Biprodukt: ${minors.map(x => esc(oname(x))).join(', ')}.</p>` + rxHTML(rx, full);
    const hint = 'Zaitsevs regel: H-atomet fjernes helst fra det nabokarbonet som har færrest H-atomer, slik at dobbeltbindingen blir mest mulig substituert.';
    if (Math.random() < 0.6) {
      const t = molChoice(`Hva er hovedproduktet?` + rxHTML(rx, full, { hideIdx: 0 }), main, [...minors, ...orgMutants(main, 4)], full, sol, hint);
      if (t) return t;
    }
    return { kind: 'name', prompt: `Hva er hovedproduktet? Skriv navnet.` + rxHTML(rx, full, { hideIdx: 0 }), answerHTML: esc(oname(main)), hint, solution: sol,
      check: (() => { const c = orgNameCheck(main), cms = minors.map(orgNameCheck); return inp => { const x = c(inp); if (x.ok || x.noCount) return x; return cms.some(f => f(inp).ok) ? { ok: false, msg: 'Det er biproduktet. Bruk Zaitsevs regel for å finne hovedproduktet.' } : x; }; })() };
  }
  LASTCAT = 'Synteser i flere trinn';
  const kind = pick(['route', 'route', 'ester', 'source']);
  if (kind === 'ester') {
    const n = randInt(1, 5), r2 = randInt(1, 4), est = OM({ cls: 'ester', n, r: r2 });
    const pair = (a, b) => `${esc(oname(OM({ cls: 'syre', n: a })))} og ${esc(oname(primAlc(b)))}`;
    const ok = pair(n, r2), opts = new Set([ok]);
    const cand = [[r2, n], [n + 1, r2], [n, r2 + 1], [Math.max(1, n - 1), r2], [n, Math.max(1, r2 - 1)]].filter(([a, b]) => a >= 1 && a <= 6 && b >= 1 && b <= 5);
    shuffle(cand).forEach(([a, b]) => { if (opts.size < 4) opts.add(pair(a, b)); });
    const full = useFullFor([est]);
    const t = choiceTask(`Hvilken karboksylsyre og hvilken alkohol må reagere for å lage esteren ${esc(oname(est))}?` + `<div class="molpics">${oPic(est, full, esc(oname(est)))}</div>`,
      shuffle([...opts]), ok, `<p>Syredelen er den som inneholder C=O (${STEM[n]}an-), og alkyldelen (${ALKYL[r2]}) kommer fra alkoholen.</p>` +
      rxHTML({ L: [{ m: OM({ cls: 'syre', n }) }, { m: primAlc(r2) }], lab: 'H<sub>2</sub>SO<sub>4</sub>', R: [{ m: est }, T('H2O')] }, full), 2);
    t.hint = 'Navnet på esteren: alkylgruppen kommer fra alkoholen, og -at-delen kommer fra karboksylsyren.';
    return t;
  }
  if (kind === 'source') {
    const want = pick(['on', 'al', 'syre']);
    let alc = want === 'on' ? rAlcohol(m => alcType(m) === 'sekundær') : rAlcohol(m => alcType(m) === 'primær' && (m.fg === 1 || m.fg === m.n) && m.n >= 2);
    if (!alc) return genOrgreak(3);
    const prod = want === 'on' ? pOxSec(alc) : pOxPrim(alc, want === 'syre');
    if (!prod) return genOrgreak(3);
    const full = useFullFor([alc, prod]);
    const wr = [];
    for (let i = 1; i <= alc.n; i++) { const x = oclone(alc); x.fg = i; wr.push(x); }
    wr.push(...orgMutants(alc, 5));
    const t = molChoice(`Hvilken alkohol må oksideres for å lage ${esc(oname(prod))}?` + `<div class="molpics">${oPic(prod, full, esc(oname(prod)))}</div>`, alc, wr, full,
      `<p>${want === 'on' ? 'Et keton dannes ved oksidasjon av en sekundær alkohol med OH-gruppen på samme karbonatom som C=O.' : 'Aldehyder og karboksylsyrer dannes ved oksidasjon av en primær alkohol med samme karbonkjede.'}</p>` +
      rxHTML({ L: [{ m: alc }], lab: OXI, R: [{ m: prod }] }, full),
      'Oksidasjon endrer ikke karbonskjelettet. C=O-gruppen havner på det karbonatomet som hadde OH-gruppen.');
    return t || genOrgreak(3);
  }
  // Rute i to trinn
  const routes = [
    () => { const a = rAlkene(m => { const mk = markov(m); if (!mk) return false; const al = pAdd(m, 'OH', mk.main); return al && alcType(al) === 'sekundær'; }); if (!a) return null;
      const al = pAdd(a, 'OH', markov(a).main), k = pOxSec(al); return k && { s: a, mid: al, e: k, steps: ['Addisjon', 'Oksidasjon'], how: `addisjon av vann (Markovnikov) gir ${esc(oname(al))}, som oksideres til ketonet` }; },
    () => { const h = rHalo(m => { const X = haloOf(m); return m.n >= 2 && (X.p === 1 || X.p === m.n) && !m.subs.some(s => s.p === X.p && s !== X); }); if (!h) return null;
      const al = pSubOH(h); if (!al || alcType(al) !== 'primær') return null; const acid = Math.random() < 0.5, e = pOxPrim(al, acid);
      return e && { s: h, mid: al, e, steps: ['Substitusjon', 'Oksidasjon'], how: `substitusjon med OH<sup>−</sup> gir ${esc(oname(al))}, som oksideres` }; },
    () => { const al = rAlcohol(m => m.n >= 2 && !m.subs.some(s => s.p === m.fg)); if (!al) return null; const ps = pElim(al, al.fg); if (!ps.length) return null;
      const e = pAdd(ps[0], 'H2'); return e && { s: al, mid: ps[0], e, steps: ['Eliminasjon', 'Addisjon'], how: `eliminasjon av vann gir et alken, og addisjon av H<sub>2</sub> gir alkanet` }; },
    () => { const n = randInt(1, 4), al = OM({ cls: 'al', n }), mid = pRed(al), a2 = randInt(1, 4), e = OM({ cls: 'ester', n: a2, r: n });
      return mid && { s: al, mid, e, steps: ['Reduksjon', 'Kondensasjon'], how: `reduksjon gir ${esc(oname(mid))}, som reagerer med ${esc(oname(OM({ cls: 'syre', n: a2 })))} i en kondensasjonsreaksjon` }; },
    () => { const n = randInt(1, 4), r2 = randInt(1, 4), est = OM({ cls: 'ester', n, r: r2 }), al = primAlc(r2), e = pOxPrim(al, true);
      return e && r2 !== n && { s: est, mid: al, e, steps: ['Hydrolyse', 'Oksidasjon'], how: `hydrolyse gir ${esc(oname(al))} (og ${esc(oname(OM({ cls: 'syre', n })))}), og alkoholen oksideres til syren` }; }
  ];
  let R = null; for (let t = 0; t < 50 && !R; t++) R = pick(routes)();
  if (!R) return genOrgreak(3);
  const ok = `${R.steps[0]}, deretter ${R.steps[1].toLowerCase()}`;
  const opts = new Set([ok, `${R.steps[1]}, deretter ${R.steps[0].toLowerCase()}`]);
  while (opts.size < 4) { const a = pick(RTYPES), b = pick(RTYPES); if (a !== b) opts.add(`${a}, deretter ${b.toLowerCase()}`); }
  const full = useFullFor([R.s, R.mid, R.e]);
  const t = choiceTask(`Du skal lage ${esc(oname(R.e))} fra ${esc(oname(R.s))} i to trinn. Hvilke reaksjonstyper bruker du?` +
    `<div class="rxn">${oPic(R.s, full, esc(oname(R.s)))}<span class="rxarrow"><small>trinn 1</small>⟶</span><span class="rxq">?</span><span class="rxarrow"><small>trinn 2</small>⟶</span>${oPic(R.e, full, esc(oname(R.e)))}</div>`,
    shuffle([...opts]), ok, `<p>${ON(R.how)}.</p><div class="rxn">${oPic(R.s, full, esc(oname(R.s)))}<span class="rxarrow"><small>${R.steps[0].toLowerCase()}</small>⟶</span>${oPic(R.mid, full, esc(oname(R.mid)))}<span class="rxarrow"><small>${R.steps[1].toLowerCase()}</small>⟶</span>${oPic(R.e, full, esc(oname(R.e)))}</div>`, 2);
  t.hint = 'Finn ut hvilket stoff som kan ligge mellom start og slutt. Hvilken funksjonell gruppe må inn, og hvordan kan den gjøres om?';
  return t;
}

/* =========================================================
   OMRÅDE: Synteser og utbytte (Kjemi 2)
   Alle reaksjoner har koeffisient 1 for stoffene det regnes på.
   ========================================================= */
const SP = (n, f, rho) => ({ n, f, rho });
const SYN_FIXED = [
  { L: [SP('etansyre (eddiksyre)', 'C2H4O2', 1.05), SP('etanol', 'C2H6O', 0.789)], P: SP('etyletanat', 'C4H8O2'), by: SP('vann', 'H2O'), how: 'kondensasjon' },
  { L: [SP('etansyre (eddiksyre)', 'C2H4O2', 1.05), SP('3-metylbutan-1-ol', 'C5H12O', 0.810)], P: SP('3-metylbutyletanat', 'C7H14O2'), by: SP('vann', 'H2O'), how: 'kondensasjon' },
  { L: [SP('salisylsyre', 'C7H6O3'), SP('eddiksyreanhydrid', 'C4H6O3', 1.08)], P: SP('acetylsalisylsyre', 'C9H8O4'), by: SP('etansyre', 'C2H4O2'), how: 'kondensasjon' },
  { L: [SP('sykloheksanol', 'C6H12O', 0.962)], P: SP('sykloheksen', 'C6H10'), by: SP('vann', 'H2O'), how: 'eliminasjon' },
  { L: [SP('2-metylpropan-2-ol', 'C4H10O', 0.775), SP('hydrogenklorid', 'HCl')], P: SP('2-klor-2-metylpropan', 'C4H9Cl'), by: SP('vann', 'H2O'), how: 'substitusjon' },
  { L: [SP('1-brombutan', 'C4H9Br'), SP('natriumhydroksid', 'NaOH')], P: SP('butan-1-ol', 'C4H10O'), by: SP('natriumbromid', 'NaBr'), how: 'substitusjon' },
  { L: [SP('eten', 'C2H4'), SP('vann', 'H2O')], P: SP('etanol', 'C2H6O'), by: null, how: 'addisjon' },
  { L: [SP('propen', 'C3H6'), SP('hydrogenbromid', 'HBr')], P: SP('2-brompropan', 'C3H7Br'), by: null, how: 'addisjon' },
  { L: [SP('sykloheksen', 'C6H10'), SP('brom', 'Br2')], P: SP('1,2-dibromsykloheksan', 'C6H10Br2'), by: null, how: 'addisjon' }
];
const ALC_RHO = { 1: 0.792, 2: 0.789, 3: 0.803, 4: 0.810 }, ACID_RHO = { 1: 1.22, 2: 1.05, 3: 0.99, 4: 0.96 };
function synEster() {
  const n = randInt(1, 4), r = randInt(1, 4);
  const acid = oname(OM({ cls: 'syre', n })), alc = oname(primAlc(r)), est = oname(OM({ cls: 'ester', n, r }));
  const triv = { metansyre: 'metansyre (maursyre)', etansyre: 'etansyre (eddiksyre)' }[acid] || acid;
  return { L: [SP(triv, `C${n > 1 ? n : ''}H${2 * n}O2`, ACID_RHO[n]), SP(alc, `C${r > 1 ? r : ''}H${2 * r + 2}O`, ALC_RHO[r])],
    P: SP(est, `C${n + r}H${2 * (n + r)}O2`), by: SP('vann', 'H2O'), how: 'kondensasjon' };
}
const synPick = (needTwo) => { for (;;) { const R = Math.random() < 0.4 ? synEster() : pick(SYN_FIXED); if (!needTwo || R.L.length === 2) return R; } };
const spF = (s, extra = '') => s.n.endsWith(')') ? `${esc(s.n.slice(0, -1))}, ${fmtF(s.f)}${extra})` : `${esc(s.n)} (${fmtF(s.f)}${extra})`;

const synEq = R => `<div class="eq">${R.L.map(s => fmtF(s.f)).join(' + ')} → ${fmtF(R.P.f)}${R.by ? ' + ' + fmtF(R.by.f) : ''}</div><br>`;

function genSyntese(level) {
  if (level === 1) {
    const R = synPick(false), A = R.L[0], MA = molarMass(A.f), MP = molarMass(R.P.f), k = kPick();
    const mA = genGiven(2, 60, k), n = mA / MA, mT = n * MP;
    const others = R.L.length > 1 ? ' De andre reaktantene er i overskudd.' : '';
    const base = `<p>n(${fmtF(A.f)}) = ${fmtNum(mA, k)} g / ${fmt2(MA)} g/mol = ${fmtNum(n, 4)} mol</p><p>Mengdeforhold 1 : 1, så n(${fmtF(R.P.f)}) = ${fmtNum(n, 4)} mol</p>` +
      `<p>m<sub>teoretisk</sub> = ${fmtNum(n, 4)} mol · ${fmt2(MP)} g/mol = ${fmtNum(mT, k)} g</p>`;
    if (Math.random() < 0.45) {
      LASTCAT = 'Teoretisk utbytte';
      return numTask({
        prompt: synEq(R) + `${fmtNum(mA, k)} g ${spF(A)} reagerer.${others} Beregn det teoretiske utbyttet av ${spF(R.P)} i gram.`,
        expected: mT, sig: k, unit: U.g,
        hint: `Teoretisk utbytte er det du får hvis all ${esc(A.n)} reagerer: n = m / M for ${fmtF(A.f)}, bruk mengdeforholdet, og regn om til gram ${fmtF(R.P.f)}.`,
        solution: `<p>${mLine(A.f)}</p><p>${mLine(R.P.f)}</p>` + base.replace(`${fmtNum(mT, k)} g</p>`, `<b>${fmtNum(mT, k)} g</b></p>`)
      });
    }
    LASTCAT = 'Prosent utbytte';
    const pct = rnd(45, 95), mF = roundSig(mT * pct / 100, k), p = 100 * mF / mT;
    return numTask({
      prompt: synEq(R) + `${fmtNum(mA, k)} g ${spF(A)} reagerer.${others} Du får ${fmtNum(mF, k)} g ${spF(R.P)}. Hva er utbyttet i prosent?`,
      expected: p, sig: 3, unit: '%', sigCheck: false, tol: 0.01,
      hint: 'Finn først det teoretiske utbyttet. Utbytte i prosent = faktisk utbytte / teoretisk utbytte · 100 %.',
      solution: `<p>${mLine(A.f)}</p><p>${mLine(R.P.f)}</p>` + base +
        `<p>Utbytte = ${fmtNum(mF, k)} g / ${fmtNum(mT, 4)} g · 100 % = <b>${fmtNum(p, 3)} %</b></p>`
    });
  }

  if (level === 2) {
    if (Math.random() < 0.6) {
      LASTCAT = 'Begrensende reaktant';
      const R = synPick(true), [A, B] = R.L, MA = molarMass(A.f), MB = molarMass(B.f), MP = molarMass(R.P.f), k = 3;
      const nA = rnd(0.05, 0.4), nB = nA * rnd(0.55, 1.8);
      if (Math.abs(nA / nB - 1) < 0.08) return genSyntese(2);
      const useVol = x => x.rho && Math.random() < 0.5;
      const amt = (s, n) => {
        const M = molarMass(s.f);
        if (useVol(s)) { const V = roundSig(n * M / s.rho, k), m = V * s.rho; return { vol: true, txt: `${fmtNum(V, k)} mL ${spF(s, `, ρ = ${fmtNum(s.rho, 3)} g/mL`)}`, m, n: m / M, sol: `m = ${fmtNum(V, k)} mL · ${fmtNum(s.rho, 3)} g/mL = ${fmtNum(m, 4)} g, ` }; }
        const m = roundSig(n * M, k); return { txt: `${fmtNum(m, k)} g ${spF(s)}`, m, n: m / M, sol: '' };
      };
      const a = amt(A, nA), b = amt(B, nB), lim = a.n < b.n ? A : B, nP = Math.min(a.n, b.n), mT = nP * MP;
      const lines = `<p>${a.sol}n(${fmtF(A.f)}) = ${fmtNum(a.m, 4)} g / ${fmt2(MA)} g/mol = ${fmtNum(a.n, 4)} mol</p>` +
        `<p>${b.sol}n(${fmtF(B.f)}) = ${fmtNum(b.m, 4)} g / ${fmt2(MB)} g/mol = ${fmtNum(b.n, 4)} mol</p>` +
        `<p>Mengdeforholdet er 1 : 1, så ${esc(lim.n)} er begrensende. n(${fmtF(R.P.f)}) = ${fmtNum(nP, 4)} mol</p>`;
      const intro = synEq(R) + `Du blander ${a.txt} og ${b.txt}.`;
      if (Math.random() < 0.5) {
        return numTask({
          prompt: intro + ` Hvor mange gram ${spF(R.P)} kan maksimalt dannes?`,
          expected: mT, sig: k, unit: U.g,
          hint: 'Regn ut stoffmengden av begge reaktantene. Den det er minst av (i forhold til koeffisientene), er begrensende og bestemmer det teoretiske utbyttet.' +
            (a.vol || b.vol ? ' Regn om fra volum til masse med m = ρ · V.' : ''),
          solution: lines + `<p>m = ${fmtNum(nP, 4)} mol · ${fmt2(MP)} g/mol = <b>${fmtNum(mT, k)} g</b></p>`
        });
      }
      const pct = rnd(40, 92), mF = roundSig(mT * pct / 100, k), p = 100 * mF / mT;
      return numTask({
        prompt: intro + ` Du får ${fmtNum(mF, k)} g ${spF(R.P)}. Hva er utbyttet i prosent?`,
        expected: p, sig: 3, unit: '%', sigCheck: false, tol: 0.01,
        hint: 'Finn den begrensende reaktanten og regn ut det teoretiske utbyttet. Utbytte i prosent = faktisk / teoretisk · 100 %.',
        solution: lines + `<p>m<sub>teoretisk</sub> = ${fmtNum(nP, 4)} mol · ${fmt2(MP)} g/mol = ${fmtNum(mT, 4)} g</p>` +
          `<p>Utbytte = ${fmtNum(mF, k)} g / ${fmtNum(mT, 4)} g · 100 % = <b>${fmtNum(p, 3)} %</b></p>`
      });
    }
    LASTCAT = 'Nødvendig mengde utgangsstoff';
    const R = synPick(false), A = R.L[0], MA = molarMass(A.f), MP = molarMass(R.P.f), k = 3;
    const mP = genGiven(5, 80, k), pct = randInt(5, 18) * 5, mA = mP / MP / (pct / 100) * MA;
    return numTask({
      prompt: synEq(R) + `Du skal lage ${fmtNum(mP, k)} g ${spF(R.P)}. Erfaringsmessig er utbyttet ${pct} %. Hvor mange gram ${spF(A)} må du bruke?` +
        (R.L.length > 1 ? ' De andre reaktantene er i overskudd.' : ''),
      expected: mA, sig: k, unit: U.g,
      hint: 'Finn stoffmengden produkt du skal ha. Siden utbyttet bare er en del av det teoretiske, må du starte med n<sub>produkt</sub> / (utbytte i desimaltall) mol utgangsstoff.',
      solution: `<p>n(${fmtF(R.P.f)}) = ${fmtNum(mP, k)} g / ${fmt2(MP)} g/mol = ${fmtNum(mP / MP, 4)} mol</p>` +
        `<p>n(${fmtF(A.f)}) = ${fmtNum(mP / MP, 4)} mol / ${fmtNum(pct / 100, 2)} = ${fmtNum(mP / MP / (pct / 100), 4)} mol</p>` +
        `<p>m = ${fmtNum(mP / MP / (pct / 100), 4)} mol · ${fmt2(MA)} g/mol = <b>${fmtNum(mA, k)} g</b></p>`
    });
  }

  // Nivå 3
  if (Math.random() < 0.5) {
    LASTCAT = 'Utbytte i flere trinn';
    if (Math.random() < 0.4) {
      const steps = randInt(2, 4), ys = Array.from({ length: steps }, () => randInt(11, 19) * 5), tot = ys.reduce((a, y) => a * y / 100, 100);
      return numTask({
        prompt: `En syntese har ${steps} trinn. Utbyttet i trinnene er ${ys.map(y => y + ' %').join(', ').replace(/, ([^,]*)$/, ' og $1')}. Hva er det totale utbyttet?`,
        expected: tot, sig: 3, unit: '%', sigCheck: false, tol: 0.01,
        hint: 'Totalt utbytte er produktet av utbyttene i hvert trinn (som desimaltall).',
        solution: `<p>Totalt utbytte = ${ys.map(y => fmtNum(y / 100, 2)).join(' · ')} · 100 % = <b>${fmtNum(tot, 3)} %</b></p>`
      });
    }
    const routes = [
      [SP('propen', 'C3H6'), SP('propan-2-ol', 'C3H8O'), SP('propanon', 'C3H6O')],
      [SP('eten', 'C2H4'), SP('etanol', 'C2H6O'), SP('etansyre', 'C2H4O2')],
      [SP('1-brombutan', 'C4H9Br'), SP('butan-1-ol', 'C4H10O'), SP('butanal', 'C4H8O')],
      [SP('sykloheksanol', 'C6H12O'), SP('sykloheksen', 'C6H10'), SP('sykloheksan', 'C6H12')],
      [SP('etanol', 'C2H6O'), SP('etansyre', 'C2H4O2'), SP('etyletanat', 'C4H8O2')]
    ];
    const [S, I, P] = pick(routes), y1 = randInt(12, 19) * 5, y2 = randInt(10, 19) * 5, k = 3;
    const mS = genGiven(10, 80, k), MS = molarMass(S.f), MP = molarMass(P.f), nP = mS / MS * y1 / 100 * y2 / 100, mP = nP * MP;
    return numTask({
      prompt: `${spF(P)} lages fra ${spF(S)} i to trinn, via ${spF(I)}. Mengdeforholdet er 1 : 1 i begge trinnene. Utbyttet er ${y1} % i trinn 1 og ${y2} % i trinn 2. Hvor mange gram ${esc(P.n)} får du fra ${fmtNum(mS, k)} g ${esc(S.n)}?`,
      expected: mP, sig: k, unit: U.g,
      hint: 'Regn ut stoffmengden utgangsstoff, gang med utbyttet i hvert trinn (som desimaltall), og regn om til gram sluttprodukt.',
      solution: `<p>n(${fmtF(S.f)}) = ${fmtNum(mS, k)} g / ${fmt2(MS)} g/mol = ${fmtNum(mS / MS, 4)} mol</p>` +
        `<p>n(${fmtF(P.f)}) = ${fmtNum(mS / MS, 4)} mol · ${fmtNum(y1 / 100, 2)} · ${fmtNum(y2 / 100, 2)} = ${fmtNum(nP, 4)} mol</p>` +
        `<p>m = ${fmtNum(nP, 4)} mol · ${fmt2(MP)} g/mol = <b>${fmtNum(mP, k)} g</b></p>`
    });
  }
  LASTCAT = 'Atomøkonomi';
  const aeOf = R => 100 * molarMass(R.P.f) / R.L.reduce((s, x) => s + molarMass(x.f), 0);
  if (Math.random() < 0.65) {
    const R = synPick(false), ae = aeOf(R);
    return numTask({
      prompt: synEq(R) + `Beregn atomøkonomien for framstillingen av ${spF(R.P)}.`,
      expected: ae, sig: 3, unit: '%', sigCheck: false, tol: 0.01,
      hint: 'Atomøkonomi = M(ønsket produkt) / summen av M(reaktanter) · 100 % (husk koeffisientene).',
      solution: R.L.map(x => `<p>${mLine(x.f)}</p>`).join('') + `<p>${mLine(R.P.f)}</p>` +
        `<p>Atomøkonomi = ${fmt2(molarMass(R.P.f))} / (${R.L.map(x => fmt2(molarMass(x.f))).join(' + ')}) · 100 % = <b>${fmtNum(ae, 3)} %</b></p>` +
        (R.by ? '' : '<p>Alle atomene i reaktantene havner i produktet – addisjonsreaksjoner har 100 % atomøkonomi.</p>')
    });
  }
  const lab = R => `${R.L.map(s => esc(s.n)).join(' + ')} → ${esc(R.P.n)}`;
  const add = pick(SYN_FIXED.filter(x => !x.by)), others = [];
  for (const R of shuffle([...SYN_FIXED.filter(x => x.by), synEster(), synEster()])) if (others.length < 3 && !others.some(o => lab(o) === lab(R))) others.push(R);
  const all = shuffle([add, ...others]);
  const t = choiceTask('Hvilken av reaksjonene har høyest atomøkonomi for framstilling av produktet?', all.map(lab), lab(add),
    `<p>${esc(lab(add))} er en addisjonsreaksjon. Alle atomene i reaktantene havner i produktet, så atomøkonomien er 100 %.</p>` +
    `<p>I de andre reaksjonene dannes det også et biprodukt, så atomøkonomien blir lavere.</p>`, 2);
  t.stack = true;
  t.hint = 'Høy atomøkonomi betyr at mest mulig av atomene i reaktantene havner i det ønskede produktet. Hvilken reaksjonstype gir ingen biprodukter?';
  return t;
}

/* =========================================================
   OMRÅDE: Kromatografi (Kjemi 2)
   ========================================================= */
/* Tegnet TLC-plate. lanes: [{label, spots:[avstand i cm fra startlinjen]}], front: cm */
function tlcSVG(lanes, front, { ruler = true } = {}) {
  const S = 30, top = 0.8, plateH = front + top + 1.0, laneW = 54, left = ruler ? 46 : 14;
  const W = left + lanes.length * laneW + 16, H = plateH * S + 40;
  const y = cm => (plateH - 1.0 - cm) * S + 10;            // 0 cm = startlinjen
  let g = `<rect x="${left - 6}" y="10" width="${lanes.length * laneW + 12}" height="${plateH * S}" rx="3" fill="currentColor" fill-opacity=".04" stroke="currentColor" stroke-opacity=".45"/>`;
  g += `<line x1="${left - 6}" x2="${left + lanes.length * laneW + 6}" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" stroke-opacity=".7" stroke-dasharray="4 3"/>`;
  g += `<line x1="${left - 6}" x2="${left + lanes.length * laneW + 6}" y1="${y(front)}" y2="${y(front)}" stroke="#2a6fb0" stroke-width="1.5"/>`;
  g += `<text x="${left + lanes.length * laneW + 10}" y="${y(front) + 4}" font-size="11" fill="#2a6fb0">front</text>`;
  g += `<text x="${left + lanes.length * laneW + 10}" y="${y(0) + 4}" font-size="11" fill="currentColor" fill-opacity=".7">start</text>`;
  if (ruler) {
    for (let mm = 0; mm <= Math.ceil(front * 10) + 5; mm++) {
      const yy = y(mm / 10), len = mm % 10 === 0 ? 10 : mm % 5 === 0 ? 7 : 4;
      if (yy < 8) break;
      g += `<line x1="${left - 14}" x2="${left - 14 - len}" y1="${yy}" y2="${yy}" stroke="currentColor" stroke-width="0.8"/>`;
      if (mm % 10 === 0) g += `<text x="${left - 28}" y="${yy + 4}" font-size="10" text-anchor="end" fill="currentColor">${mm / 10}</text>`;
    }
    g += `<line x1="${left - 14}" x2="${left - 14}" y1="${y(0)}" y2="${y(Math.min(front + 0.6, plateH - 1.0 + 0.2))}" stroke="currentColor" stroke-width="0.8"/>`;
  }
  lanes.forEach((L, i) => {
    const cx = left + i * laneW + laneW / 2;
    g += `<circle cx="${cx}" cy="${y(0)}" r="2" fill="currentColor" fill-opacity=".7"/>`;
    L.spots.forEach(d => { g += `<ellipse cx="${cx}" cy="${y(d)}" rx="9" ry="6" fill="${L.color || '#7b5ea7'}" fill-opacity="0.75"/>`; });
    g += `<text x="${cx}" y="${y(0) + 34}" font-size="13" text-anchor="middle" font-weight="600" fill="currentColor">${L.label}</text>`;
  });
  return `<div class="tlc"><svg xmlns="${SVGNS}" viewBox="0 0 ${W + 40} ${H}" width="${W + 40}" height="${H}">${g}</svg>${ruler ? '<div class="tlccap">Skalaen viser cm fra startlinjen.</div>' : ''}</div>`;
}
const halfCm = (a, b) => randInt(a * 2, b * 2) / 2;

const KR_CONCEPTS = [
  ['Hva er den stasjonære fasen i tynnsjiktkromatografi?', 'Silikagel (eller aluminiumoksid) som er festet på plata', ['Løsemiddelet som vandrer oppover plata', 'Stoffblandingen som skal skilles', 'Dampen i karet'],
    'Den stasjonære fasen står stille: et tynt sjikt av silikagel eller aluminiumoksid på plata.'],
  ['Hva er den mobile fasen i tynnsjiktkromatografi?', 'Løsemiddelet (elueringsmiddelet) som vandrer oppover plata', ['Silikagelen på plata', 'Stoffene som skal skilles', 'Blyantstreken på startlinjen'],
    'Den mobile fasen beveger seg: løsemiddelet trekkes oppover plata og tar med seg stoffene.'],
  ['Hvorfor tegnes startlinjen med blyant og ikke med penn?', 'Blekk kan løses i løsemiddelet og vandre oppover plata', ['Blyant gir en tydeligere strek', 'Penn skader silikagelen', 'Blyant kan viskes ut etterpå'],
    'Grafitt løses ikke i løsemiddelet. Blekk inneholder fargestoffer som ville blitt skilt og gitt egne flekker.'],
  ['Hvorfor må startlinjen ligge over løsemiddelnivået i karet?', 'Ellers løses stoffene ut i løsemiddelet i karet i stedet for å vandre oppover plata', ['Ellers vandrer løsemiddelet for fort', 'Ellers blir Rf-verdiene større enn 1', 'Ellers kan ikke fronten måles'],
    'Hvis flekkene ligger under løsemiddelnivået, løses de ut i karet og blir borte fra plata.'],
  ['Hvorfor merker du løsemiddelfronten med en gang plata tas ut av karet?', 'Løsemiddelet fordamper, og da blir fronten usynlig', ['Fronten fortsetter å vandre i mange minutter', 'Flekkene flytter seg etter fronten', 'Fronten skifter farge'],
    'Løsemiddelet fordamper raskt. Merker du ikke fronten med en gang, kan du ikke regne ut Rf-verdiene.'],
  ['Hvorfor har karet lokk under kromatografien?', 'Luften i karet mettes med løsemiddeldamp, så løsemiddelet ikke fordamper fra plata', ['For å holde lys ute', 'For at plata ikke skal falle', 'For å hindre at silikagelen løses opp'],
    'Mettet damp i karet gjør at løsemiddelet vandrer jevnt og ikke fordamper fra plata underveis.'],
  ['Hvilke verdier kan en Rf-verdi ha?', 'Mellom 0 og 1', ['Mellom 0 og 100', 'Mellom −1 og 1', 'Alle positive verdier'],
    'Stoffet kan ikke vandre lenger enn løsemiddelfronten, så Rf = avstand stoff / avstand front er mellom 0 og 1.'],
  ['Hvordan kan du gjøre fargeløse flekker synlige?', 'Med UV-lys eller ved å fremkalle plata (f.eks. med jod eller ninhydrin)', ['Ved å varme plata til den blir svart', 'Ved å vaske plata med vann', 'Fargeløse stoffer kan ikke påvises'],
    'Mange plater har et fluorescerende stoff som gjør flekkene synlige i UV-lys. Plata kan også fremkalles med et reagens.'],
  ['Hvorfor skilles stoffene i kromatografi?', 'Stoffene fordeler seg ulikt mellom den stasjonære og den mobile fasen', ['Stoffene har ulik farge', 'Tunge stoffer synker ned', 'Stoffene reagerer med løsemiddelet'],
    'Et stoff som binder seg sterkt til den stasjonære fasen, vandrer kort. Et stoff som helst følger den mobile fasen, vandrer langt.']
];

/* Polaritet: rang (høyere = mer polar), kokepunkt i °C */
const KR_POL = [
  { m: () => OM({ n: 6 }), r: 0 }, { m: () => OM({ n: 7 }), r: 0 },
  { m: () => OM({ cls: 'eter', n: 2, r: 2 }), r: 1 },
  { m: () => OM({ cls: 'ester', n: 2, r: 2 }), r: 2 }, { m: () => OM({ cls: 'ester', n: 2, r: 3 }), r: 2 },
  { m: () => OM({ cls: 'on', n: 4, fg: 2 }), r: 3 }, { m: () => OM({ cls: 'al', n: 4 }), r: 3 },
  { m: () => OM({ cls: 'ol', n: 4, fg: 1 }), r: 4 }, { m: () => OM({ cls: 'ol', n: 3, fg: 1 }), r: 4 },
  { m: () => OM({ cls: 'syre', n: 3 }), r: 5 }, { m: () => OM({ cls: 'syre', n: 4 }), r: 5 }
];
const KR_POLWHY = ['alkan – upolart, bare London-krefter', 'eter – svakt polar', 'ester – polar C=O, men ingen O–H', 'keton/aldehyd – polar C=O', 'alkohol – hydrogenbindinger (O–H)', 'karboksylsyre – sterke hydrogenbindinger (COOH)'];
const KR_BP = [
  ['dietyleter', 35, 0], ['pentan', 36, 0], ['propanon', 56, 1], ['metanol', 65, 1], ['heksan', 69, 0], ['etyletanat', 77, 1], ['etanol', 78, 1], ['butanon', 80, 1],
  ['propan-1-ol', 97, 1], ['heptan', 98, 0], ['butan-1-ol', 118, 1], ['etansyre', 118, 1], ['oktan', 126, 0], ['pentan-1-ol', 138, 1], ['nonan', 151, 0], ['dekan', 174, 0]
];
const KR_PAIRS = [['metanol', 'heksan'], ['etanol', 'etyletanat'], ['propan-1-ol', 'heptan'], ['butan-1-ol', 'oktan']];
const ordList = a => a.map(x => esc(x)).join(' → ');

function genKromatografi(level) {
  if (level === 1) {
    if (Math.random() < 0.45) {
      LASTCAT = 'Begreper';
      const [q, ok, wr, why] = pick(KR_CONCEPTS);
      const t = choiceTask(q, shuffle([ok, ...wr]), ok, `<p>${why}</p>`, 1);
      t.stack = true; return t;
    }
    LASTCAT = 'Rf-verdi';
    if (Math.random() < 0.5) {
      const front = roundSig(rnd(6, 11), 2), d = roundSig(front * rnd(0.12, 0.9), 2), Rf = d / front;
      return numTask({
        prompt: `Et stoff har vandret ${fmtNum(d, 2)} cm fra startlinjen, og løsemiddelfronten har vandret ${fmtNum(front, 2)} cm. Beregn R<sub>f</sub>-verdien.`,
        expected: Rf, sig: 2, unit: '', sigCheck: false, tol: 0.01, absTol: 0.006, answer: dfix(Rf, 2),
        hint: 'R<sub>f</sub> = avstand stoffet har vandret / avstand løsemiddelfronten har vandret (begge målt fra startlinjen).',
        solution: `<p>R<sub>f</sub> = ${fmtNum(d, 2)} cm / ${fmtNum(front, 2)} cm = <b>${dfix(Rf, 2)}</b></p>`
      });
    }
    const front = halfCm(6, 9), d = halfCm(1, front - 0.5), Rf = d / front;
    return numTask({
      prompt: `Bestem R<sub>f</sub>-verdien til stoffet. Mål fra startlinjen til midten av flekken.` + tlcSVG([{ label: 'A', spots: [d] }], front),
      expected: Rf, sig: 2, unit: '', sigCheck: false, tol: 0.01, absTol: 0.03, answer: dfix(Rf, 2),
      hint: 'Les av hvor langt flekken og løsemiddelfronten har vandret fra startlinjen. R<sub>f</sub> = avstand stoff / avstand front.',
      solution: `<p>Stoffet: ${fmtNum(d, 2)} cm, fronten: ${fmtNum(front, 2)} cm</p><p>R<sub>f</sub> = ${fmtNum(d, 2)} / ${fmtNum(front, 2)} = <b>${dfix(Rf, 2)}</b></p>`
    });
  }

  if (level === 2) {
    if (Math.random() < 0.6) {
      LASTCAT = 'Identifisere stoffer';
      const front = halfCm(7, 9), nRef = 4, labs = ['A', 'B', 'C', 'D'];
      let ds; do { ds = labs.map(() => halfCm(1, front - 0.5)); } while (ds.some((a, i) => ds.some((b, j) => i !== j && Math.abs(a - b) < 1)));
      const k = Math.random() < 0.7 ? 2 : 3, inX = shuffle([0, 1, 2, 3]).slice(0, k).sort();
      const colors = ['#c0392b', '#2471a3', '#b7950b', '#7d3c98'];
      const lanes = labs.map((l, i) => ({ label: l, spots: [ds[i]], color: colors[i] })).concat([{ label: 'X', spots: inX.map(i => ds[i]), color: '#555' }]);
      const combo = a => a.map(i => labs[i]).join(k === 2 ? ' og ' : ', ').replace(/, ([^,]*)$/, ' og $1');
      const ok = combo(inX), opts = new Set([ok]);
      while (opts.size < 4) { const c = shuffle([0, 1, 2, 3]).slice(0, k).sort(); opts.add(combo(c)); }
      const t = choiceTask(`Plata viser fire referansestoffer (A–D) og en ukjent blanding (X). Hvilke stoffer inneholder blandingen X?` + tlcSVG(lanes, front, { ruler: false }),
        shuffle([...opts]), ok, `<p>Flekkene i X ligger i samme høyde (har samme R<sub>f</sub>-verdi) som ${ok}. Da inneholder blandingen trolig disse stoffene.</p>`, 2);
      t.hint = 'Et stoff har samme R<sub>f</sub>-verdi hver gang under like forhold. Sammenlign høyden på flekkene i X med referansene.';
      return t;
    }
    LASTCAT = 'Rf-verdi';
    const Rf = Math.round(rnd(0.15, 0.85) * 100) / 100, front = roundSig(rnd(6, 11), 2), d = Rf * front;
    if (Math.random() < 0.5) {
      return numTask({
        prompt: `Et stoff har R<sub>f</sub> = ${dfix(Rf, 2)}. Løsemiddelfronten har vandret ${fmtNum(front, 2)} cm. Hvor langt fra startlinjen finner du flekken?`,
        expected: d, sig: 2, unit: 'cm', sigCheck: false, tol: 0.03, absTol: 0.06,
        hint: 'R<sub>f</sub> = avstand stoff / avstand front, så avstand stoff = R<sub>f</sub> · avstand front.',
        solution: `<p>Avstand = ${dfix(Rf, 2)} · ${fmtNum(front, 2)} cm = <b>${fmtNum(d, 2)} cm</b></p>`
      });
    }
    const dd = roundSig(d, 2), fr = dd / Rf;
    return numTask({
      prompt: `Et stoff med R<sub>f</sub> = ${dfix(Rf, 2)} har vandret ${fmtNum(dd, 2)} cm fra startlinjen. Hvor langt har løsemiddelfronten vandret?`,
      expected: fr, sig: 2, unit: 'cm', sigCheck: false, tol: 0.05, absTol: 0.06,
      hint: 'Avstand front = avstand stoff / R<sub>f</sub>.',
      solution: `<p>Avstand front = ${fmtNum(dd, 2)} cm / ${dfix(Rf, 2)} = <b>${fmtNum(fr, 2)} cm</b></p>`
    });
  }

  // Nivå 3
  if (Math.random() < 0.5) {
    LASTCAT = 'Polaritet og vandring';
    if (Math.random() < 0.25) {
      const more = Math.random() < 0.5;
      const ok = more ? 'Alle Rf-verdiene blir større' : 'Alle Rf-verdiene blir mindre';
      const t = choiceTask(`Du kjører tynnsjiktkromatografi på silikagel. Hva skjer med R<sub>f</sub>-verdiene hvis du bytter til et ${more ? 'mer' : 'mindre'} polart løsemiddel?`,
        shuffle(['Alle Rf-verdiene blir større', 'Alle Rf-verdiene blir mindre', 'Rf-verdiene endres ikke', 'Bare de upolare stoffene vandrer lenger']), ok,
        `<p>Silikagel er polar. ${more ? 'Et mer polart løsemiddel konkurrerer bedre om plassene på silikagelen og løser de polare stoffene bedre, så alle stoffene vandrer lenger' : 'Et mindre polart løsemiddel løser de polare stoffene dårligere, så de blir sittende mer på silikagelen og vandrer kortere'}.</p>`, 1);
      t.stack = true; return t;
    }
    let set; do { set = shuffle(KR_POL).slice(0, randInt(3, 4)); } while (new Set(set.map(x => x.r)).size !== set.length);
    const ms = set.map(x => ({ m: x.m(), r: x.r }));
    const hi = Math.random() < 0.5, target = ms.reduce((a, b) => (hi ? b.r < a.r : b.r > a.r) ? b : a);
    const intro = `Stoffene skilles med tynnsjiktkromatografi på silikagel (polar) med et lite polart løsemiddel.`;
    const sol = `<p>Silikagel er polar. Jo mer polart stoffet er, desto sterkere bindes det til silikagelen, og desto kortere vandrer det (lav R<sub>f</sub>).</p><p>` +
      [...ms].sort((a, b) => a.r - b.r).map(x => `${esc(oname(x.m))}: ${KR_POLWHY[x.r]}`).join('<br>') + `</p>`;
    const hint = 'Silikagel er polar. Polare stoffer – særlig de som kan danne hydrogenbindinger – bindes sterkt og vandrer kort.';
    const q = hi ? 'Hvilket stoff får høyest R<sub>f</sub>-verdi?' : 'Hvilket stoff får lavest R<sub>f</sub>-verdi?';
    if (Math.random() < 0.4 && ms.length >= 3) {
      const ord = [...ms].sort((a, b) => b.r - a.r).map(x => oname(x.m));
      const ok = ordList([...ord].reverse()), opts = new Set([ok]);
      while (opts.size < 4) opts.add(ordList(shuffle(ord)));
      const t = choiceTask(`${intro} Ranger stoffene fra høyest til lavest R<sub>f</sub>-verdi.`, shuffle([...opts]), ok, sol, 2);
      t.stack = true; t.hint = hint; return t;
    }
    if (Math.random() < 0.5) {
      const draw = m => `<div class="molopt">${molSVG(m, false) || esc(oname(m))}</div>`;
      const opts = shuffle(ms.map((x, i) => ({ value: x === target ? 'ok' : 'f' + i, html: draw(x.m) })));
      return { kind: 'choice', maxWrong: ms.length > 3 ? 2 : 1, wide: true, prompt: `${intro} ${q}`, options: opts, answerHTML: esc(oname(target.m)), hint, solution: sol,
        check: v => v === 'ok' ? { ok: true } : { ok: false, msg: 'Feil – prøv igjen.' } };
    }
    const t = choiceTask(`${intro} ${q}`, shuffle(ms.map(x => esc(oname(x.m)))), esc(oname(target.m)), sol, ms.length > 3 ? 2 : 1);
    t.hint = hint; return t;
  }
  LASTCAT = 'Gasskromatografi';
  if (Math.random() < 0.55) {
    let set; do { set = shuffle(KR_BP).slice(0, 3); } while (new Set(set.map(x => x[1])).size < 3 || Math.min(...set.map((x, i) => Math.min(...set.filter((y, j) => j !== i).map(y => Math.abs(y[1] - x[1]))))) < 8);
    const sorted = [...set].sort((a, b) => a[1] - b[1]), names = sorted.map(x => x[0]);
    const tbl = tableHTML(['Stoff', 'Kokepunkt (°C)'], set.map(x => [esc(x[0]), String(x[1])]));
    const sol = `<p>På en upolar kolonne kommer stoffene ut i rekkefølge etter kokepunkt: lavest kokepunkt først (kortest retensjonstid).</p><p>${ordList(names)}</p>`;
    const hint = 'I en upolar kolonne er det i hovedsak kokepunktet som bestemmer retensjonstiden. Stoffer med lavt kokepunkt er mest i gassfasen og kommer først ut.';
    if (Math.random() < 0.5) {
      const ok = ordList(names), opts = new Set([ok]);
      while (opts.size < 4) opts.add(ordList(shuffle(names)));
      const t = choiceTask(`En blanding analyseres med gasskromatografi på en upolar kolonne. I hvilken rekkefølge kommer stoffene ut (kortest retensjonstid først)?` + tbl, shuffle([...opts]), ok, sol, 2);
      t.stack = true; t.hint = hint; return t;
    }
    const last = Math.random() < 0.5, ans = last ? names[2] : names[0];
    const t = choiceTask(`En blanding analyseres med gasskromatografi på en upolar kolonne. Hvilket stoff har ${last ? 'lengst' : 'kortest'} retensjonstid?` + tbl, shuffle(set.map(x => esc(x[0]))), esc(ans), sol, 1);
    t.hint = hint; return t;
  }
  const [pol, upol] = pick(KR_PAIRS), bp = n => KR_BP.find(x => x[0] === n)[1];
  const tbl = tableHTML(['Stoff', 'Kokepunkt (°C)'], shuffle([pol, upol]).map(n => [esc(n), String(bp(n))]));
  const t = choiceTask(`En blanding av ${esc(pol)} og ${esc(upol)} analyseres med gasskromatografi på en <b>polar</b> kolonne. Kokepunktene er nesten like. Hvilket stoff har lengst retensjonstid?` + tbl,
    shuffle([esc(pol), esc(upol)]), esc(pol),
    `<p>I en polar kolonne holdes polare stoffer tilbake av den stasjonære fasen. ${ON(esc(pol))} har en O–H-gruppe og danner hydrogenbindinger, mens ${esc(upol)} er ${KR_BP.find(x => x[0] === upol)[2] ? 'mindre polar' : 'upolart'}. Derfor har ${esc(pol)} lengst retensjonstid.</p>`, 1);
  t.hint = 'Når kokepunktene er like, bestemmer polariteten: en polar kolonne holder lengst på de mest polare stoffene.';
  return t;
}

/* =========================================================
   OMRÅDE: Biologiske makromolekyler (Kjemi 2)
   ========================================================= */
const AA = [
  { k: 'Gly', n: 'glysin', R: 'H', f: 'C2H5NO2' },
  { k: 'Ala', n: 'alanin', R: 'CH3', f: 'C3H7NO2' },
  { k: 'Ser', n: 'serin', R: 'CH2OH', f: 'C3H7NO3' },
  { k: 'Cys', n: 'cystein', R: 'CH2SH', f: 'C3H7NO2S' },
  { k: 'Val', n: 'valin', R: 'CH(CH3)2', f: 'C5H11NO2' },
  { k: 'Leu', n: 'leucin', R: 'CH2CH(CH3)2', f: 'C6H13NO2' },
  { k: 'Asp', n: 'asparaginsyre', R: 'CH2COOH', f: 'C4H7NO4' },
  { k: 'Lys', n: 'lysin', R: '(CH2)4NH2', f: 'C6H14N2O2' }
];
const aaCond = a => a.R === 'H' ? 'H2N–CH2–COOH' : `H2N–CH(${a.R})–COOH`;
const aaUnit = (a, first, last) => (first ? 'H2N–' : 'NH–') + (a.R === 'H' ? 'CH2' : `CH(${a.R})`) + (last ? '–COOH' : '–CO');
const peptCond = arr => arr.map((a, i) => aaUnit(a, i === 0, i === arr.length - 1)).join('–');
const FA = [
  { n: 'laurinsyre', c: 11, h: 23 }, { n: 'myristinsyre', c: 13, h: 27 }, { n: 'palmitinsyre', c: 15, h: 31 }, { n: 'stearinsyre', c: 17, h: 35 },
  { n: 'palmitoleinsyre', c: 15, h: 29 }, { n: 'oljesyre', c: 17, h: 33 }, { n: 'linolsyre', c: 17, h: 31 }, { n: 'linolensyre', c: 17, h: 29 },
  { n: 'arakidonsyre', c: 19, h: 31 }
];
const faF = a => `C${a.c}H${a.h}COOH`, faDB = a => (2 * a.c + 1 - a.h) / 2;
const faMol = a => `C${a.c + 1}H${a.h + 1}O2`;
const triMol = a => `C${3 + 3 * (a.c + 1)}H${8 + 3 * (a.h + 1) - 6}O6`;
const MH2O = () => molarMass('H2O');
const sub = d => String(d).replace(/\d/g, x => '₀₁₂₃₄₅₆₇₈₉'[x]);

/* ---- Tegninger ---- */
function aaSVG(a) {
  const R = a.R === 'H' ? 'H' : a.R.replace(/\d/g, x => sub(x));
  const atoms = [{ x: 0, y: 0, label: 'N' }, { x: -30, y: 22, label: 'H' }, { x: -30, y: -22, label: 'H' }, { x: 45, y: 0 }, { x: 45, y: 40, label: 'H' },
    { x: 45, y: -42, label: R }, { x: 90, y: 0 }, { x: 90, y: 40, label: 'O' }, { x: 135, y: 0, label: 'O' }, { x: 170, y: 0, label: 'H' }];
  const bonds = [[0, 1], [0, 2], [0, 3], [3, 4], [3, 5], [3, 6], [6, 7, 2], [6, 8], [8, 9]].map(([a, b, o = 1]) => ({ a, b, o }));
  return svgWrap(atoms, bonds, { shrink: 10 });
}
function glucoseSVG() {
  const atoms = [{ x: 30, y: 22, label: 'O' }, { x: 75, y: 0 }, { x: 40, y: -28 }, { x: -25, y: -28 }, { x: -60, y: 0 }, { x: -25, y: 22 },
    { x: 115, y: 0, label: 'OH' }, { x: 55, y: -64, label: 'OH' }, { x: -40, y: -64, label: 'OH' }, { x: -100, y: 0, label: 'OH' }, { x: -40, y: 60, label: 'CH₂OH' }];
  const bonds = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 6], [2, 7], [3, 8], [4, 9], [5, 10]].map(([a, b]) => ({ a, b, o: 1 }));
  return svgWrap(atoms, bonds, { shrink: 11 });
}
function triSVG() {
  const atoms = [], bonds = [], add = (x, y, label) => { atoms.push({ x, y, label }); return atoms.length - 1; };
  const rows = [60, 0, -60], cs = rows.map((y, i) => add(0, y, i === 1 ? 'CH' : 'CH₂'));
  bonds.push({ a: cs[0], b: cs[1], o: 1 }, { a: cs[1], b: cs[2], o: 1 });
  rows.forEach((y, i) => {
    const o = add(45, y, 'O'), c = add(85, y, null), od = add(85, y + 30, 'O'), r = add(130, y, 'R' + sub(i + 1));
    bonds.push({ a: cs[i], b: o, o: 1 }, { a: o, b: c, o: 1 }, { a: c, b: od, o: 2 }, { a: c, b: r, o: 1 });
  });
  return svgWrap(atoms, bonds, { shrink: 13 });
}
const nucHTML = () => `<div class="nuc"><span>fosfat</span>–<span>sukker (deoksyribose)</span>–<span>base (A, T, C eller G)</span></div>`;
const figOf = svg => `<div class="molpics"><figure>${svg}</figure></div>`;

/* ---- Spørsmålsbanker ---- */
const BM_MONO = [
  ['Hva er monomeren i stivelse?', 'Glukose', ['Fruktose', 'Aminosyrer', 'Fettsyrer'], 'Stivelse er et polysakkarid av glukoseenheter.'],
  ['Hva er monomeren i cellulose?', 'Glukose', ['Sukrose', 'Aminosyrer', 'Nukleotider'], 'Cellulose er et polysakkarid av glukoseenheter (β-glukose).'],
  ['Hva er monomeren i glykogen?', 'Glukose', ['Galaktose', 'Glyserol', 'Aminosyrer'], 'Glykogen er et forgreinet polysakkarid av glukose – dyrenes lagringsform for karbohydrat.'],
  ['Hva er monomerene i proteiner?', 'Aminosyrer', ['Glukose', 'Fettsyrer', 'Nukleotider'], 'Proteiner er polymerer av aminosyrer bundet sammen med peptidbindinger.'],
  ['Hva er monomerene i DNA?', 'Nukleotider', ['Aminosyrer', 'Glukose', 'Fettsyrer'], 'DNA er en polymer av nukleotider (fosfat + deoksyribose + base).'],
  ['Hvilke to byggesteiner danner et fettmolekyl (triglyserid)?', 'Glyserol og tre fettsyrer', ['Glukose og tre fettsyrer', 'Glyserol og tre aminosyrer', 'Tre glukosemolekyler'], 'Et triglyserid er en ester av glyserol og tre fettsyrer. Fett er ikke en polymer.'],
  ['Hvilke monosakkarider består sukrose (vanlig sukker) av?', 'Glukose og fruktose', ['To glukose', 'Glukose og galaktose', 'Fruktose og galaktose'], 'Sukrose er et disakkarid av glukose og fruktose.'],
  ['Hvilke monosakkarider består laktose (melkesukker) av?', 'Glukose og galaktose', ['To glukose', 'Glukose og fruktose', 'To galaktose'], 'Laktose er et disakkarid av glukose og galaktose.'],
  ['Hvilke monosakkarider består maltose av?', 'To glukose', ['Glukose og fruktose', 'Glukose og galaktose', 'To fruktose'], 'Maltose er et disakkarid av to glukoseenheter.']
];
const BM_FG = [
  ['Hvilke to funksjonelle grupper har alle aminosyrer?', 'Aminogruppe (–NH₂) og karboksylgruppe (–COOH)', ['Hydroksylgruppe og karboksylgruppe', 'Aminogruppe og hydroksylgruppe', 'Estergruppe og aminogruppe'], 'Alle aminosyrer har en aminogruppe og en karboksylgruppe bundet til samme karbonatom. Sidekjeden R varierer.'],
  ['Hvilken funksjonell gruppe er det mange av i karbohydrater?', 'Hydroksylgrupper (–OH)', ['Aminogrupper (–NH₂)', 'Karboksylgrupper (–COOH)', 'Estergrupper'], 'Karbohydrater har mange OH-grupper, og derfor er sukker lettløselig i vann.'],
  ['Hva skiller de ulike aminosyrene fra hverandre?', 'Sidekjeden (R-gruppen)', ['Aminogruppen', 'Karboksylgruppen', 'Antall karbonatomer i ryggraden'], 'Alle aminosyrer har samme «ryggrad». Det er sidekjeden R som gjør dem forskjellige.'],
  ['Hvilken funksjonell gruppe har en fettsyre?', 'Karboksylgruppe (–COOH)', ['Aminogruppe (–NH₂)', 'Hydroksylgruppe (–OH)', 'Aldehydgruppe (–CHO)'], 'En fettsyre er en lang karboksylsyre.']
];
const BM_BOND = [
  ['Hvilken binding holder aminosyrene sammen i et protein?', 'Peptidbinding', ['Glykosidbinding', 'Esterbinding', 'Hydrogenbinding'], 'Aminogruppen i én aminosyre reagerer med karboksylgruppen i en annen. Det dannes en peptidbinding (–CO–NH–) og vann.'],
  ['Hvilken binding holder glukoseenhetene sammen i stivelse?', 'Glykosidbinding', ['Peptidbinding', 'Esterbinding', 'Ionebinding'], 'Monosakkaridene bindes sammen via et O-atom (C–O–C). Det kalles en glykosidbinding.'],
  ['Hvilken binding holder fettsyrene fast til glyserol i et triglyserid?', 'Esterbinding', ['Peptidbinding', 'Glykosidbinding', 'Disulfidbro'], 'OH-gruppene i glyserol reagerer med COOH-gruppene i fettsyrene og danner estere.'],
  ['Hva holder de to trådene i DNA sammen?', 'Hydrogenbindinger mellom basene', ['Peptidbindinger', 'Kovalente bindinger mellom sukkermolekylene', 'Ionebindinger mellom fosfatgruppene'], 'Basene i de to trådene danner hydrogenbindinger: A med T og C med G.'],
  ['Hvilke deler av nukleotidene danner «ryggraden» i en DNA-tråd?', 'Fosfat og sukker (deoksyribose)', ['Basene', 'Aminosyrer', 'Fettsyrer'], 'Fosfatgruppen i ett nukleotid bindes til sukkeret i det neste. Basene stikker ut fra ryggraden.']
];
const BM_STRUCT = [
  ['Hva er primærstrukturen til et protein?', 'Rekkefølgen av aminosyrer i kjeden', ['Måten kjeden folder seg til α-heliks og β-flak', 'Den tredimensjonale formen til hele kjeden', 'Hvordan flere kjeder er satt sammen'], 'Primærstrukturen er aminosyresekvensen, holdt sammen av peptidbindinger.'],
  ['Hvilke bindinger holder sekundærstrukturen (α-heliks og β-flak) sammen?', 'Hydrogenbindinger mellom C=O og N–H i ryggraden', ['Peptidbindinger', 'Disulfidbroer mellom sidekjeder', 'Ionebindinger mellom sidekjeder'], 'α-heliks og β-flak holdes sammen av hydrogenbindinger mellom C=O- og N–H-grupper i peptidryggraden.'],
  ['Hva holder tertiærstrukturen sammen?', 'Vekselvirkninger mellom sidekjedene (hydrogenbindinger, ionebindinger, disulfidbroer og hydrofobe vekselvirkninger)', ['Bare peptidbindinger', 'Bare hydrogenbindinger i ryggraden', 'Glykosidbindinger'], 'Tertiærstrukturen er den tredimensjonale foldingen, og den holdes sammen av vekselvirkninger mellom R-gruppene.'],
  ['Hva er kvartærstrukturen til et protein?', 'Hvordan flere polypeptidkjeder er satt sammen til ett protein', ['Rekkefølgen av aminosyrer', 'α-heliks og β-flak', 'Proteinets smak og lukt'], 'Kvartærstruktur finnes bare i proteiner med flere kjeder, for eksempel hemoglobin.'],
  ['Hva skjer når et protein denatureres (f.eks. ved oppvarming)?', 'Sekundær- og tertiærstrukturen ødelegges, men peptidbindingene er intakte', ['Peptidbindingene brytes, og aminosyrene frigjøres', 'Proteinet blir til fett', 'Bare primærstrukturen endres'], 'Ved denaturering brytes de svake bindingene som holder formen. Primærstrukturen (peptidbindingene) er uendret, men proteinet mister funksjonen.'],
  ['Hvilken binding kan dannes mellom to cysteinsidekjeder?', 'Disulfidbro (–S–S–)', ['Peptidbinding', 'Esterbinding', 'Glykosidbinding'], 'SH-gruppene i to cysteiner kan danne en kovalent S–S-binding som stabiliserer tertiærstrukturen.'],
  ['Hvorfor mister et enzym aktiviteten ved svært lav pH?', 'Ladningene på sidekjedene endres, så formen på det aktive setet endres', ['Peptidbindingene hydrolyseres med en gang', 'Enzymet blir til et karbohydrat', 'Substratet blir for stort'], 'pH påvirker hvilke sidekjeder som er protonert. Da endres ionebindinger og hydrogenbindinger, og det aktive setet får feil form.']
];
const bank = (q, cat, maxWrong = 1) => { LASTCAT = cat; const [p, ok, wr, why] = q; const t = choiceTask(p, shuffle([ok, ...wr]), ok, `<p>${why}</p>`, maxWrong); t.stack = true; return t; };
const COMP = { A: 'T', T: 'A', C: 'G', G: 'C' };

function genBiomol(level) {
  if (level === 1) {
    const r = Math.random();
    if (r < 0.35) {
      LASTCAT = 'Stoffklasser';
      const CL = ['Karbohydrat', 'Aminosyre / protein', 'Fettsyre / fett', 'Nukleotid / nukleinsyre'];
      const items = [
        [() => figOf(glucoseSVG()), 0, 'Ringformet molekyl med mange OH-grupper – et monosakkarid (glukose).'],
        [() => figOf(aaSVG(pick(AA))), 1, 'Aminogruppe og karboksylgruppe på samme karbonatom – en aminosyre.'],
        [() => `<div class="eq">${fmtF(aaCond(pick(AA)))}</div>`, 1, 'Aminogruppe og karboksylgruppe på samme karbonatom – en aminosyre.'],
        [() => `<div class="eq">${fmtF(peptCond(shuffle(AA).slice(0, 2)))}</div>`, 1, 'To aminosyrer bundet sammen med en peptidbinding (–CO–NH–) – et dipeptid.'],
        [() => figOf(triSVG()), 2, 'Glyserol bundet til tre fettsyrer med esterbindinger – et triglyserid (fett).'],
        [() => `<div class="eq">${fmtF(faF(pick(FA)))}</div>`, 2, 'Lang hydrokarbonkjede med en karboksylgruppe – en fettsyre.'],
        [() => `<div class="eq">${fmtF('C6H12O6')}</div>`, 0, 'C<sub>6</sub>H<sub>12</sub>O<sub>6</sub> er et monosakkarid, for eksempel glukose eller fruktose.'],
        [() => `<div class="eq">${fmtF('C12H22O11')}</div>`, 0, 'C<sub>12</sub>H<sub>22</sub>O<sub>11</sub> er et disakkarid, for eksempel sukrose.'],
        [() => nucHTML(), 3, 'Fosfat + sukker + base er et nukleotid – byggesteinen i DNA og RNA.']
      ];
      const [mk, ci, why] = pick(items);
      return choiceTask('Hvilken stoffklasse hører dette molekylet til?' + mk(), CL, CL[ci], `<p>${why}</p>`, 1);
    }
    if (r < 0.6) return bank(pick(BM_MONO), 'Monomer og polymer');
    if (r < 0.8) return bank(pick(BM_FG), 'Stoffklasser');
    LASTCAT = 'Fettsyrer';
    const a = pick(FA), db = faDB(a), ok = db ? 'Umettet' : 'Mettet';
    const t = choiceTask(`Er ${a.n} (${fmtF(faF(a))}) en mettet eller umettet fettsyre?`, ['Mettet', 'Umettet'], ok,
      `<p>En mettet fettsyre C<sub>n</sub>H<sub>2n+1</sub>COOH har bare enkeltbindinger. For n = ${a.c} gir det ${2 * a.c + 1} H-atomer i hydrokarbonkjeden.</p>` +
      `<p>${a.n[0].toUpperCase() + a.n.slice(1)} har ${a.h} H-atomer, så den er <b>${ok.toLowerCase()}</b>${db ? ` med ${db} dobbeltbinding${db > 1 ? 'er' : ''}` : ''}.</p>`);
    t.hint = 'En mettet fettsyre har formelen C<sub>n</sub>H<sub>2n+1</sub>COOH. Færre H-atomer betyr dobbeltbindinger.';
    return t;
  }

  if (level === 2) {
    const r = Math.random();
    if (r < 0.25) return bank(pick(BM_BOND), 'Bindinger');
    if (r < 0.5) {
      LASTCAT = 'Kondensasjon og hydrolyse';
      const typ = pick(['pep', 'poly', 'tri', 'type']);
      if (typ === 'type') {
        const [p, ok, why] = pick([
          ['Stivelse brytes ned til glukose i fordøyelsen. Hvilken reaksjonstype er dette?', 'Hydrolyse', 'Glykosidbindingene spaltes ved hjelp av vann – hydrolyse.'],
          ['Aminosyrer kobles sammen til et protein i cellene. Hvilken reaksjonstype er dette?', 'Kondensasjon', 'For hver peptidbinding som dannes, spaltes det av et vannmolekyl – kondensasjon.'],
          ['Fett brytes ned til glyserol og fettsyrer. Hvilken reaksjonstype er dette?', 'Hydrolyse', 'Esterbindingene spaltes ved hjelp av vann – hydrolyse.'],
          ['Glukose kobles sammen til glykogen i leveren. Hvilken reaksjonstype er dette?', 'Kondensasjon', 'For hver glykosidbinding som dannes, spaltes det av vann – kondensasjon.']]);
        return choiceTask(p, ['Kondensasjon', 'Hydrolyse', 'Addisjon', 'Oksidasjon'], ok, `<p>${why}</p>`, 1);
      }
      let p, ans, why;
      if (typ === 'pep') { const n = randInt(3, 12), make = Math.random() < 0.5; p = make ? `${n} aminosyrer kobles sammen til et polypeptid. Hvor mange vannmolekyler dannes?` : `Et peptid av ${n} aminosyrer hydrolyseres fullstendig. Hvor mange vannmolekyler trengs?`; ans = n - 1; why = `Det er ${n} − 1 = ${n - 1} peptidbindinger i kjeden, og hver binding gir (eller trenger) ett vannmolekyl.`; }
      else if (typ === 'poly') { const n = randInt(2, 10); p = `Et oligosakkarid av ${n} glukoseenheter i en rett kjede hydrolyseres fullstendig. Hvor mange vannmolekyler trengs?`; ans = n - 1; why = `Det er ${n - 1} glykosidbindinger, og hver av dem trenger ett vannmolekyl.`; }
      else { const make = Math.random() < 0.5; p = make ? 'Glyserol og tre fettsyrer reagerer og danner et triglyserid. Hvor mange vannmolekyler dannes?' : 'Et triglyserid hydrolyseres fullstendig til glyserol og fettsyrer. Hvor mange vannmolekyler trengs?'; ans = 3; why = 'Det er tre esterbindinger, og hver av dem gir (eller trenger) ett vannmolekyl.'; }
      return numTask({ prompt: p, expected: ans, sig: 1, unit: '', sigCheck: false, tol: 0, absTol: 0.01, answer: String(ans),
        hint: 'Hver binding som dannes ved kondensasjon, gir ett H<sub>2</sub>O. Tell bindingene mellom byggesteinene.', solution: `<p>${why}</p>` });
    }
    if (r < 0.68) {
      LASTCAT = 'Fettsyrer';
      const a = pick(FA), db = faDB(a);
      return numTask({ prompt: `Hvor mange C=C-dobbeltbindinger har ${a.n} (${fmtF(faF(a))})?`, expected: db, sig: 1, unit: '', sigCheck: false, tol: 0, absTol: 0.01, answer: String(db),
        hint: 'En mettet fettsyre har formelen C<sub>n</sub>H<sub>2n+1</sub>COOH. Hver dobbeltbinding gir 2 færre H-atomer.',
        solution: `<p>Mettet: C<sub>${a.c}</sub>H<sub>${2 * a.c + 1}</sub>COOH. ${a.n[0].toUpperCase() + a.n.slice(1)} har ${2 * a.c + 1 - a.h} færre H-atomer, altså (${2 * a.c + 1} − ${a.h}) / 2 = <b>${db}</b> dobbeltbinding${db === 1 ? '' : 'er'}.</p>` });
    }
    if (r < 0.86) {
      LASTCAT = 'Bindinger';
      const [x, y] = shuffle(AA.filter(a => !['Lys', 'Asp'].includes(a.k))).slice(0, 2);
      const ok = fmtF(peptCond([x, y])), rev = fmtF(peptCond([y, x]));
      const ester = fmtF(aaUnit(x, true, false) + '–O–' + (y.R === 'H' ? 'CH2' : `CH(${y.R})`) + '–COOH');
      const noW = fmtF(aaCond(x).replace('–COOH', '–COOH') + ' · ' + aaCond(y));
      const t = choiceTask(`Hvilken formel viser dipeptidet ${x.k}-${y.k}, der ${x.n} (${x.k}) er N-terminal (har den frie aminogruppen)?` +
        `<p class="help" style="font-size:.9rem">${x.n}: ${fmtF(aaCond(x))} &nbsp; · &nbsp; ${y.n}: ${fmtF(aaCond(y))}</p>`,
        shuffle([ok, rev, ester, noW]), ok,
        `<p>Karboksylgruppen i ${x.n} reagerer med aminogruppen i ${y.n}, og det dannes en peptidbinding (–CO–NH–) og vann:</p><p><b>${ok}</b></p><p>${rev} er ${y.k}-${x.k}, der rekkefølgen er snudd.</p>`, 2);
      t.stack = true; t.hint = 'Dipeptidet skrives fra N-terminalen (fri –NH<sub>2</sub>) til C-terminalen (fri –COOH). Peptidbindingen er –CO–NH–.'; return t;
    }
    LASTCAT = 'Nukleinsyrer';
    if (Math.random() < 0.6) {
      const s = Array.from({ length: randInt(5, 8) }, () => pick(['A', 'T', 'C', 'G'])).join(''), ok = [...s].map(c => COMP[c]).join('');
      const opts = new Set([ok, [...s].map(c => ({ A: 'U', T: 'A', C: 'G', G: 'C' })[c]).join(''), s, [...ok].reverse().join('') === ok ? [...s].map(c => ({ A: 'G', T: 'C', C: 'T', G: 'A' })[c]).join('') : [...ok].reverse().join('')]);
      while (opts.size < 4) opts.add([...s].map(c => pick(['A', 'T', 'C', 'G'])).join(''));
      return choiceTask(`Den ene tråden i et DNA-molekyl har basesekvensen <b>${s}</b>. Hva er basesekvensen i den komplementære tråden (lest i samme retning)?`, shuffle([...opts]), ok,
        `<p>Basene parres A–T og C–G: ${s} → <b>${ok}</b></p>`, 1);
    }
    const [p, ok, wr, why] = pick([
      ['Hvilken base finnes i RNA, men ikke i DNA?', 'Uracil (U)', ['Tymin (T)', 'Adenin (A)', 'Guanin (G)'], 'I RNA er tymin byttet ut med uracil.'],
      ['Hvilket sukker finnes i DNA?', 'Deoksyribose', ['Ribose', 'Glukose', 'Fruktose'], 'DNA = deoksyribonukleinsyre. RNA har ribose.'],
      ['Hvilken base danner par med cytosin (C) i DNA?', 'Guanin (G)', ['Adenin (A)', 'Tymin (T)', 'Uracil (U)'], 'C og G danner tre hydrogenbindinger med hverandre.']]);
    return bank([p, ok, wr, why], 'Nukleinsyrer');
  }

  // Nivå 3
  const r = Math.random();
  if (r < 0.3) return bank(pick(BM_STRUCT), 'Proteinstruktur');
  LASTCAT = 'Beregninger';
  const W = MH2O();
  if (r < 0.55) {
    const k = randInt(3, 5), seq = Array.from({ length: k }, () => pick(AA)), sum = seq.reduce((s, a) => s + molarMass(a.f), 0), M = sum - (k - 1) * W;
    const used = [...new Set(seq)];
    return numTask({
      prompt: `Beregn den molare massen til peptidet <b>${seq.map(a => a.k).join('-')}</b>.` +
        tableHTML(['Aminosyre', 'Formel', 'M (g/mol)'], used.map(a => [`${a.n} (${a.k})`, fmtF(a.f), fmt2(molarMass(a.f))])),
      expected: M, sig: 5, unit: U.gmol, sigCheck: false, tol: 0.001,
      hint: `Legg sammen de molare massene til aminosyrene og trekk fra ett vannmolekyl (${fmt2(W)} g/mol) for hver peptidbinding.`,
      solution: `<p>Sum aminosyrer = ${seq.map(a => fmt2(molarMass(a.f))).join(' + ')} = ${fmt2(sum)} g/mol</p>` +
        `<p>${k} aminosyrer gir ${k - 1} peptidbindinger og ${k - 1} H<sub>2</sub>O.</p><p>M = ${fmt2(sum)} − ${k - 1} · ${fmt2(W)} = <b>${fmt2(M)} g/mol</b></p>`
    });
  }
  if (r < 0.75) {
    const Mg = molarMass('C6H12O6');
    if (Math.random() < 0.5) {
      const n = randInt(2, 30) * 100, M = n * Mg - (n - 1) * W;
      return numTask({
        prompt: `Et amylosemolekyl (stivelse) består av ${n} glukoseenheter (C<sub>6</sub>H<sub>12</sub>O<sub>6</sub>) i en kjede. Beregn den molare massen.`,
        expected: M, sig: 4, unit: U.gmol, sigCheck: false, tol: 0.002,
        hint: `Hver glukoseenhet bidrar med M(glukose) − M(H<sub>2</sub>O), siden det spaltes av vann for hver glykosidbinding. Det er n − 1 bindinger.`,
        solution: `<p>M(glukose) = ${fmt2(Mg)} g/mol</p><p>M = ${n} · ${fmt2(Mg)} − ${n - 1} · ${fmt2(W)} = <b>${fmtNum(M, 4)} g/mol</b></p>`
      });
    }
    const n = randInt(5, 40) * 100, M = roundSig(n * (Mg - W) + W, 3), nn = (M - W) / (Mg - W);
    return numTask({
      prompt: `Et glykogenmolekyl har molar masse ${fmtNum(M, 3)} g/mol. Omtrent hvor mange glukoseenheter består det av?`,
      expected: nn, sig: 2, unit: '', sigCheck: false, tol: 0.02,
      hint: `Hver glukoseenhet i kjeden har masse M(C<sub>6</sub>H<sub>12</sub>O<sub>6</sub>) − M(H<sub>2</sub>O) = ${fmt2(Mg - W)} g/mol.`,
      solution: `<p>Masse per enhet = ${fmt2(Mg)} − ${fmt2(W)} = ${fmt2(Mg - W)} g/mol</p><p>n ≈ ${fmtNum(M, 3)} / ${fmt2(Mg - W)} ≈ <b>${fmtNum(nn, 2)}</b></p>`
    });
  }
  const a = pick(FA.filter(x => faDB(x) > 0)), db = faDB(a), tri = Math.random() < 0.5;
  const f = tri ? triMol(a) : faMol(a), M = molarMass(f), nH2 = tri ? 3 * db : db, m = genGiven(10, 200, 3), mH2 = m / M * nH2 * molarMass('H2');
  const nm = tri ? `triglyseridet av tre ${a.n}-molekyler (${fmtF(f)})` : `${a.n} (${fmtF(faF(a))})`;
  return numTask({
    prompt: `Umettet fett kan herdes ved at H<sub>2</sub> adderes til dobbeltbindingene. Hvor mange gram H<sub>2</sub> trengs for å mette ${fmtNum(m, 3)} g av ${nm} fullstendig?`,
    expected: mH2, sig: 3, unit: U.g,
    hint: `Finn antall dobbeltbindinger i ${esc(a.n)} (sammenlign med C<sub>n</sub>H<sub>2n+1</sub>COOH). Hver dobbeltbinding trenger ett H<sub>2</sub>${tri ? ', og triglyseridet har tre fettsyrer' : ''}.`,
    solution: `<p>${esc(a.n[0].toUpperCase() + a.n.slice(1))} har ${db} dobbeltbinding${db > 1 ? 'er' : ''}${tri ? `, så triglyseridet har 3 · ${db} = ${nH2}` : ''}.</p>` +
      `<p>${mLine(f)}</p><p>n(fett) = ${fmtNum(m, 3)} g / ${fmt2(M)} g/mol = ${fmtNum(m / M, 4)} mol</p>` +
      `<p>n(H<sub>2</sub>) = ${nH2} · ${fmtNum(m / M, 4)} = ${fmtNum(m / M * nH2, 4)} mol &nbsp;→&nbsp; m = ${fmtNum(m / M * nH2, 4)} mol · ${fmt2(molarMass('H2'))} g/mol = <b>${fmtNum(mH2, 3)} g</b></p>`
  });
}

/* =========================================================
   MILJØANALYSE (Kjemi 1): Luft- og vannkvalitet, Spektroskopi, Grønn kjemi
   Grenseverdier: drikkevannsforskriften (vedlegg 1–2) og forurensningsforskriften (luft).
   ========================================================= */
const UC = s => s.charAt(0).toUpperCase() + s.slice(1);
const GV = [
  { ion: 'Cl^-', f: 'Cl', n: 'klorid', lim: 250 }, { ion: 'SO4^2-', f: 'SO4', n: 'sulfat', lim: 250 }, { ion: 'NO3^-', f: 'NO3', n: 'nitrat', lim: 50 },
  { ion: 'F^-', f: 'F', n: 'fluorid', lim: 1.5 }, { ion: 'Cu^2+', f: 'Cu', n: 'kobber', lim: 2.0 }, { ion: 'Fe', f: 'Fe', n: 'jern', lim: 0.2 }, { ion: 'Na^+', f: 'Na', n: 'natrium', lim: 200 }
];
const MV_PAAV = [
  ['Hvilket reagens bruker du for å påvise kloridioner (Cl⁻) i en vannprøve?', 'Sølvnitrat (AgNO₃) – det dannes et hvitt bunnfall', ['Bariumklorid (BaCl₂) – det dannes et hvitt bunnfall', 'Saltsyre (HCl) – det dannes gassbobler', 'Kaliumtiocyanat (KSCN) – løsningen blir rød'], 'Ag⁺ + Cl⁻ → AgCl(s), et hvitt bunnfall. Prøven surgjøres ofte med salpetersyre først, så karbonat ikke forstyrrer.'],
  ['Hvilket reagens bruker du for å påvise sulfationer (SO₄²⁻)?', 'Bariumklorid (BaCl₂) – det dannes et hvitt bunnfall', ['Sølvnitrat (AgNO₃) – det dannes et gult bunnfall', 'Natriumhydroksid (NaOH) – det dannes et blått bunnfall', 'Saltsyre (HCl) – det dannes gassbobler'], 'Ba²⁺ + SO₄²⁻ → BaSO₄(s), et hvitt bunnfall som ikke løses i saltsyre.'],
  ['Du tilsetter saltsyre til en prøve, og det bobler. Gassen gjør kalkvann grumsete. Hvilket ion var i prøven?', 'Karbonat (CO₃²⁻)', ['Sulfat (SO₄²⁻)', 'Klorid (Cl⁻)', 'Nitrat (NO₃⁻)'], 'CO₃²⁻ + 2H⁺ → CO₂(g) + H₂O. CO₂ gjør kalkvann (Ca(OH)₂) grumsete fordi CaCO₃ felles ut.'],
  ['Du tilsetter tiocyanat (SCN⁻) til en vannprøve, og løsningen blir blodrød. Hvilket ion er påvist?', 'Jern(III) (Fe³⁺)', ['Kobber(II) (Cu²⁺)', 'Natrium (Na⁺)', 'Klorid (Cl⁻)'], 'Fe³⁺ danner et rødt kompleks med SCN⁻. Testen er svært følsom.'],
  ['Du tilsetter NaOH til en prøve og varmer. Det lukter ammoniakk, og fuktig rødt lakmuspapir blir blått. Hvilket ion er påvist?', 'Ammonium (NH₄⁺)', ['Nitrat (NO₃⁻)', 'Natrium (Na⁺)', 'Karbonat (CO₃²⁻)'], 'NH₄⁺ + OH⁻ → NH₃(g) + H₂O. Ammoniakk er basisk og gjør rødt lakmus blått.'],
  ['Du tilsetter NaOH til en blå løsning, og det dannes et blått bunnfall. Hvilket ion er påvist?', 'Kobber(II) (Cu²⁺)', ['Jern(III) (Fe³⁺)', 'Sink (Zn²⁺)', 'Kalsium (Ca²⁺)'], 'Cu²⁺ + 2OH⁻ → Cu(OH)₂(s), et blått bunnfall.'],
  ['Hvorfor surgjør du prøven med salpetersyre før du tester for klorid med AgNO₃?', 'Så karbonat og hydroksid ikke danner bunnfall med Ag⁺ og gir falskt positivt svar', ['Så kloridionene blir synlige', 'Fordi AgNO₃ bare virker i sur løsning', 'For å fjerne sulfat fra prøven'], 'Ag₂CO₃ og AgOH/Ag₂O kan også felles ut. I sur løsning er karbonat og hydroksid borte, så bunnfallet må være AgCl.']
];
const FLAME = [['natrium', 'Na', 'gul'], ['kalium', 'K', 'fiolett (lilla)'], ['kalsium', 'Ca', 'oransjerød (teglrød)'], ['kobber', 'Cu', 'blågrønn'], ['litium', 'Li', 'rød (karminrød)'], ['strontium', 'Sr', 'rød (karminrød)'], ['barium', 'Ba', 'gulgrønn']];
const MV_MILJO = [
  ['Hvilke to gasser er hovedårsaken til sur nedbør?', 'SO₂ og NOₓ (NO og NO₂)', ['CO₂ og CH₄', 'O₃ og CO', 'N₂ og O₂'], 'SO₂ kommer fra forbrenning av svovelholdig brensel. NOₓ dannes ved forbrenning ved høy temperatur, f.eks. i bilmotorer. Begge gir syrer i regnvann.'],
  ['Hva skjer når SO₂ løses i regnvann?', 'Det dannes svovelsyrling: SO₂ + H₂O → H₂SO₃', ['Det dannes karbonsyre: SO₂ + H₂O → H₂CO₃', 'Det dannes salpetersyre', 'Det skjer ingen reaksjon'], 'SO₂ er et ikke-metalloksid og gir syre med vann. SO₂ kan også oksideres videre til SO₃, som gir svovelsyre.'],
  ['Hvorfor kalkes sure innsjøer?', 'Kalk (CaCO₃) nøytraliserer syren og øker pH', ['Kalk fjerner tungmetaller fra fisken', 'Kalk tilfører oksygen til vannet', 'Kalk binder CO₂ fra lufta'], 'CaCO₃ + 2H⁺ → Ca²⁺ + CO₂ + H₂O. pH stiger, og fisk og andre organismer overlever.'],
  ['Hva er eutrofiering (overgjødsling)?', 'For mye næringsstoffer (nitrat og fosfat) gir algeoppblomstring, og nedbrytningen bruker opp oksygenet i vannet', ['Vannet blir surt av SO₂ fra lufta', 'Tungmetaller hoper seg opp i fisk', 'Vannet blir for varmt på grunn av klimaendringer'], 'Når algene dør, brytes de ned av bakterier som bruker oksygen. Resultatet kan bli oksygenfrie bunnvann og fiskedød.'],
  ['Hvor kommer mye av nitrat- og fosfattilførselen til vassdrag fra?', 'Kunstgjødsel fra jordbruk og kloakk', ['Forbrenning av olje', 'Vulkanutbrudd', 'Saltvann fra havet'], 'Avrenning fra gjødslede jorder og utslipp av kloakk er de viktigste kildene.'],
  ['Hvorfor er tungmetaller som kvikksølv og bly ekstra farlige i naturen?', 'De brytes ikke ned og kan oppkonsentreres oppover i næringskjeden', ['De fordamper raskt og gir sur nedbør', 'De gir algeoppblomstring', 'De bryter ned ozonlaget'], 'Tungmetaller er grunnstoffer og forsvinner ikke. De lagres i organismer og blir mer konsentrert for hvert ledd i næringskjeden (biomagnifisering).'],
  ['Hvordan reduserer en katalysator i bil utslippene?', 'Den gjør om CO, NOₓ og uforbrente hydrokarboner til CO₂, N₂ og H₂O', ['Den fjerner all CO₂ fra eksosen', 'Den gjør bensinen svovelfri', 'Den øker temperaturen i motoren'], 'Katalysatoren (Pt, Pd, Rh) gjør at de giftige gassene reagerer videre til mindre skadelige stoffer.'],
  ['Hva er hovedkilden til svevestøv (PM₁₀) i norske byer om vinteren?', 'Veistøv fra piggdekk og vedfyring', ['Utslipp fra fiskeoppdrett', 'Fordampning fra sjøen', 'Gjødsling av åkre'], 'Piggdekk sliter asfalten, og vedfyring gir mye fint støv. Kald, stille luft holder støvet nede ved bakken.']
];

function genLuftvann(level) {
  if (level === 1) {
    if (Math.random() < 0.5) {
      LASTCAT = 'Påvisning av ioner';
      if (Math.random() < 0.3) {
        const [n, f, col] = pick(FLAME), others = [...new Set(shuffle(FLAME.filter(x => x[2] !== col)).map(x => x[2]))].slice(0, 3).map(c => [0, 0, c]);
        const t = choiceTask(`Hvilken flammefarge gir ${n}ioner (${fmtF(f + (['Ca', 'Ba', 'Sr', 'Cu'].includes(f) ? '^2+' : '^+'))}) i en flammetest?`,
          shuffle([col, ...others.map(x => x[2])]), col, `<p>${UC(n)} gir ${col} flamme. Elektronene eksiteres av varmen og sender ut lys med bestemte bølgelengder når de faller tilbake.</p>`, 1);
        return t;
      }
      return bank(pick(MV_PAAV), 'Påvisning av ioner');
    }
    LASTCAT = 'Enheter';
    const G = pick(GV.filter(g => g.lim >= 1)), M = molarMass(G.f), k = kPick(), typ = pick(['mg2mol', 'mol2mg', 'ppm', 'ug']);
    if (typ === 'mg2mol') {
      const mg = genGiven(1, 300, k), c = mg / 1000 / M;
      return numTask({ prompt: `En vannprøve inneholder ${fmtNum(mg, k)} mg/L ${G.n} (${fmtF(G.ion)}). Hva er konsentrasjonen i mol/L?`, expected: c, sig: k, unit: U.c,
        hint: 'Gjør om mg til g (del på 1000), og del på molar masse: c = (m / M) per liter.',
        solution: `<p>${mLine(G.f)}</p><p>c = ${fmtNum(mg / 1000, k)} g/L / ${fmt2(M)} g/mol = <b>${fmtNum(c, k)} mol/L</b></p>` });
    }
    if (typ === 'mol2mg') {
      const c = roundSig(rnd(0.2, 8) * 1e-3, k), mg = c * M * 1000;
      return numTask({ prompt: `Konsentrasjonen av ${G.n} (${fmtF(G.ion)}) i en prøve er ${fmtNum(c, k)} mol/L. Hva er konsentrasjonen i mg/L?`, expected: mg, sig: k, unit: 'mg/L',
        hint: 'Gang med molar masse for å få g/L, og gang med 1000 for å få mg/L.',
        solution: `<p>${mLine(G.f)}</p><p>${fmtNum(c, k)} mol/L · ${fmt2(M)} g/mol = ${fmtNum(c * M, k)} g/L = <b>${fmtNum(mg, k)} mg/L</b></p>` });
    }
    if (typ === 'ppm') {
      const ppm = genGiven(2, 200, k), V = pick([0.500, 1.50, 2.00, 5.00, 10.0]), mg = ppm * V;
      return numTask({ prompt: `Et vann inneholder ${fmtNum(ppm, k)} ppm ${G.n}. Hvor mange milligram ${G.n} er det i ${fmtNum(V, 3)} L av vannet?`, expected: mg, sig: k, unit: 'mg',
        hint: 'I vannløsninger er 1 ppm = 1 mg/L (fordi 1 L vann veier 1 kg).',
        solution: `<p>1 ppm = 1 mg/L &nbsp;→&nbsp; m = ${fmtNum(ppm, k)} mg/L · ${fmtNum(V, 3)} L = <b>${fmtNum(mg, k)} mg</b></p>` });
    }
    const ug = genGiven(1, 50, k), toMg = Math.random() < 0.5;
    return numTask({ prompt: `En vannprøve inneholder ${fmtNum(ug, k)} µg/L bly. Hva er dette i ${toMg ? 'mg/L' : 'ppb'}?`, expected: toMg ? ug / 1000 : ug, sig: k, unit: toMg ? 'mg/L' : 'ppb',
      hint: toMg ? '1 mg = 1000 µg.' : 'I vann er 1 ppb = 1 µg/L (en milliarddel av massen).',
      solution: toMg ? `<p>${fmtNum(ug, k)} µg/L / 1000 = <b>${fmtNum(ug / 1000, k)} mg/L</b></p>` : `<p>1 ppb = 1 µg/L, så svaret er <b>${fmtNum(ug, k)} ppb</b>.</p>` });
  }

  if (level === 2) {
    const r = Math.random(), k = 3;
    if (r < 0.35) {
      LASTCAT = 'Gravimetri';
      const sulf = Math.random() < 0.45, P = sulf ? 'BaSO4' : 'AgCl', ion = sulf ? 'SO4' : 'Cl', ionN = sulf ? 'sulfat' : 'klorid', reag = sulf ? 'BaCl2' : 'AgNO3';
      const V = pick([100.0, 200.0, 250.0, 500.0]), mgL = rnd(sulf ? 10 : 20, sulf ? 400 : 400), mP = roundSig(mgL / 1000 * V / 1000 / molarMass(ion) * molarMass(P), k);
      const n = mP / molarMass(P), res = n * molarMass(ion) * 1000 / (V / 1000);
      return numTask({ prompt: `Til ${fmtNum(V, 4)} mL vannprøve tilsettes ${fmtF(reag)} i overskudd. Bunnfallet av ${fmtF(P)} filtreres, tørkes og veies til ${fmtNum(mP, k)} g. Beregn konsentrasjonen av ${ionN} (${fmtF(sulf ? 'SO4^2-' : 'Cl^-')}) i prøven i mg/L.`,
        expected: res, sig: k, unit: 'mg/L',
        hint: `Hver formelenhet ${fmtF(P)} inneholder ett ${fmtF(sulf ? 'SO4^2-' : 'Cl^-')}. Finn n(${fmtF(P)}), så massen av ionet, og del på volumet i liter.`,
        solution: `<p>${mLine(P)}</p><p>n(${fmtF(P)}) = ${fmtNum(mP, k)} g / ${fmt2(molarMass(P))} g/mol = ${fmtNum(n, 4)} mol = n(${fmtF(sulf ? 'SO4^2-' : 'Cl^-')})</p>` +
          `<p>m = ${fmtNum(n, 4)} mol · ${fmt2(molarMass(ion))} g/mol = ${fmtNum(n * molarMass(ion) * 1000, 4)} mg</p><p>c = ${fmtNum(n * molarMass(ion) * 1000, 4)} mg / ${fmtNum(V / 1000, 4)} L = <b>${fmtNum(res, k)} mg/L</b></p>` });
    }
    if (r < 0.65) {
      LASTCAT = 'Fellingstitrering';
      const Vp = pick([10.0, 20.0, 25.0, 50.0]), cAg = pick([0.0100, 0.0200, 0.0500]), mgL = rnd(30, 600), nCl = mgL / 1000 * Vp / 1000 / molarMass('Cl');
      const Vt = roundSig(nCl / cAg * 1000, k), n = cAg * Vt / 1000, res = n * molarMass('Cl') * 1000 / (Vp / 1000);
      if (Vt < 3 || Vt > 45) return genLuftvann(2);
      return numTask({ prompt: `Klorid i en vannprøve bestemmes ved titrering med sølvnitrat (Mohrs metode). ${fmtNum(Vp, 3)} mL prøve titreres med ${fmtNum(cAg, 3)} mol/L ${fmtF('AgNO3')}, og forbruket er ${fmtNum(Vt, k)} mL. Beregn kloridkonsentrasjonen i mg/L.`,
        expected: res, sig: k, unit: 'mg/L',
        hint: `${fmtF('Ag^+')} + ${fmtF('Cl^-')} → AgCl(s), forhold 1 : 1. Finn n(Ag<sup>+</sup>) = c · V, så massen av klorid, og del på prøvevolumet.`,
        solution: `<p>n(${fmtF('Ag^+')}) = ${fmtNum(cAg, 3)} mol/L · ${fmtNum(Vt / 1000, k)} L = ${sci(n, 3)} mol = n(${fmtF('Cl^-')})</p>` +
          `<p>m(${fmtF('Cl^-')}) = ${sci(n, 3)} mol · ${fmt2(molarMass('Cl'))} g/mol = ${fmtNum(n * molarMass('Cl') * 1000, 4)} mg</p><p>c = ${fmtNum(n * molarMass('Cl') * 1000, 4)} mg / ${fmtNum(Vp / 1000, 3)} L = <b>${fmtNum(res, k)} mg/L</b></p>` });
    }
    if (r < 0.85) {
      LASTCAT = 'Grenseverdier';
      const G = pick(GV), M = molarMass(G.f), over = Math.random() < 0.5, mg = G.lim * (over ? rnd(1.2, 2.5) : rnd(0.2, 0.85)), c = roundSig(mg / 1000 / M, 2), mgR = c * M * 1000;
      const st = (x, o) => `${fmtNum(x, 2)} mg/L – ${o ? 'over' : 'under'} grenseverdien`;
      const ok = st(mgR, mgR > G.lim), opts = new Set([ok, st(mgR, !(mgR > G.lim)), st(mgR / 1000, false), st(mgR * 1000, true)]);
      const t = choiceTask(`Analyse av drikkevann viser at [${fmtF(G.ion)}] = ${sci(c, 2)} mol/L. Grenseverdien for ${G.n} i drikkevannsforskriften er ${fmtNum(G.lim, 2)} mg/L. Hva er konsentrasjonen i mg/L, og er vannet innenfor grensen?`,
        shuffle([...opts]), ok, `<p>${mLine(G.f)}</p><p>${sci(c, 2)} mol/L · ${fmt2(M)} g/mol · 1000 mg/g = ${fmtNum(mgR, 3)} mg/L, som er <b>${mgR > G.lim ? 'over' : 'under'}</b> grenseverdien på ${fmtNum(G.lim, 2)} mg/L.</p>`, 1);
      t.stack = true; t.hint = 'Gjør om fra mol/L til mg/L: gang med molar masse og med 1000.'; return t;
    }
    return bank(pick(MV_MILJO), 'Miljøkjemi');
  }

  // Nivå 3
  const r = Math.random(), k = 3;
  if (r < 0.35) {
    LASTCAT = 'Gasser i luft';
    const gas = pick([['nitrogendioksid', 'NO2', 200], ['svoveldioksid', 'SO2', 350]]), M = molarMass(gas[1]);
    if (Math.random() < 0.5) {
      const ug = genGiven(20, 600, k), ppm = ug * 24.5 / (M * 1000);
      return numTask({ prompt: `Målt konsentrasjon av ${gas[0]} (${fmtF(gas[1])}) i byluft er ${fmtNum(ug, k)} µg/m³. Hva er dette i ppm (volum)? Bruk V<sub>m</sub> = 24,5 L/mol.`, expected: ppm, sig: k, unit: 'ppm',
        hint: '1 m³ luft = 1000 L = 1000 / 24,5 mol gass. Finn stoffmengden av gassen i 1 m³, og regn ut hvor mange milliontedeler det er av all gassen.',
        solution: `<p>n(${fmtF(gas[1])}) = ${fmtNum(ug, k)} · 10<sup>−6</sup> g / ${fmt2(M)} g/mol = ${sci(ug * 1e-6 / M, 3)} mol per m³</p>` +
          `<p>n(luft) = 1000 L / 24,5 L/mol = ${fmtNum(1000 / 24.5, 4)} mol</p><p>ppm = ${sci(ug * 1e-6 / M, 3)} / ${fmtNum(1000 / 24.5, 4)} · 10<sup>6</sup> = <b>${fmtNum(ppm, k)} ppm</b></p>` });
    }
    const ppm = roundSig(rnd(0.03, 0.4), k), ug = ppm * M * 1000 / 24.5, over = ug > gas[2];
    const ok = over ? 'Ja' : 'Nei';
    const t = choiceTask(`En måler viser ${fmtNum(ppm, k)} ppm ${gas[0]} (${fmtF(gas[1])}) som timesmiddel. Grenseverdien er ${gas[2]} µg/m³ (timesmiddel). Er grenseverdien overskredet? Bruk V<sub>m</sub> = 24,5 L/mol.`,
      ['Ja', 'Nei'], ok, `<p>c = ${fmtNum(ppm, k)} · 10<sup>−6</sup> · (1000 / 24,5) mol · ${fmt2(M)} g/mol = ${fmtNum(ug / 1e6, 3)} g/m³ = <b>${fmtNum(ug, 3)} µg/m³</b>, som er ${over ? 'over' : 'under'} ${gas[2]} µg/m³.</p>`, 1);
    t.hint = 'Regn om fra ppm til µg/m³: c = ppm · 10<sup>−6</sup> · (1000 / 24,5) mol/m³ · M · 10<sup>6</sup> µg/g.';
    return t;
  }
  if (r < 0.7) {
    LASTCAT = 'Gravimetri';
    const V0 = pick([25.0, 50.0]), Vf = pick([250.0, 500.0]), Va = pick([50.0, 100.0]), mgL = rnd(40, 600);
    const mP = roundSig(mgL / 1000 * V0 / 1000 * (Va / Vf) / molarMass('SO4') * molarMass('BaSO4'), k);
    const n = mP / molarMass('BaSO4'), res = n * molarMass('SO4') * 1000 / (V0 / 1000 * Va / Vf);
    return numTask({ prompt: `${fmtNum(V0, 3)} mL avløpsvann fortynnes til ${fmtNum(Vf, 4)} mL. Til ${fmtNum(Va, 4)} mL av den fortynnede løsningen tilsettes ${fmtF('BaCl2')} i overskudd, og det dannes ${fmtNum(mP, k)} g ${fmtF('BaSO4')}. Beregn sulfatkonsentrasjonen i det opprinnelige avløpsvannet i mg/L.`,
      expected: res, sig: k, unit: 'mg/L',
      hint: 'Finn mg sulfat i bunnfallet. Den mengden kom fra ' + fmtNum(Va, 4) + ' mL fortynnet løsning, som tilsvarer en bestemt del av den opprinnelige prøven.',
      solution: `<p>n(${fmtF('BaSO4')}) = ${fmtNum(mP, k)} / ${fmt2(molarMass('BaSO4'))} = ${sci(n, 3)} mol &nbsp;→&nbsp; m(${fmtF('SO4^2-')}) = ${fmtNum(n * molarMass('SO4') * 1000, 4)} mg</p>` +
        `<p>Volum opprinnelig prøve i analysen: ${fmtNum(V0, 3)} mL · ${fmtNum(Va, 4)} / ${fmtNum(Vf, 4)} = ${fmtNum(V0 * Va / Vf, 3)} mL</p><p>c = ${fmtNum(n * molarMass('SO4') * 1000, 4)} mg / ${fmtNum(V0 * Va / Vf / 1000, 3)} L = <b>${fmtNum(res, k)} mg/L</b></p>` });
  }
  return bank(pick(MV_MILJO), 'Miljøkjemi');
}

/* ---------- Spektroskopi (kolorimetri) ---------- */
const COMPL = { rød: 'grønn', grønn: 'rød', oransje: 'blå', blå: 'oransje', gul: 'fiolett', fiolett: 'gul' };
const bandOf = l => l < 450 ? 'fiolett' : l < 490 ? 'blå' : l < 560 ? 'grønn' : l < 590 ? 'gul' : l < 620 ? 'oransje' : 'rød';
function spectrumSVG(l0, w) {
  const W = 380, H = 200, x = l => 40 + (l - 400) / 300 * (W - 60), y = a => H - 30 - a * (H - 50);
  let path = ''; for (let l = 400; l <= 700; l += 3) { const a = 0.05 + 0.85 * Math.exp(-(((l - l0) / w) ** 2)); path += (l === 400 ? 'M' : 'L') + x(l).toFixed(1) + ' ' + y(a).toFixed(1); }
  let g = `<line x1="40" y1="${H - 30}" x2="${W - 20}" y2="${H - 30}" stroke="currentColor"/><line x1="40" y1="${H - 30}" x2="40" y2="12" stroke="currentColor"/>`;
  for (let l = 400; l <= 700; l += 50) g += `<line x1="${x(l)}" x2="${x(l)}" y1="${H - 30}" y2="${H - 25}" stroke="currentColor"/><text x="${x(l)}" y="${H - 12}" font-size="11" text-anchor="middle">${l}</text>`;
  g += `<text x="${(W + 20) / 2}" y="${H}" font-size="11" text-anchor="middle">Bølgelengde (nm)</text><text x="14" y="${H / 2}" font-size="11" text-anchor="middle" transform="rotate(-90 14 ${H / 2})">Absorbans</text>`;
  return `<div class="tlc"><svg xmlns="${SVGNS}" viewBox="0 0 ${W} ${H + 6}" width="${W}" height="${H + 6}"><g fill="currentColor">${g}</g><path d="${path}" fill="none" stroke="#7b5ea7" stroke-width="2.2"/></svg></div>`;
}
function stdCurveSVG(k, cmax, unit, sampleA) {
  const W = 380, H = 240, Amax = Math.ceil(k * cmax * 10) / 10, x = c => 50 + c / cmax * (W - 70), y = a => H - 34 - a / Amax * (H - 54);
  let g = '';
  for (let c = 0; c <= cmax + 1e-9; c += cmax / 10) g += `<line x1="${x(c)}" x2="${x(c)}" y1="${y(0)}" y2="${y(Amax)}" stroke="currentColor" stroke-opacity=".15"/>`;
  for (let a = 0; a <= Amax + 1e-9; a += 0.05) g += `<line x1="${x(0)}" x2="${x(cmax)}" y1="${y(a)}" y2="${y(a)}" stroke="currentColor" stroke-opacity="${Math.round(a * 100) % 10 === 0 ? '.22' : '.08'}"/>`;
  g += `<line x1="${x(0)}" y1="${y(0)}" x2="${x(cmax)}" y2="${y(0)}" stroke="currentColor"/><line x1="${x(0)}" y1="${y(0)}" x2="${x(0)}" y2="${y(Amax)}" stroke="currentColor"/>`;
  for (let c = 0; c <= cmax + 1e-9; c += cmax / 5) g += `<text x="${x(c)}" y="${H - 18}" font-size="11" text-anchor="middle" fill="currentColor">${fmtNum(c, 2).replace(/,0+$/, '')}</text>`;
  for (let a = 0; a <= Amax + 1e-9; a += 0.1) g += `<text x="${x(0) - 6}" y="${y(a) + 4}" font-size="11" text-anchor="end" fill="currentColor">${dfix(a, 1)}</text>`;
  g += `<text x="${(W + 30) / 2}" y="${H - 2}" font-size="11" text-anchor="middle" fill="currentColor">Konsentrasjon (${unit})</text><text x="14" y="${H / 2}" font-size="11" text-anchor="middle" fill="currentColor" transform="rotate(-90 14 ${H / 2})">Absorbans</text>`;
  g += `<line x1="${x(0)}" y1="${y(0)}" x2="${x(cmax)}" y2="${y(k * cmax)}" stroke="#2471a3" stroke-width="2"/>`;
  for (let i = 1; i <= 5; i++) { const c = cmax * i / 5; g += `<circle cx="${x(c)}" cy="${y(k * c)}" r="3.5" fill="#2471a3"/>`; }
  return `<div class="tlc"><svg xmlns="${SVGNS}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g}</svg></div>`;
}
const MV_SPEKTRO = [
  ['Hvorfor velger du bølgelengden med størst absorbans (λ<sub>maks</sub>) når du lager en standardkurve?', 'Da gir en liten endring i konsentrasjon størst endring i absorbans, så målingen blir mest følsom', ['Fordi lyset er sterkest der', 'For at absorbansen skal bli over 1', 'Fordi løsemiddelet absorberer mest der'], 'Ved λ<sub>maks</sub> er kurven brattest, og små konsentrasjonsforskjeller gir tydelige utslag. Små feil i bølgelengden betyr også minst der.'],
  ['Hva brukes en blankprøve (nullprøve) til i spektrofotometri?', 'Til å nullstille instrumentet, slik at absorbans fra løsemiddel og kyvette ikke regnes med', ['Til å finne konsentrasjonen av prøven direkte', 'Til å kontrollere at lampen virker', 'Til å fortynne prøven'], 'Blankprøven inneholder alt unntatt stoffet som skal måles. Den settes til A = 0.'],
  ['Prøven har høyere absorbans enn den sterkeste standardløsningen. Hva bør du gjøre?', 'Fortynne prøven og måle på nytt, og så ta hensyn til fortynningen', ['Forlenge kurven og lese av utenfor standardene', 'Bruke en annen bølgelengde', 'Rapportere den høyeste standardkonsentrasjonen'], 'Du vet bare at sammenhengen er lineær innenfor standardene. Fortynn prøven så den havner innenfor kurven.'],
  ['Hva sier Beer–Lamberts lov (A = k · c) om sammenhengen mellom absorbans og konsentrasjon?', 'Absorbansen er proporsjonal med konsentrasjonen (ved fast bølgelengde og kyvette)', ['Absorbansen minker når konsentrasjonen øker', 'Absorbansen er uavhengig av konsentrasjonen', 'Absorbansen er proporsjonal med kvadratet av konsentrasjonen'], 'Dobler du konsentrasjonen, dobles absorbansen. Derfor blir standardkurven en rett linje gjennom origo.'],
  ['Hvorfor skal du bare ta på de matte sidene av kyvetten?', 'Fingeravtrykk på de klare sidene absorberer og sprer lys og gir for høy absorbans', ['De matte sidene er varmere', 'Kyvetten kan knuse på de klare sidene', 'Det spiller ingen rolle hvor du tar'], 'Lyset går gjennom de klare sidene. Fett og smuss der gir systematisk feil.'],
  ['Jern(II) i vann er fargeløst. Hvordan kan du likevel bestemme jern med kolorimetri?', 'Tilsette et reagens som danner et farget kompleks med jern', ['Måle ved 900 nm i stedet', 'Varme prøven til den skifter farge', 'Det er ikke mulig med kolorimetri'], 'Fargeløse stoffer absorberer ikke synlig lys. Med et kompleksdannende reagens (f.eks. SCN⁻ for Fe³⁺ eller fenantrolin for Fe²⁺) blir løsningen farget.']
];
const MV_USIKK = [
  ['Fire parallelle målinger ligger veldig nær hverandre, men alle ligger langt fra den sanne verdien. Hvordan beskriver du resultatene?', 'God presisjon, men dårlig nøyaktighet', ['God nøyaktighet, men dårlig presisjon', 'God presisjon og god nøyaktighet', 'Dårlig presisjon og dårlig nøyaktighet'], 'Presisjon: hvor like målingene er. Nøyaktighet: hvor nær den sanne verdien de ligger. Her er det trolig en systematisk feil.'],
  ['Byretten er lest av skrått ovenfra i alle titreringene. Hva slags feil er dette?', 'Systematisk feil', ['Tilfeldig feil', 'Grov feil som bare påvirker én måling', 'Ingen feil'], 'En feil som virker i samme retning hver gang, er systematisk. Den forbedres ikke av å ta flere paralleller.'],
  ['Hva slags feil er det at du leser av byretten litt ulikt fra gang til gang?', 'Tilfeldig feil', ['Systematisk feil', 'Kalibreringsfeil', 'Ingen feil'], 'Tilfeldige feil spriker begge veier og kan reduseres ved å ta flere paralleller og bruke middelverdien.'],
  ['Standardløsningene ble laget med en vekt som viser 2 % for lite. Hva skjer med resultatet?', 'Alle konsentrasjoner fra standardkurven blir systematisk feil', ['Resultatet blir mer presist', 'Feilen forsvinner når du tar middelverdi', 'Bare den første målingen blir feil'], 'Feil i standardene gir feil standardkurve, og da blir alle prøvene feil i samme retning – en systematisk feil.'],
  ['Hvorfor tar du flere parallelle målinger av samme prøve?', 'For å redusere betydningen av tilfeldige feil og kunne vurdere presisjonen', ['For å fjerne systematiske feil', 'For å øke absorbansen', 'Fordi instrumentet krever det'], 'Middelverdien av flere målinger er sikrere, og spredningen sier noe om presisjonen. Systematiske feil fjernes ikke slik.']
];

function genSpektro(level) {
  if (level === 1) {
    const r = Math.random();
    if (r < 0.35) {
      LASTCAT = 'Farge og absorpsjon';
      const c = pick(Object.keys(COMPL)), ask = Math.random() < 0.5;
      const ok = COMPL[c], opts = shuffle(Object.keys(COMPL).filter(x => x !== ok)).slice(0, 3);
      return choiceTask(ask ? `En løsning ser ${c} ut. Hvilken farge absorberer den mest?` : `En løsning absorberer mest ${c} lys. Hvilken farge ser løsningen ut til å ha?`,
        shuffle([ok, ...opts]), ok,
        `<p>Fargen vi ser, er komplementærfargen til den som absorberes. ${UC(c)} og ${ok} er komplementærfarger.</p>`, 1);
    }
    if (r < 0.7) {
      LASTCAT = 'Absorpsjonsspekter';
      const l0 = randInt(43, 66) * 10, w = randInt(30, 50);
      if (Math.random() < 0.6) {
        const opts = new Set([l0]); while (opts.size < 4) { const v = randInt(40, 70) * 10; if (Math.abs(v - l0) >= 50) opts.add(v); }
        const t = choiceTask(`Figuren viser absorpsjonsspekteret til en farget løsning. Hvilken bølgelengde bør du bruke når du lager standardkurve?` + spectrumSVG(l0, w),
          shuffle([...opts]).map(v => v + ' nm'), l0 + ' nm', `<p>Velg toppen av spekteret, λ<sub>maks</sub> ≈ ${l0} nm. Der er absorbansen størst og målingen mest følsom.</p>`, 1);
        t.hint = 'Velg bølgelengden der stoffet absorberer mest.'; return t;
      }
      const band = bandOf(l0), ok = COMPL[band];
      const t = choiceTask(`Figuren viser absorpsjonsspekteret til en løsning. Hvilken farge har løsningen?<p class="help" style="font-size:.9rem">Omtrentlige farger: fiolett 400–450 nm, blå 450–490 nm, grønn 490–560 nm, gul 560–590 nm, oransje 590–620 nm, rød 620–700 nm.</p>` + spectrumSVG(l0, w),
        shuffle([ok, ...shuffle(Object.keys(COMPL).filter(x => x !== ok)).slice(0, 3)]), ok,
        `<p>Løsningen absorberer mest ved ca. ${l0} nm, altså ${band} lys. Vi ser komplementærfargen: <b>${ok}</b>.</p>`, 1);
      t.hint = 'Finn hvilken farge som absorberes mest. Løsningen har komplementærfargen.'; return t;
    }
    return bank(pick(MV_SPEKTRO), 'Farge og absorpsjon');
  }

  const sys = pick([{ s: 'jern (som rødt Fe(SCN)²⁺-kompleks)', unit: 'mg/L', cmax: pick([5, 10]) }, { s: 'kobber(II)', unit: 'mmol/L', cmax: pick([10, 20]) }, { s: 'nitrat (som farget kompleks)', unit: 'mg/L', cmax: pick([20, 50]) }]);
  const kk = roundSig(rnd(0.7, 1.15) / sys.cmax, 2);
  if (level === 2) {
    LASTCAT = 'Standardkurve';
    const c = roundSig(sys.cmax * rnd(0.12, 0.92), 3), A = roundSig(kk * c, 3), cx = A / kk;
    if (Math.random() < 0.5) {
      return numTask({ prompt: `Standardkurven for ${sys.s} er vist under. En vannprøve har absorbans A = ${dfix(A, 3)}. Les av konsentrasjonen.` + stdCurveSVG(kk, sys.cmax, sys.unit, A),
        expected: cx, sig: 2, unit: sys.unit, sigCheck: false, tol: 0.06, absTol: sys.cmax * 0.02,
        hint: 'Gå vannrett fra absorbansen på y-aksen til linja, og rett ned til x-aksen.',
        solution: `<p>Linja har stigningstall ca. ${fmtNum(kk, 2)} per ${sys.unit}. c = A / k = ${dfix(A, 3)} / ${fmtNum(kk, 2)} ≈ <b>${fmtNum(cx, 2)} ${sys.unit}</b></p>` });
    }
    const stds = [1, 2, 3, 4, 5].map(i => sys.cmax * i / 5);
    return numTask({ prompt: `Tabellen viser målt absorbans for standardløsninger av ${sys.s}. En prøve har A = ${dfix(A, 3)}. Beregn konsentrasjonen i prøven.` +
        tableHTML([`c (${sys.unit})`, 'Absorbans'], stds.map(c2 => [fmtNum(c2, 2).replace(/,0+$/, ''), dfix(kk * c2, 3)])),
      expected: cx, sig: 3, unit: sys.unit, sigCheck: false, tol: 0.02,
      hint: 'Standardene ligger på en rett linje gjennom origo: A = k · c. Finn k fra tabellen og regn ut c = A / k.',
      solution: `<p>k = A / c = ${dfix(kk * stds[4], 3)} / ${fmtNum(stds[4], 2)} = ${fmtNum(kk, 3)} per ${sys.unit}</p><p>c = ${dfix(A, 3)} / ${fmtNum(kk, 3)} = <b>${fmtNum(cx, 3)} ${sys.unit}</b></p>` });
  }
  // Nivå 3
  if (Math.random() < 0.55) {
    LASTCAT = 'Fortynning';
    const Vp = pick([5.00, 10.0, 20.0, 25.0]), Vf = pick([50.0, 100.0, 250.0]), c = roundSig(sys.cmax * rnd(0.15, 0.9), 3), A = roundSig(kk * c, 3), cm = A / kk, c0 = cm * Vf / Vp;
    return numTask({ prompt: `En vannprøve er for konsentrert til standardkurven. ${fmtNum(Vp, 3)} mL prøve fortynnes derfor til ${fmtNum(Vf, 3)} mL, og den fortynnede løsningen har A = ${dfix(A, 3)}. Standardkurven er A = ${fmtNum(kk, 3)} · c (c i ${sys.unit}). Hva er konsentrasjonen av ${sys.s} i den opprinnelige prøven?`,
      expected: c0, sig: 3, unit: sys.unit, sigCheck: false, tol: 0.02,
      hint: 'Finn konsentrasjonen i den fortynnede løsningen med c = A / k, og gang med fortynningsfaktoren V<sub>slutt</sub> / V<sub>prøve</sub>.',
      solution: `<p>c<sub>fortynnet</sub> = ${dfix(A, 3)} / ${fmtNum(kk, 3)} = ${fmtNum(cm, 3)} ${sys.unit}</p><p>Fortynningsfaktor = ${fmtNum(Vf, 3)} / ${fmtNum(Vp, 3)} = ${fmtNum(Vf / Vp, 3)}</p><p>c<sub>opprinnelig</sub> = ${fmtNum(cm, 3)} · ${fmtNum(Vf / Vp, 3)} = <b>${fmtNum(c0, 3)} ${sys.unit}</b></p>` });
  }
  LASTCAT = 'Måleusikkerhet';
  if (Math.random() < 0.45) return bank(pick(MV_USIKK), 'Måleusikkerhet');
  const tru = roundSig(rnd(2, 80), 3), bias = rnd(-0.08, 0.08), vals = Array.from({ length: randInt(3, 5) }, () => roundSig(tru * (1 + bias + rnd(-0.03, 0.03)), 3));
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length, dev = 100 * (mean - tru) / tru;
  if (Math.random() < 0.5) {
    return numTask({ prompt: `Fire elever måler jerninnholdet i samme vannprøve med kolorimetri. Resultatene (mg/L) er: ${vals.map(v => fmtNum(v, 3)).join(' · ')}. Beregn middelverdien.`.replace('Fire', ['', '', '', 'Tre', 'Fire', 'Fem'][vals.length]),
      expected: mean, sig: 3, unit: 'mg/L', sigCheck: false, tol: 0.005,
      hint: 'Middelverdi = summen av målingene / antall målinger.',
      solution: `<p>(${vals.map(v => fmtNum(v, 3)).join(' + ')}) / ${vals.length} = <b>${fmtNum(mean, 3)} mg/L</b></p>` });
  }
  return numTask({ prompt: `En prøve med kjent jerninnhold ${fmtNum(tru, 3)} mg/L analyseres. Middelverdien av målingene er ${fmtNum(mean, 3)} mg/L. Hvor mange prosent avviker middelverdien fra den sanne verdien? (Positivt svar hvis målingen er for høy.)`,
    expected: 100 * (roundSig(mean, 3) - tru) / tru, sig: 2, unit: '%', sigCheck: false, tol: 0.03, absTol: 0.06,
    hint: 'Avvik (%) = (målt − sann) / sann · 100 %.',
    solution: `<p>(${fmtNum(mean, 3)} − ${fmtNum(tru, 3)}) / ${fmtNum(tru, 3)} · 100 % = <b>${fmtNum(100 * (roundSig(mean, 3) - tru) / tru, 2)} %</b></p>` });
}

/* ---------- Grønn kjemi ---------- */
const GK12 = [
  'Forebygge avfall', 'Atomøkonomi', 'Mindre farlige synteser', 'Tryggere produkter', 'Tryggere løsemidler og hjelpestoffer', 'Energieffektivitet',
  'Fornybare råstoffer', 'Unngå unødvendige mellomtrinn', 'Katalyse', 'Nedbrytbare produkter', 'Overvåking i sanntid', 'Tryggere kjemi som hindrer ulykker'
];
const GK_SCEN = [
  [0, 'En fabrikk endrer prosessen slik at det dannes mindre avfall, i stedet for å bygge et nytt renseanlegg.'],
  [1, 'Kjemikerne velger en reaksjon der nesten alle atomene i reaktantene havner i produktet.'],
  [2, 'En syntese endres slik at man slipper å bruke det giftige stoffet fosgen som reaktant.'],
  [3, 'Et nytt plantevernmiddel virker like godt, men er mye mindre giftig for bier og mennesker.'],
  [4, 'Et klorert løsemiddel byttes ut med vann eller superkritisk CO₂.'],
  [5, 'Reaksjonen utvikles slik at den går ved romtemperatur og vanlig trykk i stedet for ved 300 °C.'],
  [6, 'Plast lages av sukkerrør i stedet for av råolje.'],
  [7, 'En syntese forenkles slik at man slipper å beskytte og senere avbeskytte en funksjonell gruppe.'],
  [8, 'I stedet for å bruke store mengder av et reagens som blir til avfall, brukes en liten mengde av et stoff som ikke forbrukes.'],
  [9, 'Et vaskemiddel utvikles slik at det brytes ned til ufarlige stoffer i naturen etter bruk.'],
  [10, 'Fabrikken måler kontinuerlig hva som dannes i reaktoren, så den kan gripe inn før det oppstår farlige biprodukter.'],
  [11, 'Man velger reaktanter i fast form med lav damptrykk og unngår lettantennelige gasser for å redusere faren for brann og eksplosjon.']
];
const GK_RX = [
  { L: [[1, 'N2'], [3, 'H2']], P: [2, 'NH3'], R: [], n: 'Ammoniakk (Haber–Bosch)' },
  { L: [[1, 'C2H4'], [1, 'H2O']], P: [1, 'C2H6O'], R: [], n: 'Etanol fra eten' },
  { L: [[1, 'C6H12O6']], P: [2, 'C2H6O'], R: [[2, 'CO2']], n: 'Etanol ved gjæring' },
  { L: [[1, 'CaCO3']], P: [1, 'CaO'], R: [[1, 'CO2']], n: 'Brent kalk fra kalkstein' },
  { L: [[1, 'Fe2O3'], [3, 'CO']], P: [2, 'Fe'], R: [[3, 'CO2']], n: 'Jern i masovn' },
  { L: [[1, 'Zn'], [2, 'HCl']], P: [1, 'H2'], R: [[1, 'ZnCl2']], n: 'Hydrogen fra sink og saltsyre' },
  { L: [[1, 'CH4'], [1, 'H2O']], P: [3, 'H2'], R: [[1, 'CO']], n: 'Hydrogen fra naturgass (dampreformering)' },
  { L: [[2, 'H2O']], P: [2, 'H2'], R: [[1, 'O2']], n: 'Hydrogen ved elektrolyse av vann' },
  { L: [[2, 'Al'], [1, 'Fe2O3']], P: [2, 'Fe'], R: [[1, 'Al2O3']], n: 'Jern ved termittreaksjon' },
  { L: [[1, 'CaO'], [1, 'H2O']], P: [1, 'Ca(OH)2'], R: [], n: 'Lesket kalk' },
  { L: [[2, 'SO2'], [1, 'O2']], P: [2, 'SO3'], R: [], n: 'Svoveltrioksid' },
  { L: [[1, 'C2H4O2'], [1, 'C2H6O']], P: [1, 'C4H8O2'], R: [[1, 'H2O']], n: 'Etyletanat (ester)' }
];
const rxSide = a => a.map(([c, f]) => (c > 1 ? c + ' ' : '') + fmtF(f)).join(' + ');
const rxEqG = R => `<div class="eq">${rxSide(R.L)} → ${rxSide([R.P, ...R.R])}</div><br>`;
const aeG = R => 100 * R.P[0] * molarMass(R.P[1]) / R.L.reduce((s, [c, f]) => s + c * molarMass(f), 0);

function genGronn(level) {
  if (level === 1) {
    LASTCAT = 'De 12 prinsippene';
    const [i, txt] = pick(GK_SCEN), ok = GK12[i];
    const t = choiceTask(`Hvilket av de 12 prinsippene for grønn kjemi passer best med dette tiltaket?<p><i>${txt}</i></p>`,
      shuffle([ok, ...shuffle(GK12.filter(x => x !== ok)).slice(0, 3)]), ok, `<p>Prinsipp ${i + 1}: <b>${ok}</b>.</p>`, 2);
    t.stack = true; return t;
  }
  if (level === 2) {
    LASTCAT = 'Atomøkonomi';
    const R = pick(GK_RX), ae = aeG(R), sumL = R.L.reduce((s, [c, f]) => s + c * molarMass(f), 0);
    return numTask({ prompt: rxEqG(R) + `${R.n}. Beregn atomøkonomien for framstillingen av ${fmtF(R.P[1])}.`, expected: ae, sig: 3, unit: '%', sigCheck: false, tol: 0.01,
      hint: 'Atomøkonomi = masse ønsket produkt / masse av alle reaktantene · 100 %. Husk koeffisientene.',
      solution: [...R.L, R.P].map(([, f]) => `<p>${mLine(f)}</p>`).join('') +
        `<p>Atomøkonomi = ${R.P[0] > 1 ? R.P[0] + ' · ' : ''}${fmt2(molarMass(R.P[1]))} / (${R.L.map(([c, f]) => (c > 1 ? c + ' · ' : '') + fmt2(molarMass(f))).join(' + ')}) · 100 % = <b>${fmtNum(ae, 3)} %</b></p>` +
        (R.R.length ? '' : '<p>Det dannes ingen biprodukter, så atomøkonomien er 100 %.</p>') });
  }
  if (Math.random() < 0.5) {
    LASTCAT = 'Sammenligne synteser';
    const H = GK_RX.filter(r => r.P[1] === 'H2'), [a, b] = Math.random() < 0.6 ? shuffle(H).slice(0, 2) : shuffle(GK_RX).slice(0, 2);
    if (Math.abs(aeG(a) - aeG(b)) < 3) return genGronn(3);
    const best = aeG(a) > aeG(b) ? a : b;
    const t = choiceTask(`Hvilken av reaksjonene har høyest atomøkonomi?<p>A: ${a.n}</p>${rxEqG(a)}<p>B: ${b.n}</p>${rxEqG(b)}`,
      ['A', 'B'], best === a ? 'A' : 'B', `<p>A: ${fmtNum(aeG(a), 3)} % &nbsp; B: ${fmtNum(aeG(b), 3)} %</p><p>${best === a ? 'A' : 'B'} har høyest atomøkonomi.</p>`, 1);
    t.hint = 'Regn ut atomøkonomien for begge: masse ønsket produkt / masse reaktanter · 100 %.';
    return t;
  }
  LASTCAT = 'Avfall';
  const R = pick(GK_RX.filter(r => r.R.length)), k = 3, mP = genGiven(10, 500, k);
  const mProd = R.P[0] * molarMass(R.P[1]), mWaste = R.L.reduce((s, [c, f]) => s + c * molarMass(f), 0) - mProd, w = mP * mWaste / mProd;
  return numTask({ prompt: rxEqG(R) + `${R.n}. Hvor mange gram biprodukt dannes når du lager ${fmtNum(mP, k)} g ${fmtF(R.P[1])}? Anta fullstendig reaksjon.`,
    expected: w, sig: k, unit: U.g,
    hint: 'Massen er bevart: masse biprodukter = masse reaktanter − masse ønsket produkt. Finn forholdet per formel og skaler.',
    solution: `<p>Per formelomsetning: reaktanter ${fmt2(mProd + mWaste)} g, ønsket produkt ${fmt2(mProd)} g, biprodukt ${fmt2(mWaste)} g</p>` +
      `<p>m(biprodukt) = ${fmtNum(mP, k)} g · ${fmt2(mWaste)} / ${fmt2(mProd)} = <b>${fmtNum(w, k)} g</b></p>` });
}

/* =========================================================
   Register over områder
   ========================================================= */
const AREAS = [
  { id:'periodesystem', group:'Atomer og periodesystemet', title:'Periodesystemet', type:'plain', desc:'Elektronkonfigurasjon, valenselektroner og periodiske trender',
    levels:['Elektronkonfigurasjon (Z = 1–20) og valenselektroner', 'Konfigurasjon med d-orbitaler, og finn grunnstoffet ut fra konfigurasjonen', 'Trender: atomradius, elektronegativitet og ioniseringsenergi'],
    gen: genPeriodesystem },
  { id:'salter', group:'Sterke og svake bindinger', title:'Salter', type:'naming', desc:'Navn og formler for ioniske forbindelser og hydrater',
    levels:['Enkle ioner med faste ladninger', 'Sammensatte ioner (f.eks. sulfat, nitrat, ammonium)', 'Metaller med flere mulige ladninger (romertall) og hydrater'],
    gen: genSalt },
  { id:'molekyl', group:'Sterke og svake bindinger', title:'Molekylære stoffer', type:'naming', desc:'Navn og formler med tallprefikser, syrer og grunnstoffer',
    levels:['Tallprefiks på det andre grunnstoffet (f.eks. CO₂, PCl₅)', 'Tallprefiks på begge grunnstoffene (f.eks. N₂O₄, P₄O₁₀)', 'Trivialnavn, syrer og grunnstoffer'],
    gen: genMolekyl },
  { id:'binding', group:'Sterke og svake bindinger', title:'Bindingstyper', type:'plain', desc:'Elektronegativitet, bindingstype, delladninger og egenskaper',
    levels:['Bindingstype ut fra forskjell i elektronegativitet', 'Bindingstype i stoffer (også metallbinding), og delladninger', 'Mest polar binding, og egenskaper som smeltepunkt og ledningsevne'],
    gen: genBinding },
  { id:'molform', group:'Sterke og svake bindinger', title:'Molekylform og polaritet', type:'plain', desc:'Form, polaritet, bindinger mellom molekyler og kokepunkt',
    levels:['Molekylform', 'Polart eller upolart', 'Sterkeste binding mellom molekylene, og hvilket stoff har høyest kokepunkt'],
    gen: genMolform },
  { id:'balansering', group:'Kjemiske reaksjoner', title:'Balansering av reaksjonslikninger', type:'eq', desc:'Sett riktige koeffisienter, eller skriv likningen ut fra tekst',
    levels:['Enkle likninger – fyll inn koeffisientene', 'Vanskeligere likninger (forbrenning, sammensatte ioner)', 'Reaksjonen beskrevet med ord – skriv hele likningen med tilstandssymboler'],
    gen: genBalansering },
  { id:'felling', group:'Kjemiske reaksjoner', title:'Fellingsreaksjoner', type:'plain', desc:'Løselighetstabell, bunnfall og ionelikninger',
    levels:['Lettløselig, tungtløselig eller uløselig? Dannes det bunnfall?', 'Hvilket stoff felles ut?', 'Skriv ionelikningen for fellingen'],
    gen: genFelling },
  { id:'stoffmengde', group:'Støkiometri', title:'Stoffmengde', type:'calc', desc:'Molar masse, n = m / M og antall partikler',
    levels:['Molar masse, og n = m / M med oppgitt M', 'n = m / M – finn molar masse selv', 'Antall partikler, og antall mol av ett atom i en forbindelse'],
    gen: genStoffmengde },
  { id:'konsentrasjon', group:'Støkiometri', title:'Konsentrasjon', type:'calc', desc:'mol/L, g/L, masseprosent, volumprosent og ppm',
    levels:['c = n / V med volum i liter', 'Finn c, n eller V – volum i mL', 'Fra masse til konsentrasjon, g/L, masseprosent, volumprosent og ppm'],
    gen: genKonsentrasjon },
  { id:'fortynning', group:'Støkiometri', title:'Fortynning', type:'calc', desc:'Fortynningsloven c₁V₁ = c₂V₂, i ett eller flere trinn',
    levels:['c₁V₁ = c₂V₂ – finn ny konsentrasjon eller volum stamløsning', 'Finn hvilken som helst størrelse, vann som må tilsettes, og L/mL', 'Flere trinn: to fortynninger, stamløsning fra masse, og blanding'],
    gen: genFortynning },
  { id:'mengdeforhold', group:'Støkiometri', title:'Mengdeforhold og begrensende reaktant', type:'calc', desc:'Regning med reaksjonslikninger, begrensende reaktant og utbytte',
    levels:['Mengdeforhold i mol', 'Fra masse til masse (eller mol)', 'Begrensende reaktant, overskudd og prosent utbytte'],
    gen: genMengdeforhold },
  { id:'entalpi', group:'Termokjemi', title:'Entalpi', type:'enth', desc:'Bindingsentalpi og standard dannelsesentalpi',
    levels:['Enkle reaksjoner – bare verdiene du trenger i tabellen', 'Organiske stoffer og forbrenning – tabellen har ekstra verdier', 'Entalpi for en gitt masse, finn en ukjent tabellverdi, og kalorimetri (q = m · c · ΔT)'],
    gen: genEntalpi }
,
  { id:'likevekt', group:'Likevekter', title:'Likevekt', type:'plain', desc:'Likevektsuttrykk, Le Châteliers prinsipp og beregning av K',
    levels:['Uttrykket for likevektskonstanten', 'Le Châtelier: hvilken vei forskyves likevekten?', 'K-uttrykk med faste stoffer og væsker, og beregning av K'],
    gen: genLikevekt },
  { id:'ph', group:'Syrer og baser', title:'pH', type:'calc', desc:'Fra [H₃O⁺] og [OH⁻], sterke syrer og baser, blandinger og fortynning',
    levels:['Rett fra [H₃O⁺] og [OH⁻], og Kw', 'Sterke syrer og baser', 'Blandinger av syre og base, og fortynninger'],
    gen: genPH },
  { id:'titrering', group:'Syrer og baser', title:'Titrering', type:'calc', desc:'Syre-base-titrering: konsentrasjon, volum, masse og renhet',
    levels:['Syre og base i forholdet 1 : 1', 'Andre mengdeforhold (f.eks. H₂SO₄ + 2 NaOH) – likningen er oppgitt', 'Flere trinn: fortynning før titrering og masseprosent – sett opp likningen selv'],
    gen: genTitrering },
  { id:'organisk', group:'Organisk kjemi', title:'Organiske stoffer', type:'naming', desc:'Navn ut fra skjelett- og strekformel, og omvendt',
    levels:['Alkaner, alkener, alkyner og sykloalkaner – også med forgreninger', 'Alkoholer, aldehyder, ketoner, karboksylsyrer, halogenerte forbindelser og aminer', 'Etere og estere, flere substituenter sammen med funksjonelle grupper, og cis/trans'],
    gen: genOrganisk },
  { id:'luftvann', group:'Miljøanalyse', title:'Luft- og vannkvalitet', type:'calc', desc:'Enheter, påvisning av ioner, gravimetri, titrering, grenseverdier og miljøkjemi',
    levels:['Enheter (mg/L, ppm, ppb, mol/L) og påvisning av ioner', 'Gravimetri, fellingstitrering av klorid, grenseverdier og miljøkjemi', 'Gasser i luft (µg/m³ og ppm), gravimetri med fortynning og miljøkjemi'],
    gen: genLuftvann },
  { id:'spektro', group:'Miljøanalyse', title:'Spektroskopi (kolorimetri)', type:'calc', desc:'Farge og absorpsjon, absorpsjonsspekter, standardkurve og måleusikkerhet',
    levels:['Komplementærfarger, absorpsjonsspekter og begreper', 'Standardkurve – les av grafen eller regn med A = k · c', 'Fortynning før måling, og måleusikkerhet'],
    gen: genSpektro },
  { id:'gronn', group:'Miljøanalyse', title:'Grønn kjemi', type:'calc', desc:'De 12 prinsippene og atomøkonomi',
    levels:['De 12 prinsippene for grønn kjemi', 'Atomøkonomi', 'Sammenlign synteser, og regn ut mengde avfall'],
    gen: genGronn },
  { id:'gibbs', group:'Termodynamikk', course:'Kjemi 2', title:'Entropi og Gibbs fri energi', type:'plain', desc:'ΔS fra tabellverdier, ΔG = ΔH − TΔS og spontanitet',
    levels:['ΔS° fra tabellverdier, og ΔG når ΔH og ΔS er oppgitt', 'ΔG° fra tabellen, spontanitet og fortegn til ΔH og ΔS', 'Temperatur der ΔG = 0, kokepunkt, K fra ΔG° og ΔG° fra E°'],
    gen: genGibbs },
  { id:'likevekt2', group:'Likevekt og løselighet', course:'Kjemi 2', title:'Likevekt med Q og likevektskonsentrasjoner', type:'calc', desc:'Reaksjonskvotient og beregning fra startkonsentrasjoner',
    levels:['Reaksjonskvotienten Q – er systemet i likevekt?', 'Q mot K – hvilken vei går reaksjonen?', 'Likevektstabell: K fra startkonsentrasjoner, og likevektskonsentrasjoner fra K'],
    gen: genLikevekt2 },
  { id:'ksp', group:'Likevekt og løselighet', course:'Kjemi 2', title:'Løselighet og Ksp', type:'calc', desc:'Løselighetsprodukt, felling og fellesioneffekt',
    levels:['Uttrykket for Ksp, og Ksp fra løselighet', 'Løselighet fra Ksp, og bunnfall ved blanding (Q mot Ksp)', 'Fellesioneffekt, og hvilket salt som er mest løselig'],
    gen: genKsp },
  { id:'ph2', group:'Syrer og baser', course:'Kjemi 2', title:'pH – svake syrer og baser', type:'calc', desc:'Ka, Kb, pH og protolysegrad',
    levels:['Svake syrer med Ka', 'Svake baser med Kb, og Ka fra målt pH', 'Kb fra pH, konsentrasjon ut fra pH, og protolysegrad'],
    gen: genPH2 },
  { id:'saltprot', group:'Syrer og baser', course:'Kjemi 2', title:'Protolyse av salter', type:'calc', desc:'Ka · Kb = Kw, sure og basiske salter, amfolytter og oksider i vann',
    levels:['Sur, basisk eller nøytral? Salter og oksider i vann', 'Ka · Kb = Kw, og velg riktig protolyselikning', 'pH i saltløsninger, amfolytter, og skriv protolyselikningen selv'],
    gen: genSaltprot },
  { id:'buffer2', group:'Syrer og baser', course:'Kjemi 2', title:'Bufferberegninger', type:'calc', desc:'Bufferområde, lage buffer med ønsket pH og bufferkapasitet',
    levels:['pH i buffer, er det en buffer, bufferområde og valg av syre-basepar', 'Lag en buffer med ønsket pH – også fra svak syre og sterk base', 'pH etter tilsetning av sterk syre eller base, og bufferkapasitet'],
    gen: genBuffer2 },
  { id:'oksidasjonstall', group:'Redoks og elektrokjemi', course:'Kjemi 2', title:'Oksidasjonstall og redoks', type:'plain', desc:'Oksidasjonstall, oksidasjons- og reduksjonsmiddel',
    levels:['Oksidasjonstall i enkle stoffer og ioner', 'Vanskeligere oksidasjonstall, og hva som oksideres og reduseres', 'Oksidasjons- og reduksjonsmiddel, og antall elektroner som overføres'],
    gen: genOksidasjonstall },
  { id:'redoksbal', group:'Redoks og elektrokjemi', course:'Kjemi 2', title:'Balansering av redokslikninger', type:'plain', desc:'Oksidasjonstall og halvreaksjoner i sur løsning',
    levels:['Enkle redoksreaksjoner – både atomer og ladning skal stemme', 'Totalreaksjon fra oppgitte halvreaksjoner', 'Sur løsning – skriv hele likningen selv, med H⁺ og H₂O'],
    gen: genRedoksbal },
  { id:'galvanisk', group:'Redoks og elektrokjemi', course:'Kjemi 2', title:'Galvaniske celler', type:'plain', desc:'Spenningsrekka, cellespenning og cellediagram',
    levels:['Anode, katode og cellespenning for to metaller', 'Spontane reaksjoner, metaller i syre, og E° med ikke-metaller', 'Cellediagram og totalreaksjon for cellen'],
    gen: genGalvanisk },
  { id:'elektrolyse', group:'Redoks og elektrokjemi', course:'Kjemi 2', title:'Elektrolyse og batterier', type:'calc', desc:'Utbytte ved elektrolyse, kapasitet og energi',
    levels:['Elektrolyse av saltsmelter: produkter og masse ved katoden', 'Tid, strøm, gassvolum og mol elektroner', 'Batterier: kapasitet, energiinnhold og brukstid'],
    gen: genElektrolyse },
  { id:'orgreak', group:'Organisk kjemi', course:'Kjemi 2', title:'Organiske reaksjonstyper', type:'plain', desc:'Addisjon, eliminasjon, substitusjon, kondensasjon, hydrolyse, oksidasjon og reduksjon',
    levels:['Hvilken reaksjonstype er dette?', 'Hva blir produktet? Velg riktig struktur eller skriv navnet', 'Markovnikov og Zaitsev, og synteser i flere trinn'],
    gen: genOrgreak },
  { id:'syntese', group:'Organisk kjemi', course:'Kjemi 2', title:'Synteser og utbytte', type:'calc', desc:'Teoretisk utbytte, utbytte i prosent, flere trinn og atomøkonomi',
    levels:['Teoretisk utbytte og utbytte i prosent', 'Begrensende reaktant (også med volum og massetetthet), og hvor mye utgangsstoff du trenger', 'Utbytte i flere trinn, og atomøkonomi'],
    gen: genSyntese },
  { id:'kromatografi', group:'Organisk kjemi', course:'Kjemi 2', title:'Kromatografi', type:'calc', desc:'Rf-verdi, identifisering, polaritet og gasskromatografi',
    levels:['Rf-verdi (også målt på en tegnet plate) og begreper', 'Identifiser stoffer i en blanding, og regn med Rf', 'Polaritet og vandring på silikagel, og retensjonstid i gasskromatografi'],
    gen: genKromatografi },
  { id:'biomol', group:'Biokjemi', course:'Kjemi 2', title:'Biologiske makromolekyler', type:'calc', desc:'Karbohydrater, proteiner, fett og litt om nukleinsyrer',
    levels:['Stoffklasser, monomerer og polymerer, funksjonelle grupper, mettet eller umettet', 'Bindinger, kondensasjon og hydrolyse, dobbeltbindinger i fettsyrer, dipeptider og DNA', 'Molar masse av peptider og polysakkarider, herding av fett, og proteinstruktur'],
    gen: genBiomol }
];

/* ==== UI ==== */
/* =========================================================
   Deltemaer for resultatsiden. f får oppgaveteksten uten HTML (P),
   oppgaven (t) og nivået oppgaven ble laget på (L).
   ========================================================= */
let LASTCAT = null;
const byLevel = names => ({ order: names, byLevel: true, f: (P, t, L) => names[L - 1] });
const fromGen = order => ({ order, f: () => LASTCAT });
const SUBCATS = {
  salter: fromGen(['Metaller med fast ladning', 'Sammensatte ioner', 'Innskuddsmetaller', 'Hydrater']),
  molekyl: fromGen(['Tallprefikser', 'Trivialnavn', 'Syrer', 'Grunnstoffer']),
  organisk: fromGen(['Hydrokarboner', 'Alkoholer', 'Aldehyder og ketoner', 'Karboksylsyrer', 'Halogenerte forbindelser og aminer', 'Etere og estere', 'Cis/trans']),
  balansering: byLevel(['Enkle likninger', 'Vanskeligere likninger', 'Likninger ut fra tekst']),
  stoffmengde: { order: ['Molar masse', 'n = m / M', 'Antall partikler', 'Mol atomer i en forbindelse'],
    f: (P, t) => /g\/mol/.test(t.unit) ? 'Molar masse' : /mol \S+-atomer/.test(P) ? 'Mol atomer i en forbindelse'
      : /atomer|molekyler|ioner|formelenheter/.test(P + t.unit) ? 'Antall partikler' : 'n = m / M' },
  konsentrasjon: { order: ['c = n / V', 'Fra masse til mol/L', 'g/L', 'Masse- og volumprosent', 'ppm'],
    f: (P, t) => /ppm/.test(P) ? 'ppm' : /prosent/.test(P) ? 'Masse- og volumprosent' : /g\/L/.test(P) ? 'g/L'
      : /\d g |gram/.test(P) ? 'Fra masse til mol/L' : 'c = n / V' },
  fortynning: { order: ['Ett trinn', 'Vann som må tilsettes', 'Flere trinn og blanding'],
    f: P => /vann må du tilsette/.test(P) ? 'Vann som må tilsettes' : /løsning A|stamløsningen|blander/.test(P) ? 'Flere trinn og blanding' : 'Ett trinn' },
  mengdeforhold: { order: ['Mol til mol', 'Masse til masse', 'Begrensende reaktant', 'Prosent utbytte'],
    f: P => /utbytte/.test(P) ? 'Prosent utbytte' : /blandes med|begrensende/.test(P) ? 'Begrensende reaktant' : /\d g /.test(P) ? 'Masse til masse' : 'Mol til mol' },
  titrering: { order: ['Finn konsentrasjon', 'Finn volum', 'Masse og renhet', 'Fortynning før titrering'],
    f: (P, t) => /urent|En prøve med/.test(P) ? 'Masse og renhet' : /fortynnes/.test(P) ? 'Fortynning før titrering' : /mL/.test(t.unit) ? 'Finn volum' : 'Finn konsentrasjon' },
  ph: { order: ['[H₃O⁺], [OH⁻] og Kw', 'Sterke syrer', 'Sterke baser', 'Blandinger', 'Fortynning'],
    f: P => /^En løsning har/.test(P) ? '[H₃O⁺], [OH⁻] og Kw' : /blandes med/.test(P) ? 'Blandinger' : /fortynn/.test(P) ? 'Fortynning'
      : /hydroksid/.test(P) ? 'Sterke baser' : 'Sterke syrer' },
  entalpi: { order: ['Bindingsentalpi', 'Dannelsesentalpi', 'Ukjent tabellverdi', 'Entalpi for en gitt masse', 'Kalorimetri'],
    f: P => /°C/.test(P) ? 'Kalorimetri' : /Reaksjonen har ΔH/.test(P) ? 'Ukjent tabellverdi' : /når [\d,]+ g/.test(P) ? 'Entalpi for en gitt masse'
      : /bindingsentalpi/.test(P) ? 'Bindingsentalpi' : 'Dannelsesentalpi' },
  felling: byLevel(['Løselighet og bunnfall', 'Hvilket stoff felles ut', 'Ionelikninger']),
  likevekt: { order: ['K-uttrykk', 'Le Châtelier', 'Beregning av K'],
    f: P => /Hvilket uttrykk/.test(P) ? 'K-uttrykk' : /forskyves/.test(P) ? 'Le Châtelier' : 'Beregning av K' },
  periodesystem: { order: ['Elektronkonfigurasjon', 'Valenselektroner', 'Grunnstoff fra konfigurasjon', 'Trender'],
    f: (P, t) => t.kind === 'conf' ? 'Elektronkonfigurasjon' : /valenselektron/.test(P) ? 'Valenselektroner'
      : /Hvilket grunnstoff har elektronkonfig/.test(P) ? 'Grunnstoff fra konfigurasjon' : 'Trender' },
  binding: { order: ['Bindingstype fra ΔEN', 'Bindingstype i stoffer', 'Delladninger', 'Mest polar binding', 'Egenskaper'],
    f: P => /mest polar/.test(P) ? 'Mest polar binding' : /delladning/.test(P) ? 'Delladninger' : /dannes mellom/.test(P) ? 'Bindingstype fra ΔEN'
      : /binding finnes i/.test(P) ? 'Bindingstype i stoffer' : 'Egenskaper' },
  molform: { order: ['Molekylform', 'Polaritet', 'Bindinger mellom molekyler', 'Kokepunkt'],
    f: P => /form har/.test(P) ? 'Molekylform' : /polart eller upolart/.test(P) ? 'Polaritet' : /mellom molekylene/.test(P) ? 'Bindinger mellom molekyler' : 'Kokepunkt' },
  gibbs: { order: ['ΔS°', 'ΔG°', 'Spontanitet og fortegn', 'Temperatur der ΔG = 0', 'K og E° fra ΔG°'],
    f: P => /entropiendringen/.test(P) ? 'ΔS°' : /galvanisk|likevektskonstanten/.test(P) ? 'K og E° fra ΔG°' : /ΔG = 0/.test(P) ? 'Temperatur der ΔG = 0'
      : /spontan/.test(P) ? 'Spontanitet og fortegn' : 'ΔG°' },
  likevekt2: { order: ['Beregne Q', 'Q mot K', 'Likevektstabell'],
    f: P => /Beregn reaksjonskvotienten/.test(P) ? 'Beregne Q' : /Er systemet i likevekt|Hvilken vei/.test(P) ? 'Q mot K' : 'Likevektstabell' },
  ksp: { order: ['Ksp-uttrykk', 'Ksp og løselighet', 'Bunnfall ved blanding', 'Fellesioneffekt', 'Sammenligne løselighet'],
    f: P => /Hvilket uttrykk/.test(P) ? 'Ksp-uttrykk' : /bunnfall/.test(P) ? 'Bunnfall ved blanding' : /i en [\d,]+ mol\/L løsning av/.test(P) ? 'Fellesioneffekt'
      : /Hvilket av saltene/.test(P) ? 'Sammenligne løselighet' : 'Ksp og løselighet' },
  ph2: { order: ['Svake syrer', 'Svake baser', 'Ka fra pH', 'Kb fra pH', 'Konsentrasjon fra pH', 'Protolysegrad'],
    f: P => /Beregn syrekonstanten/.test(P) ? 'Ka fra pH' : /Beregn basekonstanten/.test(P) ? 'Kb fra pH' : /Hvilken konsentrasjon/.test(P) ? 'Konsentrasjon fra pH'
      : /protolysert/.test(P) ? 'Protolysegrad' : /Kb =/.test(P) ? 'Svake baser' : 'Svake syrer' },
  oksidasjonstall: { order: ['Oksidasjonstall', 'Hva oksideres og reduseres', 'Oksidasjons- og reduksjonsmiddel', 'Elektroner overført'],
    f: P => /oksidasjonstallet til/.test(P) ? 'Oksidasjonstall' : /middel/.test(P) ? 'Oksidasjons- og reduksjonsmiddel' : /elektroner/.test(P) ? 'Elektroner overført' : 'Hva oksideres og reduseres' },
  saltprot: fromGen(['Sur, basisk eller nøytral', 'Oksider i vann', 'Ka · Kb = Kw', 'Protolyselikninger', 'pH i saltløsninger', 'Amfolytter']),
  buffer2: fromGen(['pH i buffer', 'Er det en buffer?', 'Bufferområde og valg av buffer', 'Lage buffer med ønsket pH', 'Buffer fra svak syre og sterk base', 'pH etter tilsetning', 'Bufferkapasitet']),
  orgreak: fromGen(['Gjenkjenne reaksjonstype', 'Addisjon', 'Eliminasjon', 'Substitusjon', 'Oksidasjon og reduksjon', 'Kondensasjon og hydrolyse', 'Markovnikov og Zaitsev', 'Synteser i flere trinn']),
  syntese: fromGen(['Teoretisk utbytte', 'Prosent utbytte', 'Begrensende reaktant', 'Nødvendig mengde utgangsstoff', 'Utbytte i flere trinn', 'Atomøkonomi']),
  kromatografi: fromGen(['Rf-verdi', 'Begreper', 'Identifisere stoffer', 'Polaritet og vandring', 'Gasskromatografi']),
  biomol: fromGen(['Stoffklasser', 'Monomer og polymer', 'Bindinger', 'Kondensasjon og hydrolyse', 'Fettsyrer', 'Nukleinsyrer', 'Beregninger', 'Proteinstruktur']),
  luftvann: fromGen(['Enheter', 'Påvisning av ioner', 'Gravimetri', 'Fellingstitrering', 'Grenseverdier', 'Gasser i luft', 'Miljøkjemi']),
  spektro: fromGen(['Farge og absorpsjon', 'Absorpsjonsspekter', 'Standardkurve', 'Fortynning', 'Måleusikkerhet']),
  gronn: fromGen(['De 12 prinsippene', 'Atomøkonomi', 'Sammenligne synteser', 'Avfall']),
  redoksbal: byLevel(['Enkle redoksreaksjoner', 'Fra halvreaksjoner', 'Sur løsning']),
  galvanisk: { order: ['Anode og katode', 'Cellespenning', 'Spontane reaksjoner', 'Metaller i syre', 'Cellediagram og totalreaksjon'],
    f: P => /Hvilket cellediagram|totalreaksjonen for cellen/.test(P) ? 'Cellediagram og totalreaksjon' : /anode|katode|pol\?/.test(P) ? 'Anode og katode'
      : /Beregn (standard cellespenning|E°celle)/.test(P) ? 'Cellespenning' : /syre/.test(P) ? 'Metaller i syre' : 'Spontane reaksjoner' },
  elektrolyse: { order: ['Produkter', 'Masse ved katoden', 'Tid, strøm og mol elektroner', 'Gassvolum', 'Batterier'],
    f: P => /batteri|celle har spenning/.test(P) ? 'Batterier' : /Hva dannes/.test(P) ? 'Produkter' : /liter/.test(P) ? 'Gassvolum'
      : /Hvor mange gram .* dannes/.test(P) ? 'Masse ved katoden' : 'Tid, strøm og mol elektroner' }
};
const plainText = h => String(h).replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<table[\s\S]*?<\/table>/g, ' ').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
function taskCat(areaId, t, L) {
  const S = SUBCATS[areaId]; if (!S) return 'Nivå ' + L;
  return S.f(plainText(t.prompt), { ...t, unit: plainText(t.unit || '') }, L) || 'Annet';
}

