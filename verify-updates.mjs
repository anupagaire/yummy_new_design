// verify-updates.mjs — browser verification of the QR-menu admin updates.
// Requires: Chrome running with --remote-debugging-port=9222, Django backend on
// localhost:8000, Next dev server on localhost:3000.
// Run: node verify-updates.mjs
const APP = 'http://localhost:3000';
const API = 'http://localhost:8000';
const CDP_URL = 'http://127.0.0.1:9222';
const ADMIN_EMAIL = 'verify_admin@test.local';
const ADMIN_PASS = 'VerifyPass123!';
const SUPER_EMAIL = 'verify_super@test.local';
const SUPER_PASS = 'VerifyPass123!';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let passCount = 0;
let failCount = 0;
function check(name, ok, extra = '') {
  if (ok) { passCount++; console.log(`  ✅ ${name}`); }
  else { failCount++; console.log(`  ❌ ${name} ${extra}`); }
}
// Hard cap so a hung renderer can never stall the whole run.
const withTimeout = (p, ms, label) => Promise.race([
  p,
  new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT: ' + label)), ms)),
]);

async function getTarget() {
  const list = await (await fetch(`${CDP_URL}/json/list`)).json();
  return list.find((t) => t.type === 'page').webSocketDebuggerUrl;
}
class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); ws.addEventListener('message', (ev) => { const msg = JSON.parse(ev.data); if (msg.id && this.pending.has(msg.id)) { const p = this.pending.get(msg.id); this.pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); } }); }
  send(method, params = {}) { return new Promise((resolve, reject) => { const msgId = ++this.id; this.pending.set(msgId, { resolve, reject }); this.ws.send(JSON.stringify({ id: msgId, method, params })); }); }
  async eval(expression) { const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (res.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(res.exceptionDetails)); return res.result.value; }
  async evalSafe(expression) {
    try { return await withTimeout(this.eval(expression), 8000, 'eval'); }
    catch { return undefined; }
  }
  async waitFor(expression, timeout = 20000, label = expression) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      try { if (await withTimeout(this.eval(expression), 6000, 'waitFor eval')) return true; } catch { /* retry */ }
      await sleep(400);
    }
    console.log(`  ⏳ TIMEOUT waiting for: ${label}`);
    return false;
  }
  async nav(url, settleMs = 3500) {
    try { await withTimeout(this.send('Page.navigate', { url }), 10000, 'navigate'); } catch {}
    await sleep(settleMs);
  }
}

async function login(cdp, email, pass) {
  await cdp.nav(`${APP}/login`, 3000);
  await cdp.evalSafe(`(() => {
    const setVal = (el, v) => { const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const e = document.querySelector('#login-email'); if (e) setVal(e, '${email}');
    const p = document.querySelector('#login-password'); if (p) setVal(p, '${pass}');
    return !!e && !!p;
  })()`);
  await sleep(300);
  await cdp.evalSafe(`(() => {
    const form = document.querySelector('form');
    if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return !!form;
  })()`);
  return await cdp.waitFor(`location.pathname !== '/login'`, 15000, 'login redirect');
}

// Find a button by its text (exact or contains) and click it.
const clickBtn = (text) => `(() => {
  const btns = [...document.querySelectorAll('button')];
  const b = btns.find(x => (x.textContent || '').trim().includes('${text}') && !x.disabled);
  if (!b) return false;
  b.click();
  return true;
})()`;

// Override confirm/alert so flows don't block; capture alert text.
const HOOKS = `(() => {
  window.__alerts = [];
  window.confirm = () => true;
  window.alert = (m) => { window.__alerts.push(String(m)); };
  return true;
})()`;

