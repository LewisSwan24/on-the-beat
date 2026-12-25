import { useEffect, useRef } from 'react';
import { LOUD } from '../copy.js';
import { isReady, noticeText } from '../lib/notices.js';
import { hhmm } from '../lib/phase.js';

/** An important notice from the venue: the whole screen, over anything, until this person says they have read it. */
export function Loud({ notice, onSeen }) {
  const seen = useRef(null);
  useEffect(() => { seen.current?.focus(); }, [notice.at]);
  const words = noticeText(notice);
  return (
    <div className="loud" role="alertdialog" aria-modal="true" aria-labelledby="loud-from" aria-describedby="loud-words">
      <span id="loud-from" className="label">{LOUD.from} · <span className="tnum">{hhmm(notice.at)}</span></span>
      <span id="loud-words" className="said" translate={isReady(words) ? undefined : 'no'}>{words}</span>
      <button ref={seen} type="button" onClick={onSeen}>{LOUD.seen}</button>
    </div>
  );
}
