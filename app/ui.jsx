import { isReadyReply } from '../relay/report-kinds.js';
import { useEffect, useRef, useState } from 'react';
import { HELP, LOW, NARROW, OTHERS, WATCH, hueVars } from './copy.js';

export const Icon = ({ name, size = 20, color, style }) => (
  <span aria-hidden="true" className="ms" style={{ fontSize: size, color, ...style }}>{name}</span>
);

export const Back = ({ onClick, className = '' }) => (
  <button type="button" className={'back ' + className} onClick={onClick} aria-label="Back">
    <Icon name="arrow_back" size={24} />
  </button>
);

export const More = ({ onClick, label = 'More options', className = '' }) => (
  <button type="button" className={'icon-btn ' + className} onClick={onClick} aria-label={label}>
    <Icon name="more_horiz" size={20} />
  </button>
);

/** The primary action, in the hue of what it does. */
export const Cta = ({ hue, plain, children, className = '', style, ...rest }) => (
  <button type="button" className={'cta ' + (plain ? 'plain ' : '') + className} style={{ ...hueVars(hue), ...style }} {...rest}>
    {children}
  </button>
);

export const Ghost = ({ children, ...rest }) => (
  <button type="button" className="ghost" {...rest}>{children}</button>
);

/** Under a list longer than a phone is sent: how many of it are shown, and the next ones. Nothing under a whole one. */
export function Others({ shown, of, onOthers }) {
  if (of <= shown) return null;
  return (
    <div className="others">
      <span className="small tnum">{OTHERS.line(shown, of)}</span>
      <button type="button" className="btn-s" onClick={onOthers}>{OTHERS.next}</button>
    </div>
  );
}

/**
 * A long list, narrowed by one tap: an area of the room, or one of `more` ({ id, label, is(row) }). The chips are there from
 * NARROW_FROM rows and only while there is something to choose between; one whose rows have all gone lets go by itself.
 * Returns [the rows to show, the chips or null].
 */
const NARROW_FROM = 6;
export function TellWhen({ watch }) {
  if (!watch) return null;
  return <button type="button" className="chip" style={{ marginTop: 10 }} aria-pressed={watch.on} onClick={watch.flip}>{watch.on ? WATCH.on : WATCH.ask}</button>;
}

export function useNarrow(rows, more = []) {
  const [by, setBy] = useState(null);
  const areas = [...new Set(rows.map((r) => r.band).filter(Boolean))].sort();
  const all = [
    ...more.filter((x) => rows.some(x.is)),
    ...(areas.length > 1 ? areas.map((band) => ({ id: 'at:' + band, label: band, is: (r) => r.band === band })) : []),
  ];
  const on = rows.length >= NARROW_FROM ? all.find((x) => x.id === by) : undefined;
  const chips = rows.length >= NARROW_FROM && all.length ? (
    <div className="kinds narrow" role="group" aria-label={NARROW.title}>
      <button type="button" className="chip" aria-pressed={!on} onClick={() => setBy(null)}>{NARROW.all}</button>
      {all.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={on === x} onClick={() => setBy(x.id)}>{x.label}</button>)}
    </div>
  ) : null;
  return [on ? rows.filter(on.is) : rows, chips];
}

