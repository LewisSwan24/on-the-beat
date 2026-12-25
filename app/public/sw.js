// ON THE BEAT — the shell, kept so the app still opens where there is no
// signal. Pages come from the network when it answers and from here when it
// does not. The socket, the shows and the clips are never kept: what the room
// says is only ever the room's to say, live.

// v2: v1 could have kept the staff page as the shell ('/'), since it keeps every page it fetched there.
// v3: the fonts are files of the page's own now (under /assets/, kept below), and v2's shell still asked Google for them.
const SHELL = 'otb-shell-v3';

// A page that has not come in this long, in a room full of phones, is not coming soon: the kept one opens instead.
const SLOW_MS = 4000;

/** The files a page names, and the fonts its styles name, kept beside it: the page alone would open to nothing. */
async function keepWith(c, html) {
  const named = [...new Set(html.match(/\/assets\/[\w.-]+/g) ?? [])];
  await Promise.all(named.map(async (path) => {
    let res = await c.match(path);
    if (!res) {
      res = await fetch(path);
      if (!res.ok) return;
      await c.put(path, res.clone());
    }
    if (path.endsWith('.css')) await keepWith(c, await res.text());
  }));
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then(async (c) => {
    await c.addAll(['/', '/manifest.webmanifest', '/icon-192.png']);
    // The first visit's own files came before this worker did. What cannot be had now is kept when it is next asked for.
    await keepWith(c, await (await c.match('/')).text()).catch(() => {});
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== SHELL).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin === location.origin && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/clip/'))) return;
  // The staff page and the poster are live or nothing, and never the app's shell.
  if (url.origin === location.origin && ['/staff', '/staff/', '/staff.html'].includes(url.pathname)) return;
  if (url.origin === location.origin && (url.pathname === '/poster.html' || /^\/poster(\/|$)/.test(url.pathname))) return;

  // Nothing from another host passes through here: the page asks none, and its policy would refuse one.
  if (url.origin !== location.origin) return;

  // Built assets carry their hash in the name, so a cached one is never stale.
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.open(SHELL).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }

  // Everything else: the network first, the shell when it is not there, or is too slow to wait for.
  const page = e.request.mode === 'navigate';
  const live = fetch(e.request);
  // Kept as it comes in, even after a kept page has opened in its place: a slow network still brings the new one for next time.
  e.waitUntil?.(live.then(async (res) => {
    if (!res.ok || !(page || url.pathname.endsWith('.png') || url.pathname.endsWith('.webmanifest'))) return;
    const copy = res.clone();
    const c = await caches.open(SHELL);
    if (!page) { await c.put(e.request, copy); return; }
    // The page is kept once all it needs is, so that a new one never replaces an old one that still opens.
    await keepWith(c, await copy.clone().text());
    await c.put('/', copy);
  }).catch(() => {}));
  const kept = async () => caches.match(page ? '/' : e.request);
  e.respondWith((async () => {
    const old = page ? await kept().catch(() => null) : null;
    if (!old) return live.catch(async () => (await kept().catch(() => null)) || Response.error());
    return Promise.race([live.catch(() => old), new Promise((ok) => { setTimeout(() => ok(old), SLOW_MS); })]);
  })());
});

// ---------- told while the phone is asleep ----------
// The relay sends one word (relay/calls.js); the sentence is here, in the language the page had. Never a name, a place or a
// card: a lock screen is read by anyone who can see it.

const CALLS = {
  en: {
    loud: 'IMPORTANT from the venue. Open it now.', coming: 'Someone from the venue is on the way to you.', friend: 'The friend you came with is asking for you.', reply: 'The venue team wrote to you.', match: 'You both said yes. Open it to see where to meet.', go: 'It is the time you set to leave.', due: 'It is time to meet.', cant: 'They can’t make it after all.',
    notcoming: 'The venue team is not on the way after all. Open it now.', helped: 'The venue team closed your ask. Ask again if you still need it.',
    silent: 'Your friend has not answered yet. Open it.', friendok: 'Your friend says all is good.',
    moved: 'Where or when you meet has changed.', there: 'They are at the spot, waiting for you.', line: 'They wrote where they are.',
    join: 'Someone asks to join you.', move: 'They ask to move your meeting.', finish: 'They ask to finish.', notice: 'A word from the venue.', someone: 'Someone is here now. You asked to be told.', wave: 'Someone waved at you.',
  },
  zh: {
    loud: '场馆重要通知，请马上打开。', coming: '场馆的工作人员正在过来。', friend: '和你一起来的朋友在找你。', reply: '场馆的工作人员给你发了消息。', match: '你们都同意了。打开看看在哪里见面。', go: '到你设定的离开时间了。', due: '到约好的时间了。', cant: '对方来不了了。',
    notcoming: '场馆的工作人员暂时不过来了，请马上打开。', helped: '场馆的工作人员已结束你的求助。还需要的话，请再发一次。',
    silent: '你的朋友还没有回答，请打开看看。', friendok: '你的朋友说一切都好。',
    moved: '你们见面的时间或地点变了。', there: '对方已经到了，正在等你。', line: '对方写了自己在哪里。',
    join: '有人想加入你们。', move: '对方想改时间或地点。', finish: '对方想结束这次见面。', notice: '场馆有一条通知。', someone: '现在有人了。你要我们告诉你的。', wave: '有人向你挥手。',
  },
  hant: {
    loud: '場館重要通知，請馬上打開。', coming: '場館的工作人員正在過來。', friend: '和你一起來的朋友在找你。', reply: '場館的工作人員給你發了訊息。', match: '你們都同意了。打開看看在哪裡見面。', go: '到你設定的離開時間了。', due: '到約好的時間了。', cant: '對方來不了了。',
    notcoming: '場館的工作人員暫時不過來了，請馬上打開。', helped: '場館的工作人員已結束你的求助。還需要的話，請再發一次。',
    silent: '你的朋友還沒有回答，請打開看看。', friendok: '你的朋友說一切都好。',
    moved: '你們見面的時間或地點變了。', there: '對方已經到了，正在等你。', line: '對方寫了自己在哪裡。',
    join: '有人想加入你們。', move: '對方想改時間或地點。', finish: '對方想結束這次見面。', notice: '場館有一則通知。', someone: '現在有人了。你要我們告訴你的。', wave: '有人向你揮手。',
  },
};

// The same three places as relay/calls.js placeOf(): an everyday word never covers one about somebody's safety.
const NOW = ['coming', 'notcoming', 'helped', 'reply', 'friend', 'silent', 'friendok', 'go'];
const placeOf = (call) => (call === 'loud' ? 'loud' : NOW.includes(call) ? 'now' : 'call');

self.addEventListener('push', (e) => {
  let data = null;
  try { data = e.data ? e.data.json() : null; } catch { data = null; }
  const words = CALLS[['zh', 'hant'].includes(data?.lang) ? data.lang : 'en'];
  const body = Object.hasOwn(words, data?.call) ? words[data.call] : '';
  // Safari takes the permission back from a site whose push shows nothing: every push shows one, and a newer replaces the one in its place.
  e.waitUntil(self.registration.showNotification('On The Beat', { body, tag: 'otb-' + placeOf(data?.call), renotify: true, icon: '/icon-192.png' }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => {
    const page = all.find((c) => !/^\/(staff|poster)/.test(new URL(c.url).pathname));
    return page ? page.focus() : self.clients.openWindow('/');
  }));
});
