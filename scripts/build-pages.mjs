// Crawlable reference pages beside the score pages (scripts/build-scores.mjs):
//   antibiotics/            hub, and antibiotics/<drug>/  one page per drug (standard dose, CrCl bands, CRRT dose)
//   calc/                   hub, and calc/<slug>/          one page per bedside formula
// Everything is read from index.html (ABX, CRRT_ABX and each card's title, summary, inputs and source),
// so a page can never disagree with the app. Run after build-scores.mjs: it adds its URLs to sitemap.xml.
//   node scripts/build-pages.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';

const BASE = 'https://icucalc.thetract.org';
const html = readFileSync('index.html', 'utf8');
const E = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\w\s-]/g, ' ').trim().replace(/[\s_-]+/g, '-');

// ---------- data from the app ----------
const a = html.indexOf('const ABX = ['), b = html.indexOf('const ABX_CLASSES');
const c = html.indexOf('const CRRT_ABX = {'), d = html.indexOf('\n};', c) + 3;
const { ABX, CRRT_ABX } = new Function(html.slice(a, b).replace('const ABX', 'var ABX') + html.slice(c, d).replace('const CRRT_ABX', 'var CRRT_ABX') + '; return { ABX, CRRT_ABX };')();
const unsrc = (t) => t.replace(/^Sources?:\s*/i, '');
const abxSrc = unsrc(strip((html.match(/id="m-antibiotics"[\s\S]*?<div class="module-src">(.*?)<\/div>/) || [])[1]));
const crrtCard = html.slice(html.indexOf('<h3>Antibiotic Dosing on CRRT'));
const crrtSrc = unsrc(strip((crrtCard.match(/<div class="src">(.*?)<\/div>/s) || [])[1]));

// ---------- page chrome (same look as the score pages) ----------
const CSS = `*{box-sizing:border-box}body{margin:0;background:#060d19;color:#eaf1fb;font:16.5px/1.6 Inter,system-ui,-apple-system,Segoe UI,sans-serif}
a{color:#38bdf8}header,main,footer,nav{max-width:760px;margin:0 auto;padding:0 18px}
header{display:flex;align-items:center;gap:10px;padding-top:16px;padding-bottom:12px}
nav{display:flex;gap:16px;font-size:14px;padding-bottom:12px;border-bottom:1px solid #1a2942}nav a{color:#9fb0c8;text-decoration:none}nav a.on{color:#22d3ee;font-weight:700}
.brand{color:#eaf1fb;text-decoration:none;font-weight:700;letter-spacing:-.01em}.brand b{color:#22d3ee}
.cta{margin-left:auto;background:#22d3ee;color:#001018;text-decoration:none;font-weight:700;padding:8px 14px;border-radius:999px;font-size:14px}
.k{margin:28px 0 6px;font:700 11.5px ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:#22d3ee}
h1{margin:0 0 10px;font-size:clamp(28px,6vw,40px);line-height:1.12;letter-spacing:-.02em}h2{margin:30px 0 10px;font-size:20px}
.lead{color:#b8c6dc}.box{background:#0a1424;border:1px solid #1a2942;border-radius:16px;padding:14px 16px;margin:18px 0}
table{width:100%;border-collapse:collapse;font-size:15px}td,th{padding:8px 10px;border-bottom:1px solid #1a2942;text-align:left;vertical-align:top}th{color:#7f92ae;font-weight:600}
td.n{white-space:nowrap;font-weight:700}.src{color:#b8c6dc;font-size:14.5px}.note{color:#7f92ae;font-size:14px}
.refs{padding-left:20px;color:#b8c6dc;font-size:14.5px}.refs li{margin:0 0 6px}
.list a{display:block;padding:9px 0;border-bottom:1px solid #1a2942;text-decoration:none}.list small{display:block;color:#7f92ae}
.go{display:inline-block;margin:6px 0 4px;background:#22d3ee;color:#001018;text-decoration:none;font-weight:700;padding:10px 16px;border-radius:12px}
footer{padding-top:24px;padding-bottom:40px;color:#7f92ae;font-size:13.5px;border-top:1px solid #1a2942;margin-top:36px}`;
const GC = `<script>window.goatcounter={path:function(p){return 'icucalc'+p}}</script><script data-goatcounter="https://naaajm.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>`;
const NAV = (on) => `<nav>${[['/scores/', 'Scores', 'scores'], ['/antibiotics/', 'Antibiotics', 'antibiotics'], ['/calc/', 'Calculators', 'calc']]
  .map(([h, t, k]) => `<a href="${h}"${k === on ? ' class="on"' : ''}>${t}</a>`).join('')}</nav>`;
