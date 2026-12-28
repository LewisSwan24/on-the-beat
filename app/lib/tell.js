// Told while this phone is asleep: asked for by its person, for tonight only.
//
// The browser's push subscription goes to the relay, which keeps it with the night and says one word when something
// waits (relay/calls.js); public/sw.js puts it in the phone's language. Turning it off, leaving, or a new night ends the
// subscription in the browser too, so nothing about this phone is left with a push service once the night is over.

import { useCallback, useEffect, useRef, useState } from 'react';
import { langNow } from '../i18n/index.js';
import { fromB64u, sameKey, startState } from '../staff/notify.js';

const begin = () => startState({
  secure: window.isSecureContext, sw: 'serviceWorker' in navigator, push: 'PushManager' in window,
  standalone: navigator.standalone, permission: window.Notification?.permission,
});

/**
 * `on` is whether this night asked for it (night.state.tell). Returns { state, flip, heard }: state is one of 'off',
 * 'asking', 'on', 'install', 'blocked', 'none', 'refused'; `heard` takes the relay's answers.
 */
export function useTell({ net, live, on, hush, setOn }) {
  const [state, setState] = useState(begin);
  const reg = useRef(null);
  const key = useRef('');
  const wanted = useRef(on);
  const renewed = useRef(false);
  wanted.current = on;
  // The caller's own function, whichever draw it is from: what hangs on it below must not run again for every view.
  const set = useRef(setOn);
  set.current = setOn;

  const offer = useCallback((sub) => {
    net.current?.say('tell', { t: 'tell', sub: sub.toJSON(), hush, lang: langNow() });
  }, [net, hush]);

  // The worker is ready after the page's first load; the key is the relay's, asked for once there is a line to it.
  useEffect(() => {
    if (state === 'none' || state === 'install' || !live) return;
    navigator.serviceWorker.ready.then((r) => { reg.current = r; return settle(); }).catch(() => {});
    net.current?.send({ t: 'tellKey' });
  }, [live]);   // eslint-disable-line react-hooks/exhaustive-deps

  // On since earlier tonight, and its words or its quiet changed: the relay is told again. Off: nothing is left behind.
  const settle = useCallback(async () => {
    const r = reg.current;
    if (!r || !key.current) return;
    let sub = await r.pushManager.getSubscription();
    if (!wanted.current) { await sub?.unsubscribe(); return; }
    if (window.Notification?.permission !== 'granted') { set.current(false); setState(begin()); return; }
    if (sub && !sameKey(sub, key.current)) { await sub.unsubscribe(); sub = null; }
    sub ??= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(key.current) });
    offer(sub);
  }, [offer]);
  const lang = langNow();
  useEffect(() => { settle().catch(() => {}); }, [settle, on, lang]);

  // Whether the app is on the screen: a phone being looked at needs no notification.
  useEffect(() => {
    const say = () => net.current?.say('seen', { t: 'seen', on: document.visibilityState === 'visible' });
    say();
    document.addEventListener('visibilitychange', say);
    return () => document.removeEventListener('visibilitychange', say);
  }, [net, live]);

  const flip = () => {
    if (on) {
      net.current?.forget('tell');
      net.current?.send({ t: 'tell', sub: null });   // sent, not said: with no signal it waits for one
      set.current(false);
      setState('off');
      return;
    }
    if (!reg.current || !key.current) { setState('refused'); return; }
    setState('asking');
    // iOS takes a permission request only from a tap: subscribe() comes before anything is awaited.
    reg.current.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(key.current) })
      .then((sub) => { offer(sub); set.current(true); })
      .catch(() => {
        const p = window.Notification?.permission;
        setState(p === 'denied' ? 'blocked' : p === 'granted' ? 'refused' : 'off');
      });
  };

  const heard = (m) => {
    if (m.t === 'tellKey' && typeof m.key === 'string') { key.current = m.key; settle().catch(() => {}); }
    if (m.t === 'tell' && m.again && wanted.current && !renewed.current) {
      // The push service has let this phone's address go: a new one, once, before saying that they are off.
      renewed.current = true;
      net.current?.forget('tell');
      end().then(settle).catch(() => { set.current(false); setState(begin()); });
      return;
    }
    if (m.t === 'tell') { setState(m.on ? 'on' : begin()); if (!m.on && wanted.current) set.current(false); }
  };

  /** The browser's subscription, if there is one, ended for good: nothing of this phone is left with a push service. */
  const end = async () => {
    try { await (await reg.current?.pushManager.getSubscription())?.unsubscribe(); } catch { /* there was none */ }
  };

  return { state, flip, heard, end };
}
