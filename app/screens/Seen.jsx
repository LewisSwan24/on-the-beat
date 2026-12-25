import { HUE, PICKED, PRONOUN, SEEN, UNCLIP, hueVars, whoIs } from '../copy.js';
import { PRONOUNS, TONGUES, WAYS } from '../../relay/ways.js';
import { seenNow } from '../lib/seen.js';
import { scoreText } from '../lib/guess.js';
import { Back, Cta, Pill } from '../ui.jsx';

/** WHAT OTHERS SEE: this person as a stranger's phone shows them now, list by list, and what the people they met see. */
export function Seen({ view, ways = [], pronoun = null, tongues = [], onBack, onNotNow, onDropPick, onUnclip }) {
  const me = view.me;
  const rows = seenNow(view);
  // Their own row, in the words another phone uses for it.
  const who = whoIs({ band: me?.band, two: !!me?.duo?.here });
  const looking = (view.matches ?? []).some((m) => !m.finishedAt && !m.foundAt);
  return (
    <div className="scr">
      <Back onClick={onBack} />
      <h1 className="h1" style={{ margin: '6px 0 4px' }}>{SEEN.title}</h1>
      <span className="small" style={{ marginBottom: 14 }}>{SEEN.sub}</span>
      <div className="scroll" style={{ paddingBottom: 26 }}>
        {rows.length ? rows.map((r) => (
          <section key={r.card} className="seen" style={hueVars(r.card)} aria-label={HUE[r.card].label}>
            <span className="micro" style={{ color: 'var(--c)' }}>{HUE[r.card].label}</span>
            <span className="body">{who}</span>
            {r.pick ? <Pill track={r.pick} /> : null}
            {r.pick && r.card === 'song' ? <button type="button" className="btn-s" style={{ alignSelf: 'flex-start' }} onClick={onDropPick}>{PICKED.drop}</button> : null}
            {r.clip ? <span className="small">{r.clip === 'photo' ? SEEN.photo : SEEN.clip}</span> : null}
            {r.clip ? <button type="button" className="btn-s" style={{ alignSelf: 'flex-start' }} onClick={onUnclip}>{UNCLIP.open}</button> : null}
            {r.score ? <span className="small">{scoreText(r.score)}</span> : null}
          </section>
        )) : (
          <section className="seen"><span className="h2">{SEEN.nobody}</span><span className="small">{me?.invisible ? SEEN.off : SEEN.noCard}</span></section>
        )}
        <section className="seen">
          <span className="h2">{SEEN.met}</span>
          <span className="small">{SEEN.metName}</span>
          {PRONOUNS[pronoun] ? <span className="small"><span>{PRONOUN.title}</span> · <span>{PRONOUNS[pronoun]}</span></span> : null}
          {looking && me?.look ? <span className="small"><span>{SEEN.look}</span> <strong translate="no">{me.look}</strong></span> : null}
          {ways.length ? <span className="small"><span>{SEEN.ways}</span> {ways.map((k, i) => <span key={k}>{i ? ' · ' : ''}<span>{WAYS[k]}</span></span>)}</span> : null}
          {tongues.length ? <span className="small"><span>{SEEN.tongues}</span> <span translate="no">{tongues.map((k) => TONGUES[k]).join(' · ')}</span></span> : null}
          <span className="small">{SEEN.contact}</span>
        </section>
        <section className="seen">
          <span className="h2">{SEEN.never}</span>
          <span className="small">{SEEN.neverList}</span>
        </section>
        {me && !me.invisible ? <Cta plain onClick={onNotNow}>{SEEN.hide}</Cta> : null}
      </div>
    </div>
  );
}