const head = (title, desc, path, ld, on, app) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${E(title)}</title><meta name="description" content="${E(desc)}"><link rel="canonical" href="${BASE}/${path}">
<meta property="og:title" content="${E(title)}"><meta property="og:description" content="${E(desc)}"><meta property="og:url" content="${BASE}/${path}"><meta property="og:site_name" content="Najm ICUCalc">
<meta property="og:image" content="${BASE}/icons/og-1200x630.jpg"><meta name="theme-color" content="#060d19"><link rel="icon" href="/icons/icon-192.png"><style>${CSS}</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>${GC}</head><body>
<header><a class="brand" href="/">Najm <b>ICUCalc</b></a><a class="cta" href="/${app}">Open the app</a></header>${NAV(on)}<main>`;
const foot = `</main><footer>Najm ICUCalc is a free bedside calculator by Dr Mohamed Najm, published by <a href="https://thetract.org/">The Tract</a> and listed in the LITFL App Store. Decision support only: check every result against the patient, the product label and your local protocols.</footer></body></html>`;
const ldPage = (name, desc, path, about) => ({ '@context': 'https://schema.org', '@type': 'MedicalWebPage', name, description: desc, url: `${BASE}/${path}`,
  about: { '@type': 'Thing', name: about }, audience: { '@type': 'MedicalAudience', audienceType: 'Clinician' },
  publisher: { '@type': 'Organization', name: 'The Tract', url: 'https://thetract.org/' }, isPartOf: { '@type': 'WebApplication', name: 'Najm ICUCalc', url: `${BASE}/` } });
const urls = [];
const R = JSON.parse(readFileSync('tools/abx_refs.json', 'utf8'));
const refList = (keys) => `<ol class="refs">${keys.map((k) => { const [t, u] = R.refs[k]; return `<li>${E(t)}${u && !u.includes('doi.org') ? ` <a href="${E(u)}" rel="noopener">${u.includes('dailymed') ? 'DailyMed' : u.includes('medicines.org.uk') ? 'EMC' : E(u.split('/')[2].replace('www.', ''))}</a>` : ''}${u && u.includes('doi.org') ? ` <a href="${E(u)}" rel="noopener">doi</a>` : ''}</li>`; }).join('')}</ol>`;

// ---------- antibiotics ----------
const band = (lo, hi) => hi >= 1e9 ? `≥ ${lo}` : lo === 0 ? `< ${hi}` : `${lo}–${hi - 1}`;
const crrtRows = Object.values(CRRT_ABX).flatMap((g) => g.rows.map((r) => ({ ...r, group: strip(g.label) })));
const baseName = (n) => strip(n).toLowerCase().replace(/\s*\(.*?\)/g, '').replace(/ iv$/, '').trim();
function crrtFor(x) {
  const n = baseName(x.name);
  return crrtRows.find((r) => baseName(r.drug) === n) || crrtRows.find((r) => baseName(r.drug).split(' / ').includes(n))
;
}
rmSync('antibiotics', { recursive: true, force: true });
const drugs = [];
for (const x of ABX) {
  const name = strip(x.name), slug = slugify(name.replace(/\(.*?\)/g, '').replace(/—/g, ' '));
  const cr = crrtFor(x);
  const single = x.crcl.length === 1 && x.crcl[0][0] === 0;
  const renal = single ? `<p>${E(strip(x.crcl[0][2]))}</p>` :
    `<table><tr><th>CrCl (mL/min)</th><th>Dose</th></tr>${x.crcl.map(([lo, hi, t]) => `<tr><td class="n">${E(band(lo, hi))}</td><td>${E(strip(t))}</td></tr>`).join('')}</table>`;
  const crrt = cr ? `<h2>On CRRT</h2><div class="box"><p><b>${E(strip(cr.base))}</b></p>${cr.note ? `<p class="note">${E(strip(cr.note))}</p>` : ''}
<p class="note">${E(cr.group)}. In the app this dose is adjusted for CRRT mode and effluent rate.</p></div>` : '';
  const title = `${name} dosing: renal adjustment by CrCl${cr ? ' and CRRT' : ''} | Najm ICUCalc`;
  const desc = `${name} (${strip(x.cls)}): standard adult ICU dose ${strip(x.std)}. Renal dose by creatinine clearance${cr ? ', and dose on CRRT' : ''}, with sources.`.slice(0, 300);
  const body = `<div class="k">Antibiotic · ${E(strip(x.cls))}</div><h1>${E(name)} dosing in the ICU</h1>
