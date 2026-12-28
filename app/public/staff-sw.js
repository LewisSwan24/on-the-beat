// ON THE BEAT — the staff page's service worker (docs/superpowers/specs/2026-09-29-staff-push-design.md §1). It
// shows a new report's notification and opens the page when one is tapped. It keeps nothing, so there is no fetch
// handler: the staff page is live or nothing.

const TAG = 'otb-reports';

self.addEventListener('install', () => { self.skipWaiting(); });

// In the language the page was read in on this device (the relay says which); English when it says none.
const WORDS = {
  en: {
    report: 'New report', test: 'Test alert', ready: 'This device is ready for tonight.', help: 'Someone needs help', where: 'Tap to see where they are',
    urgent: 'A report that cannot wait', it: 'Tap to see it', list: 'Tap to see the list', open: (n) => (n === 1 ? '1 open — tap to see it' : n + ' open — tap to see them'),
  },
  zh: {
    report: '新举报', test: '测试提醒', ready: '这台设备今晚可以用了。', help: '有人求助', where: '点一下看人在哪里',
    urgent: '有一条举报不能等', it: '点一下查看', list: '点一下看列表', open: (n) => n + ' 条未处理，点一下查看',
  },
  hant: {
    report: '新舉報', test: '測試提醒', ready: '這台裝置今晚可以用了。', help: '有人求助', where: '點一下看人在哪裡',
    urgent: '有一條舉報不能等', it: '點一下查看', list: '點一下看列表', open: (n) => n + ' 條未處理，點一下查看',
  },
};

/** New report · <venue>, and how many are open. What cannot be read still says New report. */
function noticeOf(data) {
  const w = WORDS[data && ['zh', 'hant'].includes(data.lang) ? data.lang : 'en'];
  const venue = data && typeof data.venue === 'string' ? data.venue.slice(0, 80) : '';
  const say = (title, body) => ({ title: venue ? title + ' · ' + venue : title, body });
  const open = data && Number.isInteger(data.open) && data.open > 0 ? data.open : 0;
  if (data && data.test === true) return say(w.test, w.ready);
  if (data && Number.isInteger(data.help) && data.help > 0) return say(w.help, w.where);
  if (data && data.urgent === true) return say(w.urgent, w.it);
  return say(w.report, open ? w.open(open) : w.list);
}

self.addEventListener('push', (e) => {
  let data = null;
  try {
    data = e.data ? e.data.json() : null;
  } catch {
    data = null;
  }
  const { title, body } = noticeOf(data);
  // Safari takes the permission back from a site whose push shows nothing: every push shows one. A test stands beside a real one,
  // never in its place.
  e.waitUntil(self.registration.showNotification(title, { body, tag: data?.test === true ? TAG + '-test' : TAG, renotify: true, icon: '/icon-192.png', data: { url: '/staff' } }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((all) => {
    const page = all.find((c) => new URL(c.url).pathname.startsWith('/staff'));
    return page ? page.focus() : self.clients.openWindow('/staff');
  }));
});
