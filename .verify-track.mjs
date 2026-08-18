const APP = 'http://localhost:3000';
const CDP_URL = 'http://127.0.0.1:9222';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getTarget() {
  const list = await (await fetch(`${CDP_URL}/json/list`)).json();
  return list.find((t) => t.type === 'page').webSocketDebuggerUrl;
}
class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); ws.addEventListener('message', (ev) => { const msg = JSON.parse(ev.data); if (msg.id && this.pending.has(msg.id)) { const p = this.pending.get(msg.id); this.pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); } }); }
  send(method, params = {}) { return new Promise((resolve, reject) => { const msgId = ++this.id; this.pending.set(msgId, { resolve, reject }); this.ws.send(JSON.stringify({ id: msgId, method, params })); }); }
  async eval(expression) { const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (res.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(res.exceptionDetails)); return res.result.value; }
}

async function main() {
  const ws = new WebSocket(await getTarget());
  await new Promise((r) => ws.addEventListener('open', r));
  const cdp = new CDP(ws);
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable');

  // Inject a recent order so the dropdown shows "Recent orders"
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: APP + '/' }); await sleep(3500);
  await cdp.eval(`(() => {
    localStorage.setItem('my_orders_8', JSON.stringify([{ id: 32, status: 'pending', total_price: '400.00', created_on: new Date().toISOString() }]));
    localStorage.setItem('qr_customer_details', JSON.stringify({ name: 'Test', phone: '+977', email: '' }));
    return true;
  })()`);
  await cdp.send('Page.reload'); await sleep(3000);

  // Desktop: button exists?
  const desktopBtn = await cdp.eval(`(() => {
    const btns = [...document.querySelectorAll('nav button')].filter(b => b.textContent.includes('Track Order'));
    return btns.length ? { count: btns.length, text: btns[0].textContent.trim() } : null;
  })()`);
  console.log('DESKTOP Track Order button:', JSON.stringify(desktopBtn));

  // Click it → dropdown opens with input + recent orders
  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('nav button')].find(b => b.textContent.includes('Track Order'));
    btn && btn.click(); return true;
  })()`);
  await sleep(600);
  const dropdown = await cdp.eval(`(() => {
    const input = document.querySelector('input[placeholder="Enter order number"]');
    const recent = [...document.querySelectorAll('nav button')].find(b => b.textContent.includes('Order #32'));
    return {
      inputPresent: !!input,
      recentOrderShown: !!recent,
      hasTrackBtn: [...document.querySelectorAll('nav button')].some(b => b.textContent.trim() === 'Track'),
    };
  })()`);
  console.log('DESKTOP dropdown:', JSON.stringify(dropdown));

  // Type an order id and submit → should navigate to /track-order/
  await cdp.eval(`(() => {
    const input = document.querySelector('input[placeholder="Enter order number"]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, '32');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const form = input.closest('form');
    form && form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return true;
  })()`);
  await sleep(3000);
  const afterNav = await cdp.eval(`(() => ({ path: location.pathname, title: (document.title || '').slice(0, 40) }))()`);
  console.log('After Track submit → navigated to:', JSON.stringify(afterNav));

  // Mobile: hamburger menu has Track Your Order
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await cdp.send('Page.navigate', { url: APP + '/' }); await sleep(3000);
  await cdp.eval(`(() => {
    localStorage.setItem('my_orders_8', JSON.stringify([{ id: 32, status: 'pending', total_price: '400.00', created_on: new Date().toISOString() }]));
    return true;
  })()`);
  await cdp.send('Page.reload'); await sleep(3000);
  // open hamburger
  await cdp.eval(`(() => { const m = document.querySelector('nav button[aria-label]'); document.querySelectorAll('nav button').forEach(b => { if (b.querySelector('svg') && !b.textContent.trim()) b.click(); }); return true; })()`);
  // fallback: click the menu button (hamburger icon)
  await cdp.eval(`(() => {
    const buttons = [...document.querySelectorAll('nav button')];
    const menu = buttons.find(b => b.innerHTML.includes('lucide-menu') || b.innerHTML.includes('menu'));
    if (menu) menu.click();
    return !!menu;
  })()`);
  await sleep(800);
  const mobile = await cdp.eval(`(() => {
    const heading = [...document.querySelectorAll('nav p')].find(p => p.textContent.includes('Track Your Order'));
    const input = document.querySelector('input[placeholder="Enter order number"]');
    const recent = [...document.querySelectorAll('nav button')].find(b => b.textContent.includes('Order #32'));
    return { heading: !!heading, input: !!input, recent: !!recent };
  })()`);
  console.log('MOBILE menu:', JSON.stringify(mobile));
  process.exit(0);
}
main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
