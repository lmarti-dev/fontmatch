// Font Matching Playground — app logic (ES module)
// Font metadata is fetched from the PHP backend at /?list.

'use strict';

const $ = s => document.querySelector(s);
const MAIN = document.querySelector('main'); // font vars apply to the specimen only, never the UI

const FONTS = await (await fetch('/?list')).json();

/* ---------------- state ---------------- */

const SCOPES = [
  { id: 'all',     label: 'Everything' },
  { id: 'heading', label: 'All headings' },
  { id: 'h1',      label: 'H1 only' },
  { id: 'h2',      label: 'H2 only' },
  { id: 'h3',      label: 'H3 only' },
  { id: 'h4',      label: 'H4–H6' },
  { id: 'body',    label: 'Body text' },
  { id: 'small',   label: 'Small text' },
  { id: 'quote',   label: 'Blockquote' },
  { id: 'code',    label: 'Code / mono' },
  { id: 'link',    label: 'Links' },
];

const SYMBOL_RE = /symbol|nerd|awesome|dingbat|emoji|icon|arrow|waveform|yarndings|hazard|ornament/i;

let activeScope = localStorage.getItem('fm.active') || 'body';
let assignments = JSON.parse(localStorage.getItem('fm.assign') || '{}'); // id -> {family, style|null}
let hideSymbols = localStorage.getItem('fm.hideSym') !== '0';

if (document.documentElement.classList.toggle('dark', localStorage.getItem('fm.theme') === 'dark')) {
  localStorage.setItem('fm.theme', 'dark');
}

const symFiltered = f => !hideSymbols || !SYMBOL_RE.test(f.name);
const esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const cssName = s => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const faceUrl = f => `/font?file=${encodeURIComponent(f.file)}`;

/* ---------------- font loading ---------------- */

const loaded = new Set();

function registerFace(family, face, display) {
  const key = family + '|' + face.file;
  if (loaded.has(key)) return;
  loaded.add(key);
  const ff = new FontFace(family, `url(${faceUrl(face)})`, {
    weight: String(face.weight),
    style: face.italic ? 'italic' : 'normal',
    display: display || 'swap',
  });
  document.fonts.add(ff);
  ff.load().catch(() => {});
}

function registerFamily(f) { f.faces.forEach(fc => registerFace(f.name, fc)); }
function registerDefault(f) { registerFace(f.name, f.faces[f.default]); }

async function applyFont(scopeId, familyName, styleIndex = null) {
  const f = FONTS.find(x => x.name === familyName);
  if (!f) return;
  if (styleIndex === null) {
    registerFamily(f);
    assignments[scopeId] = { family: familyName, style: null };
  } else {
    const face = f.faces[styleIndex];
    // pin a specific style under a unique family so the browser can't substitute
    const pinned = `${f.name} · ${face.style}`;
    registerFace(pinned, face, 'block');
    await document.fonts.load(`${face.italic ? 'italic ' : ''}${face.weight} 1rem ${cssName(pinned)}`);
    familyName = pinned;
    assignments[scopeId] = { family: f.name, style: styleIndex, pinned };
  }
  MAIN.style.setProperty('--f-' + scopeId, cssName(familyName));
  saveState();
  renderScopes();
}

function clearScope(scopeId) {
  delete assignments[scopeId];
  MAIN.style.removeProperty('--f-' + scopeId);
  saveState();
  renderScopes();
}

function saveState() {
  localStorage.setItem('fm.assign', JSON.stringify(assignments));
  localStorage.setItem('fm.active', activeScope);
}

/* restore saved assignments */
for (const [id, a] of Object.entries(assignments)) {
  const f = FONTS.find(x => x.name === a.family);
  if (!f) continue;
  if (a.style === null || a.style === undefined) {
    registerFamily(f);
    MAIN.style.setProperty('--f-' + id, cssName(a.family));
  } else if (a.pinned) {
    registerFace(a.pinned, f.faces[a.style], 'block');
    MAIN.style.setProperty('--f-' + id, cssName(a.pinned));
  }
}

/* ---------------- sidebar: scopes ---------------- */

const scopesEl = $('#scopes');

function renderScopes() {
  scopesEl.innerHTML = '';
  for (const s of SCOPES) {
    const a = assignments[s.id];
    const btn = document.createElement('button');
    btn.className = 'scope' + (s.id === activeScope ? ' active' : '') + (a ? ' set' : '');
    btn.setAttribute('role', 'option');
    btn.innerHTML =
      `<span class="name">${s.label}</span>` +
      `<span class="val">${a ? esc(a.pinned || a.family) : '— inherit —'}</span>` +
      (a ? `<span class="clear" title="Clear">✕</span>` : '');
    btn.addEventListener('click', e => {
      if (e.target.classList.contains('clear')) { clearScope(s.id); return; }
      activeScope = s.id;
      saveState();
      renderScopes();
    });
    scopesEl.appendChild(btn);
  }
}

renderScopes();

/* ---------------- sidebar: family list ---------------- */

const listEl = $('#familyList');
const searchEl = $('#search');
const noRes = $('#noResults');
const hiddenFamilies = new Set();

const io = new IntersectionObserver(entries => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    io.unobserve(en.target);
    const f = FONTS[+en.target.dataset.idx];
    if (!f) continue;
    registerDefault(f);
    en.target.querySelector('.fname').style.fontFamily = cssName(f.name);
  }
}, { root: listEl, rootMargin: '200px' });