<p class="lead">Adult doses as listed in Najm ICUCalc, with the renal adjustment by creatinine clearance (Cockcroft–Gault).</p>
<h2>Standard adult dose</h2><div class="box"><p><b>${E(strip(x.std))}</b></p>${x.ind ? `<p class="note">Used for: ${E(strip(x.ind))}</p>` : ''}${x.notes ? `<p class="note">${E(strip(x.notes))}</p>` : ''}</div>
<h2>Renal adjustment</h2>${renal}
<p class="note">Give the full first dose whatever the kidney function; adjust the maintenance dose or interval. In AKI the creatinine lags behind the true clearance.</p>
${crrt}
<p><a class="go" href="/#antibiotics">Dose it for your patient in ICUCalc</a></p>
<p class="note">The app works out the CrCl from age, weight, sex and creatinine and shows the dose for that band. Printable version of every drug: <a href="/abx-card.pdf">ICU Antibiotic Dosing Card (PDF)</a>.</p>
<h2>Sources</h2>${refList(R.drugs[x.id] || [])}${cr ? `<p class="src">On CRRT: ${E(crrtSrc)}</p>` : ''}<p class="note">All sources for the antibiotics section: ${E(abxSrc)}</p>
<p class="note"><a href="/antibiotics/">All ${ABX.length} antibiotics</a></p>`;
  mkdirSync(`antibiotics/${slug}`, { recursive: true });
  writeFileSync(`antibiotics/${slug}/index.html`, head(title, desc, `antibiotics/${slug}/`, ldPage(`${name} dosing`, desc, `antibiotics/${slug}/`, name), 'antibiotics', '#antibiotics') + body + foot);
  drugs.push({ slug, name, cls: strip(x.cls), std: strip(x.std) });
  urls.push(`${BASE}/antibiotics/${slug}/`);
}
const groups = [...new Set(drugs.map((x) => x.cls))];
writeFileSync('antibiotics/index.html', head('ICU antibiotic dosing with renal adjustment (CrCl) and CRRT | Najm ICUCalc',
  `Adult ICU doses for ${drugs.length} antibiotics, antifungals and antivirals, with renal adjustment by CrCl and doses on CRRT: ${drugs.slice(0, 12).map((x) => x.name).join(', ')} and more.`.slice(0, 300),
  'antibiotics/', { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'ICU antibiotic dosing', url: `${BASE}/antibiotics/` }, 'antibiotics', '#antibiotics') +
  `<div class="k">Najm ICUCalc</div><h1>ICU antibiotic dosing</h1><p class="lead">${drugs.length} drugs with the standard adult dose, renal adjustment by creatinine clearance and, where listed, the dose on CRRT. Free, no sign-up, works offline in the app.</p>
