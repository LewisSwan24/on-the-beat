import { RECENT } from '../copy.js';
import { hhmm } from '../lib/phase.js';
import { Back } from '../ui.jsx';

/** WHAT YOU MISSED: the news this phone showed for a few seconds tonight, newest first. Kept in the page's memory alone. */
export function Recent({ list, onBack }) {
  return (
    <div className="scr">
      <Back onClick={onBack} />
      <h1 className="h1" style={{ margin: '6px 0 4px' }}>{RECENT.title}</h1>
      <span className="small" style={{ marginBottom: 14 }}>{RECENT.page}</span>
      <div className="scroll" style={{ paddingBottom: 26 }}>
        {list.length ? (
          <ul className="recent">
            {[...list].reverse().map((x) => <li key={x.id}><time className="small tnum">{hhmm(x.at)}</time><span className="body">{x.text}</span></li>)}
          </ul>
        ) : <span className="body muted">{RECENT.none}</span>}
      </div>
    </div>
  );
}