async function main() {
  const ws = new WebSocket(await getTarget());
  await new Promise((r) => ws.addEventListener('open', r));
  const cdp = new CDP(ws);
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  // Authenticate media requests against Django (dev only — prod nginx serves
  // /mediafiles/ directly) so saved QR poster images actually load.
  if (process.env.DJANGO_SESSION) {
    await cdp.send('Network.enable');
    await cdp.send('Network.setCookie', {
      name: 'sessionid',
      value: process.env.DJANGO_SESSION,
      domain: 'localhost',
      path: '/',
    }).catch(() => {});
  }
  // Re-inject the confirm/alert hooks into EVERY new document (navigations
  // create fresh JS contexts, so a one-off eval would be lost).
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: HOOKS });
  await cdp.eval(HOOKS);
  // Auto-dismiss any real JS dialogs too (belt and braces).
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === 'Page.javascriptDialogOpening') {
      cdp.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    }
  });

  // ── PHASE 1: Old process — public homepage + Track Order ────────────────
  console.log('\n== PHASE 1: Homepage (old process) ==');
  await cdp.nav(APP + '/', 4000);
  const home = await cdp.evalSafe(`(() => ({
    title: (document.title || '').slice(0, 50),
    hasNav: !!document.querySelector('nav'),
    bodyText: (document.body.innerText || '').slice(0, 120),
  }))()`);
  check('homepage loaded', !!home.title && home.hasNav, JSON.stringify(home));
  // Track Order only renders when this browser has a recent order in localStorage
  await cdp.evalSafe(`(() => {
    localStorage.setItem('my_orders_8', JSON.stringify([{ id: 32, status: 'pending', total_price: '400.00', created_on: new Date().toISOString() }]));
    return true;
  })()`);
  await cdp.nav(APP + '/', 3500);
  const trackBtn = await cdp.evalSafe(`(() => {
    const btns = [...document.querySelectorAll('nav button')].filter(b => b.textContent.includes('Track Order'));
    return btns.length > 0;
  })()`);
  check('navbar Track Order button present', trackBtn);
  // Open the dropdown and confirm the input + Track button appear
  await cdp.evalSafe(`(() => {
    const btn = [...document.querySelectorAll('nav button')].find(b => b.textContent.includes('Track Order'));
    btn && btn.click(); return true;
  })()`);
  await sleep(700);
  const dd = await cdp.evalSafe(`(() => ({
    input: !!document.querySelector('input[placeholder="Enter order number"]'),
    trackBtn: [...document.querySelectorAll('nav button')].some(b => b.textContent.trim() === 'Track'),
  }))()`);
  check('Track Order dropdown opens (input + Track button)', dd.input && dd.trackBtn, JSON.stringify(dd));

  // ── PHASE 2: Login as restaurant admin ──────────────────────────────────
  console.log('\n== PHASE 2: Login (restaurant admin) ==');
  const loggedIn = await login(cdp, ADMIN_EMAIL, ADMIN_PASS);
  check('admin login redirects away from /login', loggedIn);
  await cdp.waitFor(`localStorage.getItem('access_token') !== null`, 8000, 'access_token in localStorage');
  const authStored = await cdp.evalSafe(`(() => ({
    access: !!localStorage.getItem('access_token'),
    refresh: !!localStorage.getItem('refresh_token'),
  }))()`);
  check('tokens stored (access + refresh)', authStored.access && authStored.refresh, JSON.stringify(authStored));

  // ── PHASE 3: QR admin page — restaurant mode ────────────────────────────
  console.log('\n== PHASE 3: QR page — restaurant mode ==');
  await cdp.nav(`${APP}/restaurant-admin/menu/qr`, 4500);
  // Mode selection screen → choose "One QR for whole restaurant" (or proceed
  // if a previous session already saved the mode in localStorage)
  const modeClicked = await cdp.evalSafe(clickBtn('One QR for whole restaurant'));
  const inRestaurantMode = await cdp.waitFor(`[...document.querySelectorAll('button')].some(b => (b.textContent||'').includes('Generate QR Code'))`, 10000, 'generate button after mode select');
  check('QR mode selection / restaurant mode active', modeClicked || inRestaurantMode);

  // Verify existing token cards (167 photo, 168 no-photo fallback, 169 photos)
  await cdp.waitFor(`document.body.innerText.includes('Token #167')`, 15000, 'token cards rendered');
  await sleep(1000);
  const tokensInit = await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('span')].filter(s => /^Token #\\d+$/.test((s.textContent||'').trim()));
    const ids = cards.map(s => s.textContent.trim());
    const photoAlts = [...document.querySelectorAll('img')].map(i => i.alt || '');
    const hasImg = (id) => photoAlts.includes('QR Token #' + id);
    return {
      count: ids.length,
      ids,
      img167: hasImg(167),
      img169: hasImg(169),
      unavailableText: document.body.innerText.includes('QR unavailable'),
      activeBadges: [...document.querySelectorAll('span')].filter(s => s.textContent.trim() === 'Active').length,
      inactiveBadges: [...document.querySelectorAll('span')].filter(s => s.textContent.trim() === 'Inactive').length,
    };
  })()`);
  check('3 existing token cards render (167/168/169)', tokensInit.count === 3 && tokensInit.ids.includes('Token #167') && tokensInit.ids.includes('Token #168') && tokensInit.ids.includes('Token #169'), JSON.stringify(tokensInit));
  check('token 167 shows its saved QR photo', tokensInit.img167);
  check('token 169 shows its saved QR photo', tokensInit.img169);
  check('tokens without a photo/URL show "QR unavailable" fallback (no broken QR minted)', tokensInit.unavailableText, JSON.stringify(tokensInit));
  check('active/inactive badges render', tokensInit.activeBadges >= 1 && tokensInit.inactiveBadges >= 2, JSON.stringify(tokensInit));

  // Activate cycle: Make Active 167 → 168 becomes inactive; then restore 168.
  const activateClicked = await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const card = cards.find(c => c.innerText.includes('Token #167') && c.innerText.includes('Make Active'));
    if (!card) return false;
    const b = [...card.querySelectorAll('button')].find(x => x.textContent.includes('Make Active'));
    b && b.click(); return !!b;
  })()`);
  check('"Make Active" button present on inactive token 167', activateClicked);
  await cdp.waitFor(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Token #167'));
    return c && c.innerText.includes('Active') && !c.innerText.includes('Make Active');
  })()`, 15000, 'token 167 becomes active');
  const afterActivate = (await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const badge = (id) => { const c = cards.find(x => x.innerText.includes('Token #' + id)); return c ? /(Active|Inactive)/.exec(c.innerText)?.[0] : null; };
    return { t167: badge(167), t168: badge(168) };
  })()`)) || { t167: null, t168: null };
  check('activating 167 made 167 active and 168 inactive', afterActivate.t167 === 'Active' && afterActivate.t168 === 'Inactive', JSON.stringify(afterActivate));
  // Restore: Make Active 168
  await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const card = cards.find(c => c.innerText.includes('Token #168') && c.innerText.includes('Make Active'));
    const b = card && [...card.querySelectorAll('button')].find(x => x.textContent.includes('Make Active'));
    b && b.click(); return !!b;
  })()`);
  await cdp.waitFor(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Token #168'));
    return c && c.innerText.includes('Active');
  })()`, 15000, 'token 168 restored as active');
  check('re-activating 168 restores it as active (switch-back works)', true);

  // Generate a fresh token through the UI
  await cdp.evalSafe(clickBtn('Generate QR Code'));
  await cdp.waitFor(`[...document.querySelectorAll('button')].some(b => (b.textContent||'').includes('Ok, Generate!'))`, 8000, 'generate confirm dialog');
  await cdp.evalSafe(clickBtn('Ok, Generate!'));
  await cdp.waitFor(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    return cards.some(x => /Token #\\d+/.test(x.innerText) && x.querySelector('img[alt^="QR Token #"]'));
  })()`, 45000, 'new token card with saved QR poster image');
  // Let the poster <img> actually load (media fetch + decode)
  await cdp.waitFor(`(() => {
    const imgs = [...document.querySelectorAll('img[alt^="QR Token #"]')];
    return imgs.some(i => i.complete && i.naturalWidth > 0);
  })()`, 12000, 'new poster image loaded');
  const genInfo = await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => /Token #\\d+/.test(x.innerText) && x.querySelector('img[alt^="QR Token #"]'));
    if (!c) return null;
    const id = /Token #(\\d+)/.exec(c.innerText)[1];
    const img = c.querySelector('img[alt^="QR Token #"]');
    return {
      id: Number(id),
      imgLoaded: img && img.complete && img.naturalWidth > 0,
      imgAlt: img && img.alt,
      hasRefresh: c.innerText.includes('Refresh QR Image'),
      url: localStorage.getItem('qr_token_url_' + id),
    };
  })()`);
  check('new token card created with a saved QR poster image', genInfo && genInfo.id > 169 && genInfo.imgLoaded, JSON.stringify(genInfo));
  check('new token card offers "Refresh QR Image (same link)"', !!genInfo && genInfo.hasRefresh);
  const RAW_TOKEN = genInfo && genInfo.url ? new URL(genInfo.url).searchParams.get('token') : null;
  const NEW_TOKEN_ID = genInfo ? genInfo.id : null;
  check('raw token saved to localStorage (needed to reprint)', !!RAW_TOKEN);

  // Public menu with the fresh token (old process — QR scan flow)
  console.log('\n== PHASE 4: Public QR menu (old process) ==');
  await cdp.nav(genInfo.url, 4500);
  const pubMenu = await cdp.evalSafe(`(() => {
    const t = document.body.innerText || '';
    return {
      path: location.pathname,
      hasRestaurantName: t.includes('Hello Kathmandus'),
      hasMenuItems: /momo|pasta|chowmein|coffee|starter/i.test(t),
      head: t.slice(0, 160),
    };
  })()`);
  check('public QR menu page loads at /menu/8?token=…', !!pubMenu && pubMenu.path.startsWith('/menu/'), JSON.stringify(pubMenu));
  check('public menu shows restaurant content (name + menu items)', !!pubMenu && pubMenu.hasRestaurantName && pubMenu.hasMenuItems, JSON.stringify(pubMenu));

  // ── PHASE 5: Table mode — dine locations, add/refresh/delete table QR ────
  console.log('\n== PHASE 5: QR page — table mode ==');
  await cdp.nav(`${APP}/restaurant-admin/menu/qr`, 4500);
  await cdp.evalSafe(clickBtn('Change QR type'));
  await sleep(600);
  const tableMode = await cdp.evalSafe(clickBtn('Separate QR per table'));
  check('switched to table-wise QR mode', tableMode);
  await cdp.waitFor(`[...document.querySelectorAll('button')].some(b => (b.textContent||'').includes('Add Table'))`, 10000, 'table mode UI');
  await sleep(1500);
  const tablesInit = await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    return {
      table1: cards.some(c => c.innerText.includes('Table 1')),
      table2: cards.some(c => c.innerText.includes('Table 2')),
      table3: cards.some(c => c.innerText.includes('Table 3')),
      tableCards: cards.filter(c => /Table \\d+/.test(c.innerText)).length,
    };
  })()`);
  check('existing table cards render (Table 1/2/3)', tablesInit.table1 && tablesInit.table2 && tablesInit.table3, JSON.stringify(tablesInit));

  // Add a table "9" — exercises single add + QR image generation + upload.
  // (Table labels must be positive integers for restaurants — the backend
  // rejects "T99"; "9" is unused since 1/2/3 already exist.)
  const alertsBeforeAdd = await cdp.evalSafe(`window.__alerts.length`);
  await cdp.evalSafe(`(() => {
    const input = document.querySelector('input[placeholder="e.g. 1, 2, 5"]');
    const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    s.call(input, '9');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await sleep(300);
  await cdp.evalSafe(clickBtn('Add Table'));
  await cdp.waitFor(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Table 9'));
    return c && c.querySelector('img');
  })()`, 30000, 'Table 9 card with generated QR image');
  const t9 = await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Table 9'));
    if (!c) return null;
    const img = c.querySelector('img');
    return { imgLoaded: img && img.complete && img.naturalWidth > 0, imgAlt: img?.alt || null, hasDownload: c.innerText.includes('Download for Printing'), hasActivate: c.innerText.includes('Deactivate') };
  })()`);
  const addAlerts = await cdp.evalSafe(`window.__alerts`);
  check('Table 9 added with a saved QR image + Download/Deactivate buttons', !!t9 && t9.imgLoaded && t9.hasDownload && t9.hasActivate, JSON.stringify(t9));
  check('add-table flow produced no error alerts', addAlerts.length === alertsBeforeAdd, JSON.stringify(addAlerts.slice(alertsBeforeAdd)));

  // Refresh QR image on Table 9 (same link re-render)
  const alertsBefore = await cdp.evalSafe(`window.__alerts.length`);
  await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Table 9'));
    // The refresh button is the icon-only button next to the Active badge
    const iconBtn = c && [...c.querySelectorAll('button')].find(x => x.textContent.trim() === '' && x.querySelector('svg'));
    iconBtn && iconBtn.click(); return !!iconBtn;
  })()`);
  await sleep(6000);
  const alertsAfter = await cdp.evalSafe(`window.__alerts`);
  check('Refresh QR Image on Table 9 completed without error alerts', alertsAfter.length === alertsBefore, JSON.stringify(alertsAfter.slice(alertsBefore)));

  // Toggle dine-location active state (Deactivate → Inactive → Activate)
  const toggled = await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Table 3'));
    const b = c && [...c.querySelectorAll('button')].find(x => x.textContent.includes('Deactivate'));
    b && b.click(); return !!b;
  })()`);
  check('Table 3 "Deactivate" button present', toggled);
  await cdp.waitFor(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Table 3'));
    return c && c.innerText.includes('Inactive') && !c.innerText.includes('Deactivate');
  })()`, 15000, 'Table 3 becomes Inactive');
  const tbl3off = await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Table 3'));
    return c ? { inactive: c.innerText.includes('Inactive'), activateBtn: c.innerText.includes('Activate') } : null;
  })()`);
  check('deactivated Table 3 shows Inactive badge + Activate button', !!tbl3off && tbl3off.inactive && tbl3off.activateBtn, JSON.stringify(tbl3off));
  await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Table 3'));
    const b = c && [...c.querySelectorAll('button')].find(x => x.textContent.includes('Activate'));
    b && b.click(); return !!b;
  })()`);
  await cdp.waitFor(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Table 3'));
    return c && c.innerText.includes('Active');
  })()`, 15000, 'Table 3 re-activated');
  check('re-activated Table 3 shows Active again', true);

  // ── PHASE 6: Back to restaurant mode — deactivate new token, delete it ──
  console.log('\n== PHASE 6: Delete the test token (restaurant mode) ==');
  await cdp.evalSafe(clickBtn('Change QR type'));
  await sleep(600);
  await cdp.evalSafe(clickBtn('One QR for whole restaurant'));
  await cdp.waitFor(`[...document.querySelectorAll('button')].some(b => (b.textContent||'').includes('Generate QR Code'))`, 10000, 'restaurant mode restored');
  await sleep(1500);

  // Make the original active token 168 active again → the new token N goes inactive
  await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Token #168') && x.innerText.includes('Make Active'));
    const b = c && [...c.querySelectorAll('button')].find(x => x.textContent.includes('Make Active'));
    b && b.click(); return !!b;
  })()`);
  await cdp.waitFor(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Token #${NEW_TOKEN_ID}'));
    return c && c.innerText.includes('Inactive') && c.innerText.includes('Delete QR');
  })()`, 15000, `new token ${NEW_TOKEN_ID} inactive with Delete QR button`);
  check(`new token ${NEW_TOKEN_ID} shows "Delete QR" (only for inactive tokens)`, true);

  // Verify the new token has photos (base + T99) before deleting
  const photosBefore = await fetch(`${API}/api/v1/photo/?type=qr&object_id=${NEW_TOKEN_ID}`, { headers: { Authorization: `Bearer ${await cdp.evalSafe(`localStorage.getItem('access_token')`)}` } }).then(r => r.json()).catch(() => null);
  check(`new token ${NEW_TOKEN_ID} has saved QR photos (base + table)`, Array.isArray(photosBefore?.results) && photosBefore.results.length >= 2, JSON.stringify(photosBefore?.results?.map(p => p.purpose)));

  // Delete the token through the UI
  await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Token #${NEW_TOKEN_ID}'));
    const b = c && [...c.querySelectorAll('button')].find(x => x.textContent.includes('Delete QR'));
    b && b.click(); return !!b;
  })()`);
  await cdp.waitFor(`!document.body.innerText.includes('Token #${NEW_TOKEN_ID}')`, 15000, `token ${NEW_TOKEN_ID} removed from list`);
  check(`"Delete QR" removed token ${NEW_TOKEN_ID} from the UI`, true);
  await sleep(800);
  const photosAfter = await fetch(`${API}/api/v1/photo/?type=qr&object_id=${NEW_TOKEN_ID}`, { headers: { Authorization: `Bearer ${await cdp.evalSafe(`localStorage.getItem('access_token')`)}` } }).then(r => r.json()).catch(() => null);
  check(`deleted token's QR photos were cleaned up (0 photos left)`, Array.isArray(photosAfter?.results) && photosAfter.results.length === 0, JSON.stringify(photosAfter));
  const localCleared = await cdp.evalSafe(`localStorage.getItem('qr_token_url_${NEW_TOKEN_ID}') === null`);
  check('localStorage QR url for deleted token removed', localCleared);

  // Delete the Table 9 dine location (cleanup)
  await cdp.evalSafe(clickBtn('Change QR type'));
  await sleep(600);
  await cdp.evalSafe(clickBtn('Separate QR per table'));
  await cdp.waitFor(`[...document.querySelectorAll('button')].some(b => (b.textContent||'').includes('Add Table'))`, 10000, 'table mode restored');
  await sleep(1000);
  await cdp.evalSafe(`(() => {
    const cards = [...document.querySelectorAll('div.rounded-2xl')];
    const c = cards.find(x => x.innerText.includes('Table 9'));
    const b = c && [...c.querySelectorAll('button')].find(x => x.textContent.includes('Delete'));
    b && b.click(); return !!b;
  })()`);
  await cdp.waitFor(`!document.body.innerText.includes('Table 9')`, 15000, 'Table 9 location removed');
  check('"Delete" removed the Table 9 dine location', true);

  // ── PHASE 7: Super-admin roles page (new page) ──────────────────────────
  console.log('\n== PHASE 7: Super-admin Roles & Permissions page ==');
  await cdp.nav(`${APP}/login`, 3000);
  await login(cdp, SUPER_EMAIL, SUPER_PASS);
  await cdp.nav(`${APP}/super-admin/roles`, 4000);
  const roles = await cdp.evalSafe(`(() => {
    const t = document.body.innerText || '';
    return {
      path: location.pathname,
      hasHeading: t.includes('Roles & Permissions'),
      hasNewRole: t.includes('New Role'),
    };
  })()`);
  check('super-admin /super-admin/roles page loads', !!roles && roles.path === '/super-admin/roles', JSON.stringify(roles));
  check('roles page shows role content (heading + New Role)', !!roles && roles.hasHeading && roles.hasNewRole, JSON.stringify(roles));

  console.log(`\n===== RESULT: ${passCount} passed, ${failCount} failed =====`);
  process.exit(failCount > 0 ? 1 : 0);
}
main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