<p><a class="go" href="/abx-card.pdf">Download the printable card (PDF)</a></p>
<div class="list">${drugs.map((x) => `<a href="${x.slug}/"><b>${E(x.name)}</b><small>${E(x.cls)} · ${E(x.std)}</small></a>`).join('')}</div>` + foot);
urls.unshift(`${BASE}/antibiotics/`);

// ---------- bedside formulas (cards) ----------
const mods = [...html.matchAll(/<section class="module[^"]*" id="m-(\w+)"/g)].map((m) => [m.index, m[1]]);
const CALCS = [ // [card title starts with, slug, what people search for]
  ['QTc Calculator', 'qtc', 'QTc calculator (corrected QT interval)'],
  ['Blood Pressure', 'map-shock-index', 'Mean arterial pressure and shock index'],
  ['Cerebral Perfusion', 'cerebral-perfusion-pressure', 'Cerebral perfusion pressure (CPP)'],
  ['Norepi Equivalents', 'norepinephrine-equivalents', 'Norepinephrine equivalent dose'],
  ['ROX Index', 'rox-index', 'ROX index for high-flow nasal oxygen'],
  ['Tidal Volume', 'tidal-volume-predicted-body-weight', 'Tidal volume by predicted body weight'],
  ['Weaning Readiness', 'rsbi-weaning', 'Rapid shallow breathing index (RSBI) and weaning'],
  ['Corrected Calcium', 'corrected-calcium', 'Albumin-corrected calcium'],
  ['Corrected Na', 'corrected-sodium-hyperglycaemia', 'Corrected sodium in hyperglycaemia'],
  ['Osmolal Gap', 'osmolal-gap', 'Osmolal gap and toxic alcohols'],
  ['Free Water Deficit', 'free-water-deficit', 'Free water deficit in hypernatraemia'],
  ['Potassium Replacement', 'potassium-replacement', 'Potassium replacement'],
  ['Creatinine Clearance', 'creatinine-clearance-cockcroft-gault', 'Creatinine clearance (Cockcroft–Gault)'],
  ['Urine Output', 'urine-output-ml-kg-h', 'Urine output in mL/kg/h'],
  ['Sepsis Fluid Bolus', 'sepsis-fluid-bolus', 'Sepsis fluid bolus (30 mL/kg)'],
  ['Maintenance Fluids', 'maintenance-fluids-4-2-1', 'Maintenance fluids (4-2-1 rule)'],
  ['Nutrition Targets', 'icu-nutrition-targets', 'ICU nutrition targets (energy and protein)'],
  ['Burn resuscitation', 'burn-resuscitation-parkland', 'Burn fluid resuscitation (Parkland and ABA 2023)'],
  ['Vancomycin AUC', 'vancomycin-auc', 'Vancomycin AUC₂₄ estimate'],
  ['Drip Rate Calculator', 'drip-rate', 'Drip rate (mL/h) from dose, weight and concentration'],
];
rmSync('calc', { recursive: true, force: true });
const calcs = [];
for (const [start, slug, about] of CALCS) {
  const i = html.indexOf(`<h3>${start}`) >= 0 ? html.indexOf(`<h3>${start}`) : html.search(new RegExp(`<h3>[^<]*${start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  if (i < 0) { console.warn('missing card', start); continue; }
  const j = html.indexOf('<div class="card', i + 1);
  const card = html.slice(i, j > 0 ? j : i + 5000);
  const title = strip(card.match(/<h3>(.*?)<\/h3>/s)[1]).replace(/^[^\w(]+/u, '');
  const sub = strip((card.match(/<div class="sub">(.*?)<\/div>/s) || [])[1]);
  const src = unsrc(strip((card.match(/<div class="src">(.*?)<\/div>/s) || [])[1]));
  const cited = /\b(1[89]|20)\d\d\b/.test(src);
  if (!sub || !src) { console.warn('no summary or source', start); continue; }
  const mod = mods.filter(([p]) => p < i).pop()[1];
  const inputs = [...card.matchAll(/<label>(.*?)<\/label>\s*<div class="input">[\s\S]*?(?:<span class="unit">(.*?)<\/span>|<\/div>)/g)]
    .map((m) => strip(m[1]) + (m[2] ? ` (${strip(m[2])})` : '')).filter((t) => !/override/i.test(t));
  const ptitle = `${title} calculator | Najm ICUCalc`;
  const desc = `Free ${about.charAt(0).toLowerCase() + about.slice(1)} calculator for the ICU. ${sub}`.slice(0, 300);
  const body = `<div class="k">Calculator · ICU</div><h1>${E(title)}</h1><p class="lead">${E(about)}.</p>
<h2>How it is calculated</h2><div class="box"><p>${E(sub)}</p></div>
${inputs.length ? `<h2>What you enter</h2><p>${inputs.map(E).join(' · ')}</p>` : '<p class="note">Uses the age, weight, height, sex and creatinine you set once in the app’s patient bar.</p>'}
<p><a class="go" href="/#${mod}">Calculate it in ICUCalc</a></p>
<p class="note">Free, no sign-up, works offline once installed. Values you enter stay on your phone.</p>
<h2>${cited ? 'Source' : 'Bedside check'}</h2><p class="src">${E(src)}</p>
<p class="note"><a href="/calc/">All calculators</a> · <a href="/scores/">Scores</a> · <a href="/antibiotics/">Antibiotic dosing</a></p>`;
  mkdirSync(`calc/${slug}`, { recursive: true });
  writeFileSync(`calc/${slug}/index.html`, head(ptitle, desc, `calc/${slug}/`, ldPage(title, desc, `calc/${slug}/`, about), 'calc', `#${mod}`) + body + foot);
  calcs.push({ slug, title, about });
  urls.push(`${BASE}/calc/${slug}/`);
}
writeFileSync('calc/index.html', head('ICU bedside calculators: QTc, CPP, RSBI, osmolal gap, drip rates and more | Najm ICUCalc',
  `Free ICU calculators: ${calcs.map((x) => x.title).join(', ')}.`.slice(0, 300), 'calc/',
  { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'ICU calculators', url: `${BASE}/calc/` }, 'calc', '') +
  `<div class="k">Najm ICUCalc</div><h1>ICU bedside calculators</h1><p class="lead">${calcs.length} formulas used on the unit, each with how it is calculated and its source. Open any of them in the app to calculate.</p>
<div class="list">${calcs.map((x) => `<a href="${x.slug}/"><b>${E(x.title)}</b><small>${E(x.about)}</small></a>`).join('')}</div>` + foot);
urls.splice(drugs.length + 1, 0, `${BASE}/calc/`);

// ---------- sitemap: add to what build-scores.mjs wrote ----------
const today = new Date().toISOString().slice(0, 10);
let sm = readFileSync('sitemap.xml', 'utf8').replace(/\s*<url><loc>[^<]*\/(antibiotics|calc)\/[^<]*<\/loc>.*?<\/url>/g, '');
sm = sm.replace('</urlset>', urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join('\n') + '\n</urlset>');
writeFileSync('sitemap.xml', sm);
console.log('no CRRT row:', ABX.filter((x) => !crrtFor(x)).map((x) => strip(x.name)).join(', '));
console.log(`antibiotics: ${drugs.length} pages (${drugs.filter((x, k) => crrtFor(ABX[k])).length} with CRRT); calc: ${calcs.length} pages; sitemap +${urls.length}`);