function buildList() {
  const q = searchEl.value.trim().toLowerCase();
  listEl.innerHTML = '';
  let shown = 0;
  for (const [idx, f] of FONTS.entries()) {
    if (hiddenFamilies.has(f.name) || (q && !f.name.toLowerCase().includes(q))) continue;
    shown++;
    const fam = document.createElement('div');
    fam.className = 'fam';
    fam.dataset.idx = idx;
    fam.innerHTML =
      `<div class="row">` +
        `<button class="expand" title="Styles">▸</button>` +
        `<button class="pick fname" style="font-size:1.05rem">${esc(f.name)}</button>` +
        `<span class="cnt">${f.faces.length}</span>` +
      `</div><div class="styles"></div>`;
    fam.querySelector('.pick').addEventListener('click', () => applyFont(activeScope, f.name));
    fam.querySelector('.expand').addEventListener('click', e => {
      e.stopPropagation();
      const st = fam.querySelector('.styles');
      if (!st.childElementCount) {
        f.faces.forEach((fc, i) => {
          const b = document.createElement('button');
          b.textContent = `${fc.style.toLowerCase()} · ${fc.weight}${fc.italic ? ' italic' : ''}`;
          b.title = fc.style + (fc.italic ? ' italic' : '');
          b.addEventListener('click', () => applyFont(activeScope, f.name, i));
          st.appendChild(b);
        });
      }
      fam.classList.toggle('open');
      e.target.textContent = fam.classList.contains('open') ? '▾' : '▸';
    });
    listEl.appendChild(fam);
    io.observe(fam);
  }
  noRes.style.display = shown ? 'none' : 'block';
}

searchEl.addEventListener('input', buildList);

$('#hideSymbols').checked = hideSymbols;
$('#hideSymbols').addEventListener('change', e => {
  hideSymbols = e.target.checked;
  localStorage.setItem('fm.hideSym', hideSymbols ? '1' : '0');
  buildList();
});

buildList();

/* ---------------- buttons ---------------- */

$('#shuffle').addEventListener('click', () => {
  const pool = FONTS.filter(symFiltered);
  for (const s of SCOPES) {
    const f = pool[Math.floor(Math.random() * pool.length)];
    applyFont(s.id, f.name);
  }
});

$('#resetAll').addEventListener('click', () => {
  assignments = {};
  activeScope = 'body';
  saveState();
  renderScopes();
  SCOPES.forEach(s => MAIN.style.removeProperty('--f-' + s.id));
});

function buildCss() {
  const fam = a => a.pinned || a.family;
  const chain = (...vars) =>
    `font-family: var(--${vars[0]}` +
    (vars.length > 1 ? `, var(--${vars.slice(1).join('), var(--')}` : '') +
    ', sans-serif' + ')'.repeat(vars.length) + ';';
  const L = [];
  L.push('/* Font matches — generated by fontmatch */');
  L.push(':root {');
  const any = SCOPES.some(s => assignments[s.id]);
  if (any) {
    for (const s of SCOPES) {
      if (assignments[s.id]) L.push(`  --f-${s.id}: ${cssName(fam(assignments[s.id]))};`);
    }
  } else {
    L.push('  /* no fonts assigned yet */');
  }
  L.push('}');
  L.push('');
  L.push('/* fallback chains — include these so unset scopes inherit sensibly */');
  L.push(`body, p, li, dd, dt { ${chain('f-body', 'f-all')} }`);
  L.push(`h1 { font-family: var(--f-h1, var(--f-heading, var(--f-all, sans-serif))); }`);
  L.push(`h2 { font-family: var(--f-h2, var(--f-heading, var(--f-all, sans-serif))); }`);
  L.push(`h3 { font-family: var(--f-h3, var(--f-heading, var(--f-all, sans-serif))); }`);
  L.push(`h4, h5, h6 { font-family: var(--f-h4, var(--f-heading, var(--f-all, sans-serif))); }`);
  L.push(`small, figcaption, .small { font-family: var(--f-small, var(--f-body, var(--f-all, sans-serif))); }`);
  L.push(`blockquote { font-family: var(--f-quote, var(--f-body, var(--f-all, sans-serif))); }`);
  L.push(`pre, code, kbd, samp { font-family: var(--f-code, var(--f-all, monospace)); }`);
  L.push(`a { font-family: var(--f-link, inherit); }`);
  return L.join('\n');
}

$('#copyCss').addEventListener('click', async () => {
  const css = buildCss();
  try {
    await navigator.clipboard.writeText(css);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = css;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  const b = $('#copyCss');
  const orig = b.textContent;
  b.textContent = '✓ Copied';
  setTimeout(() => { b.textContent = orig; }, 1200);
});

$('#toggleTheme').addEventListener('click', () => {
  const dark = document.documentElement.classList.toggle('dark');
  localStorage.setItem('fm.theme', dark ? 'dark' : 'light');
});

$('#toggleSidebar').addEventListener('click', () => document.body.classList.toggle('closed'));

if (localStorage.getItem('fm.sidebar') === 'closed') document.body.classList.add('closed');
new MutationObserver(() =>
  localStorage.setItem('fm.sidebar', document.body.classList.contains('closed') ? 'open' : 'closed')
).observe(document.body, { attributes: true, attributeFilter: ['class'] });

document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.key === 'f') $('#toggleSidebar').click();
  if (e.key === 'd') $('#toggleTheme').click();
});