/** The same, asked for without it showing: a question to the venue, for all this screen says. */
function LowLine({ help, onHelp, onOver }) {
  const [open, setOpen] = useState(false);
  const no = help.unsent && help.unsent !== 'asking';
  const slow = !!help.offAt || !!help.away || !help.reply && Date.now() - (help.since ?? help.at) > 3 * 60_000;
  const [head, sub] = help.unsent ? [no ? LOW.unsent : LOW.asking, no ? LOW.unsentSub : ''] : help.comingAt ? [LOW.seen, LOW.seenSub] : [LOW.sent, slow ? LOW.slowSub : LOW.sentSub];
  return (
    <div className="notice" role="status" style={{ borderColor: 'var(--line)', alignItems: 'flex-start', padding: '13px 14px' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="body">{head}</div>
        {sub ? <div className="small">{sub}</div> : null}
        {open && help.reply ? <div className="body notice-text" style={{ marginTop: 6 }} translate={isReadyReply(help.reply.text) ? undefined : 'no'}>{help.reply.text}</div> : null}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
          {help.reply ? <button type="button" className="away-btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? LOW.hide : LOW.answer}</button> : null}
          {help.unsent ? null : <button type="button" className="away-btn" onClick={onHelp}>{LOW.change}</button>}
          <button type="button" className="away-btn" onClick={onOver}>{LOW.over}</button>
        </div>
      </div>
    </div>
  );
}

/** GET HELP while it is open: asked, or somebody on the way, with the words to change and a way to say it is over. */
export function HelpLine({ help, onHelp, onOver }) {
  if (help.low) return <LowLine help={help} onHelp={onHelp} onOver={onOver} />;
  const on = !!help.comingAt;
  if (help.unsent) {
    const no = help.unsent !== 'asking';
    return (
      <div className="notice help" role="alert">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="body" style={{ color: '#fff', fontWeight: 600 }}>{no ? HELP.unsent : HELP.asking}</div>
          {no ? <div className="small">{help.unsent === 'refused' ? HELP.refusedSub : HELP.unsentSub}</div> : null}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
            <button type="button" className="away-btn" onClick={onOver}>{HELP.ok}</button>
          </div>
        </div>
      </div>
    );
  }
  // Three minutes with no answer: do not let anyone go on waiting for a screen.
  const slow = !on && !help.reply && Date.now() - (help.since ?? help.at) > 3 * 60_000;
  return (
    <div className="notice help" role="status">
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="body" style={{ color: '#fff', fontWeight: 600 }}>{on ? HELP.coming : HELP.waiting}</div>
        <div className="small">{on ? HELP.comingSub : help.offAt ? HELP.news.off : help.away ? HELP.awaySub : slow ? HELP.slowSub : HELP.waitingSub}</div>
        {help.reply ? <div className="body notice-text" style={{ marginTop: 6 }}><span>{HELP.reply}</span> <strong translate={isReadyReply(help.reply.text) ? undefined : 'no'}>{help.reply.text}</strong></div> : null}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
          <button type="button" className="away-btn" onClick={onHelp}>{HELP.change}</button>
          <button type="button" className="away-btn" onClick={onOver}>{HELP.ok}</button>
        </div>
      </div>
    </div>
  );
}

export const Pill = ({ track, artist, hue = 'song' }) => (
  <span className="pill">
    <Icon name="music_note" size={14} color={`var(--${hue})`} />
    <span className="t" translate="no">{track}</span>
    {artist ? <span className="a">{artist}</span> : null}
  </span>
);

/**
 * After the screen changes, the button that changed it is gone and a screen reader is left nowhere: it is put on the new
 * screen's heading, or on what the screen marks with data-head. Not while somebody is typing, and nothing scrolls.
 */
export function focusHead(root) {
  const at = document.activeElement;
  if (!root || (root.contains(at) && ['INPUT', 'TEXTAREA', 'SELECT'].includes(at.tagName)) || at?.closest?.('[aria-modal="true"]')) return;
  const head = root.querySelector('[data-head]') ?? root.querySelector('h1') ?? root.querySelector('.h1');
  if (!head) return;
  if (!head.hasAttribute('tabindex')) head.setAttribute('tabindex', '-1');
  head.focus({ preventScroll: true });
}

/**
 * A sheet over the screen. The screen under it goes inert, focus moves in and
 * is kept in, and Escape or the scrim closes it — as the canvas does.
 */
export function Sheet({ sheet, onClose, screenRef }) {
  const ref = useRef(null);
  const [opener] = useState(() => document.activeElement);   // what was tapped to open it
  useEffect(() => {
    const under = screenRef.current;
    if (under) under.inert = true;
    const focusables = () => [...(ref.current?.querySelectorAll('button, input, textarea, [tabindex]:not([tabindex="-1"])') || [])]
      .filter((el) => !el.disabled && el.offsetParent !== null);
    // An input is typed into at once; a textarea is optional words, so it waits for a tap and the keyboard stays down.
    (ref.current?.querySelector('input:not([type="checkbox"])') || focusables().find((el) => el.tagName !== 'TEXTAREA'))?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const f = focusables();
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      const inside = ref.current?.contains(a);
      if (e.shiftKey && (!inside || a === first)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (!inside || a === last)) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (under) under.inert = false;
    };
  }, [sheet, onClose, screenRef]);
  // Closed, the keyboard and a screen reader are back where they were, if that is still there. A new screen takes them itself.
  useEffect(() => () => { if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true }); }, [opener]);

  return (
    <div className="sheet-wrap">
      <button type="button" className="scrim" onClick={onClose} aria-label="Close" tabIndex={-1} />
      <div ref={ref} className="sheet" role="dialog" aria-modal="true" aria-label={sheet.title}>
        <div className="grip"><span aria-hidden="true" /></div>
        <div className="h2">{sheet.title}</div>
        {sheet.sub ? <div className="small" style={{ marginTop: 5 }}>{sheet.sub}</div> : null}
        {sheet.body ? <div style={{ marginTop: 16 }}>{sheet.body}</div> : null}
        {sheet.rows?.length ? (
          <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column' }}>
            {sheet.rows.map((r) => (
              <button key={r.label} type="button" className="srow" onClick={r.onTap} disabled={r.disabled}>
                <Icon name={r.icon} size={20} color={r.fg} style={{ marginTop: 1 }} />
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                  <span className="body" style={{ color: r.fg }}>{r.label}</span>
                  {r.sub ? <span className="small">{r.sub}</span> : null}
                </span>
              </button>
            ))}
          </div>
        ) : null}
        <Cta plain style={{ height: 52, marginTop: 14 }} onClick={onClose}>{sheet.close || 'Cancel'}</Cta>
      </div>
    </div>
  );
}
