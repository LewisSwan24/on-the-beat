// ON THE BEAT — a page to put the whole app in, for a test that has to tap a button and see what comes of it.
//
// Not a browser and not a test file itself: just as much of a document as React needs to draw into, with no layout, no
// styles and no selection. What a page looks like is for a real browser. The app's own code runs whole, effects and all,
// against a relay the test starts. One page a process, as the app keeps its things in globals.

import { createServer } from 'vite';
import WebSocket from 'ws';

const SVG = 'http://www.w3.org/2000/svg';
const HTML = 'http://www.w3.org/1999/xhtml';

class Target {
  #on = new Map();
  addEventListener(type, fn) { if (!this.#on.has(type)) this.#on.set(type, new Set()); this.#on.get(type).add(fn); }
  removeEventListener(type, fn) { this.#on.get(type)?.delete(fn); }
  dispatchEvent(e) { for (const fn of [...(this.#on.get(e.type) ?? [])]) (fn.handleEvent ?? fn).call(fn.handleEvent ? fn : this, e); return true; }
}

class Node extends Target {
  childNodes = [];
  parentNode = null;
  constructor(type, name, doc) { super(); this.nodeType = type; this.nodeName = name; this.ownerDocument = doc; }
  get firstChild() { return this.childNodes[0] ?? null; }
  get lastChild() { return this.childNodes.at(-1) ?? null; }
  #beside(by) { const all = this.parentNode?.childNodes; return all?.[all.indexOf(this) + by] ?? null; }
  get nextSibling() { return this.#beside(1); }
  get previousSibling() { return this.parentNode?.firstChild === this ? null : this.#beside(-1); }
  get isConnected() { return this.ownerDocument?.contains(this) ?? false; }
  insertBefore(node, before) {
    node.parentNode?.removeChild(node);
    const at = before ? this.childNodes.indexOf(before) : this.childNodes.length;
    if (at < 0) throw new Error('insertBefore: not a child of this');
    this.childNodes.splice(at, 0, node);
    node.parentNode = this;
    return node;
  }
  appendChild(node) { return this.insertBefore(node, null); }
  removeChild(node) {
    const at = this.childNodes.indexOf(node);
    if (at < 0) throw new Error('removeChild: not a child of this');
    this.childNodes.splice(at, 1);
    node.parentNode = null;
    return node;
  }
  contains(node) { for (let n = node; n; n = n.parentNode) if (n === this) return true; return false; }
  get textContent() { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(text) {
    if (this.nodeType === 3) { this.nodeValue = text; return; }
    for (const n of [...this.childNodes]) this.removeChild(n);
    if (text !== '') this.appendChild(this.ownerDocument.createTextNode(String(text)));
  }
}

// One simple selector: a tag, a class, attributes, and :not() of one of those. A list of them is split at its commas.
function fits(el, one) {
  const not = [...one.matchAll(/:not\(([^)]+)\)/g)].map((m) => m[1]);
  if (not.some((n) => fits(el, n))) return false;
  const rest = one.replace(/:not\([^)]+\)/g, '');
  const tag = /^[a-z][\w-]*/i.exec(rest)?.[0];
  if (tag && el.tagName.toLowerCase() !== tag.toLowerCase()) return false;
  if ([...rest.matchAll(/\.([\w-]+)/g)].some((m) => !(el.getAttribute('class') ?? '').split(/\s+/).includes(m[1]))) return false;
  return [...rest.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, name, value]) => el.hasAttribute(name) && (value === undefined || el.getAttribute(name) === value));
}

class Element extends Node {
  #attributes = new Map();
  constructor(name, ns, doc) {
    super(1, ns === HTML ? name.toUpperCase() : name, doc);
    this.tagName = this.nodeName;
    this.namespaceURI = ns;
    this.style = { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } };
    this.dataset = {};
  }
  get className() { return this.getAttribute('class') ?? ''; }
  set className(v) { this.setAttribute('class', v); }
  get classList() {
    const all = () => new Set(this.className.split(/\s+/).filter(Boolean));
    const put = (s) => { this.className = [...s].join(' '); };
    return { add: (c) => put(all().add(c)), remove: (c) => { const s = all(); s.delete(c); put(s); }, contains: (c) => all().has(c),
      toggle: (c, on = !all().has(c)) => { const s = all(); if (on) s.add(c); else s.delete(c); put(s); return on; } };
  }
  setAttribute(k, v) { this.#attributes.set(k, String(v)); }
  getAttribute(k) { return this.#attributes.get(k) ?? null; }
  hasAttribute(k) { return this.#attributes.has(k); }
  removeAttribute(k) { this.#attributes.delete(k); }
  get options() { return this.tagName === 'SELECT' ? this.querySelectorAll('option') : undefined; }
  querySelectorAll(list) {
    const wanted = list.split(',').map((x) => x.trim());
    const found = [];
    const walk = (n) => { for (const c of n.childNodes) if (c.nodeType === 1) { if (wanted.some((w) => fits(c, w))) found.push(c); walk(c); } };
    walk(this);
    return found;
  }
  querySelector(list) { return this.querySelectorAll(list)[0] ?? null; }
  focus() { this.ownerDocument.activeElement = this; }
  blur() { this.ownerDocument.activeElement = this.ownerDocument.body; }
  scrollIntoView() {}
  scrollTo() {}
  setPointerCapture() {}
  select() {}
  getBoundingClientRect() { return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  getContext() { return null; }
  play() { return Promise.resolve(); }
  pause() {}
}

class Document extends Element {
  constructor() {
    super('#document', HTML, null);
    this.nodeType = 9;
    this.ownerDocument = null;
    this.visibilityState = 'visible';
    this.title = '';
    this.documentElement = this.createElement('html');
    this.body = this.createElement('body');
    this.activeElement = this.body;
    this.appendChild(this.documentElement).appendChild(this.body);
  }
  createElement(name) { return new Element(name, HTML, this); }
  createElementNS(ns, name) { return new Element(name, ns, this); }
  createTextNode(text) { const n = new Node(3, '#text', this); n.nodeValue = String(text); return n; }
  createComment(text) { const n = new Node(8, '#comment', this); n.nodeValue = String(text); return n; }
  getElementById(id) { return this.querySelector('[id="' + id + '"]'); }
}

const box = () => {
  const kept = new Map();
  return new Proxy({
    getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => { kept.set(k, String(v)); }, removeItem: (k) => { kept.delete(k); }, clear: () => kept.clear(),
  }, { ownKeys: () => [...kept.keys()], getOwnPropertyDescriptor: (_t, k) => (kept.has(k) ? { value: kept.get(k), enumerable: true, configurable: true } : undefined) });
};

const give = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
const tick = (ms = 0) => new Promise((r) => { setTimeout(r, ms); });

/**
 * A page at `path` of the relay on `port`: `open(file, name)` draws a component into it. `p.jump(ms)` moves the clock of this
 * whole process on and lets whatever the page does every ten seconds or more run once, as if it had been left alone that long.
 */
export async function openPage({ port, path = '/' }) {
  const document = new Document();
  const origin = 'http://127.0.0.1:' + port;
  const url = new URL(path, origin);
  const p = { document, ahead: 0, sockets: [], signal: true, lag: 0, errors: [] };

  const RealDate = Date;
  give('Date', class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + p.ahead); }
    static now() { return RealDate.now() + p.ahead; }
  });
  const slow = new Map();
  const every = globalThis.setInterval;
  const never = globalThis.clearInterval;
  give('setInterval', (fn, ms, ...a) => { const t = every(fn, ms, ...a); if (ms >= 10_000) slow.set(t, fn); return t; });
  give('clearInterval', (t) => { slow.delete(t); never(t); });

  const win = new Target();
  for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent']) give(k, win[k].bind(win));
  give('window', globalThis);
  give('document', document);
  give('HTMLElement', Element);
  give('HTMLIFrameElement', class {});
  give('location', { href: url.href, origin, host: url.host, protocol: url.protocol, pathname: url.pathname, search: url.search, hash: '', reload() { p.reloaded = true; }, replace() {} });
  give('history', { state: null, pushState(s) { this.state = s; }, replaceState(s) { this.state = s; }, back() {} });
  give('localStorage', box());
  give('sessionStorage', box());
  give('navigator', { userAgent: 'a test', language: 'en', languages: ['en'], platform: '', maxTouchPoints: 0, vibrate: () => true, onLine: true });
  give('isSecureContext', false);
  give('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  give('requestAnimationFrame', (fn) => setTimeout(() => fn(Date.now()), 0));
  give('cancelAnimationFrame', (t) => clearTimeout(t));
  give('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  give('getSelection', () => null);
  give('getComputedStyle', () => ({ getPropertyValue: () => '' }));
  // The page's socket and its reads go to the relay, or nowhere while it has no signal.
  give('WebSocket', class extends WebSocket {
    constructor(at) { super(p.signal ? at : 'ws://127.0.0.1:1/'); this.on('error', () => {}); p.sockets.push(this); }
    // `p.lag`: what the page sends takes this long to go, in order; on a line that drops meanwhile it never does.
    // `p.deaf`: its questions get no answer, so it never knows that what it sent has arrived.
    send(data) { if (p.deaf && data === '{"t":"ping"}') return; if (p.lag) setTimeout(() => { if (this.readyState === 1) super.send(data); }, p.lag); else super.send(data); }
  });
  const reach = globalThis.fetch;
  give('fetch', (at, o) => (p.signal ? reach(new URL(at, origin), o) : Promise.reject(new TypeError('no signal'))));

  const vite = await createServer({ root: new URL('..', import.meta.url).pathname.replace(/^\/([A-Z]:)/i, '$1'), server: { middlewareMode: true, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  const root = document.body.appendChild(document.createElement('div'));
  root.setAttribute('id', 'root');
  let drawn = null;

  p.load = (file) => vite.ssrLoadModule(file);
  p.open = async (file, name = 'default', props) => {
    const [{ createRoot }, { createElement }] = await Promise.all([import('react-dom/client'), import('react')]);
    const C = (await vite.ssrLoadModule(file))[name];
    drawn?.unmount();
    drawn = createRoot(root, { onUncaughtError: (e) => { p.errors.push(e); } });
    drawn.render(createElement(C, props?.(createElement)));
    await tick(20);
  };
  // `names: false` leaves out what is marked as not to be translated.
  const read = (n, names = true) => (!names && n.nodeType === 1 && n.getAttribute('translate') === 'no' ? '' : n.nodeType === 3 ? n.nodeValue : n.nodeType !== 1 || (n.hasAttribute('aria-hidden') && n.getAttribute('aria-hidden') !== 'false') ? '' : n.childNodes.map((c) => read(c, names)).join(['SPAN', 'B', 'I', 'EM', 'STRONG'].includes(n.tagName) ? '' : ' '));
  /** What an element says, without what is hidden from a screen reader. `text` is the whole page's. */
  p.said = (el, { names = true } = {}) => read(el, names).replace(/\s+/g, ' ').trim();
  p.text = (o) => p.said(root, o);
  const props = (el) => el[Object.keys(el).find((k) => k.startsWith('__reactProps$'))] ?? {};
  const nameOf = (el) => (el.getAttribute('aria-label') ?? el.textContent).trim();
  /** The button, link or switch with this name: a string is a part of it, letters in any case. */
  p.button = (name) => root.querySelectorAll('button, a, [role="button"], [role="switch"], [role="checkbox"]').find((el) => (name instanceof RegExp ? name.test(nameOf(el)) : nameOf(el).toLowerCase().includes(name.toLowerCase())));
  p.until = async (what, ms = 4000) => {
    const test = typeof what === 'function' ? what : () => (what instanceof RegExp ? what.test(p.text()) : p.text().includes(what));
    for (const end = RealDate.now() + ms; ;) {
      if (p.errors.length) throw p.errors[0];
      const got = test();
      if (got) return got;
      if (RealDate.now() > end) throw new Error('timed out waiting for ' + String(what).slice(0, 60) + '; the page says: ' + p.text().slice(-500));
      await tick(15);
    }
  };
  const fire = async (el, kind, more = {}) => {
    let on = true;
    const e = { type: kind, target: el, bubbles: true, preventDefault() {}, stopPropagation() { on = false; }, persist() {}, nativeEvent: {}, ...more };
    const handler = 'on' + kind[0].toUpperCase() + kind.slice(1);
    const up = [];
    for (let n = el; n; n = n.parentNode) if (n.nodeType === 1) up.push(n);
    for (const n of [...up].reverse()) if (on) props(n)[handler + 'Capture']?.({ ...e, currentTarget: n });
    for (const n of up) if (on) props(n)[handler]?.({ ...e, currentTarget: n });
    await tick(20);
  };
  p.tap = async (name) => {
    const find = () => { const el = typeof name === 'object' && !(name instanceof RegExp) ? name : p.button(name); return el && !props(el).disabled ? el : null; };
    const el = await p.until(find).catch((e) => { throw new Error('no button to tap called ' + name + ': ' + e.message); });
    await fire(el, 'click');
    // As a browser does: a button that submits sends the form it is in.
    if (el.getAttribute('type') !== 'submit') return;
    for (let n = el.parentNode; n; n = n.parentNode) if (n.tagName === 'FORM') { await fire(n, 'submit'); return; }
  };
  p.type = async (el, value) => { el.value = value; await fire(el, 'change'); };
  p.all = (selector) => root.querySelectorAll(selector);
  p.jump = async (ms) => { p.ahead += ms; for (const fn of [...slow.values()]) fn(); await tick(40); };
  p.see = async (on) => { document.visibilityState = on ? 'visible' : 'hidden'; document.dispatchEvent({ type: 'visibilitychange' }); await tick(20); };
  p.reach = async (on) => { p.signal = on; if (!on) for (const s of p.sockets) s.terminate(); else win.dispatchEvent({ type: 'online' }); await tick(20); };
  p.close = async () => { drawn?.unmount(); await tick(20); for (const s of p.sockets) s.terminate(); await vite.close(); };
  return p;
}
