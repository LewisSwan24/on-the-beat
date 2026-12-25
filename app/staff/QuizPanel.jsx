import { useEffect, useRef, useState } from 'react';
import { FACT_MAX, OPTION_MAX, QUIZ_DEAL, QUIZ_MAX, QUIZ_WRITTEN_MIN, Q_MAX } from '../../relay/quiz-size.js';

// What is being written stays in this tab through a reload: ten questions are an hour's work. It goes with the tab.
const KEPT = 'otb:staff-quiz:';
const read = (key) => { try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; } };
const keep = (key, x) => { try { if (x) sessionStorage.setItem(key, JSON.stringify(x)); else sessionStorage.removeItem(key); } catch { /* no storage: only this page holds it */ } };
const isQuestion = (x) => typeof x?.q === 'string' && typeof x.fact === 'string' && Array.isArray(x.options) && x.options.length === 4 && x.options.every((o) => typeof o === 'string') && Number.isInteger(x.answer);

const EMPTY = { q: '', options: ['', '', '', ''], answer: 0, fact: '' };

/** Whether a question can be added as it stands: words, four options that differ. */
const ready = (x) => x.q.trim() && x.options.every((o) => o.trim()) && new Set(x.options.map((o) => o.trim().toLowerCase())).size === 4;

/**
 * LET'S GUESS written by the venue, where its show came with no questions. The list is worked on here and goes to the phones
 * whole, since a changed quiz starts everybody again. `kept` is what the relay holds.
 */
export function QuizPanel({ kept, venue, onSet }) {
  const key = KEPT + venue;
  const [saved] = useState(() => { const x = read(key); return Array.isArray(x?.list) && x.list.every(isQuestion) && isQuestion(x.draft) ? x : null; });
  const [list, setList] = useState(saved?.list ?? kept);
  const [draft, setDraft] = useState(saved?.draft ?? EMPTY);
  const [at, setAt] = useState(Number.isInteger(saved?.at) ? saved.at : -1);   // the question being changed, or -1 for a new one
  const from = useRef(saved ? saved.from : null);   // the relay's list this one was begun on
  const [sure, setSure] = useState(false);
  const keptText = JSON.stringify(kept);
  useEffect(() => {
    // A new list from the relay takes the place of the one here, except the first time over work a reload interrupted.
    const mine = from.current === keptText;
    from.current = keptText;
    if (mine) return;
    setList(JSON.parse(keptText));
    setAt(-1);
    setSure(false);
  }, [keptText]);
  const changed = JSON.stringify(list) !== keptText;
  const writing = JSON.stringify(draft) !== JSON.stringify(EMPTY);
  useEffect(() => { keep(key, changed || writing ? { list, draft, at, from: keptText } : null); }, [key, list, draft, at, changed, writing, keptText]);
  const option = (i, v) => setDraft({ ...draft, options: draft.options.map((o, n) => (n === i ? v.slice(0, OPTION_MAX) : o)) });
  const add = (e) => {
    e.preventDefault();
    if (!ready(draft) || (at < 0 && list.length >= QUIZ_MAX)) return;
    const x = { q: draft.q.trim(), options: draft.options.map((o) => o.trim()), answer: draft.answer, fact: draft.fact.trim() };
    setList(at < 0 ? [...list, x] : list.map((y, n) => (n === at ? x : y)));
    stop();
  };
  const stop = () => { setAt(-1); setDraft(EMPTY); };
  const change = (i) => { setSure(false); setAt(i); setDraft({ ...EMPTY, ...list[i], fact: list[i].fact ?? '' }); };
  const drop = (i) => { setList(list.filter((_, n) => n !== i)); if (i === at) stop(); else if (i < at) setAt(at - 1); };
  return (
    <section className="staff-opener staff-quiz" aria-label="Quiz">
      <div className="label">Quiz for LET’S GUESS</div>
      <p className="small">{'This show came with no questions, so the card is off. Write ' + QUIZ_WRITTEN_MIN + ' or more and it opens. Each person is asked ' + QUIZ_DEAL + ' of them, in their own order.'}</p>
      {list.length ? (
        <ol className="staff-questions">
          {list.map((x, i) => (
            <li key={i + x.q}>
              <span className="body" translate="no">{x.q}</span>
              <span className="small" translate="no">{x.options.map((o, n) => (n === x.answer ? '✓ ' : '') + o).join(' · ')}</span>
              {/* One at a time: a question half written is not thrown away for another. */}
              <button type="button" className="btn-s" aria-pressed={at === i} disabled={writing && at !== i} onClick={() => (at === i ? stop() : change(i))}>CHANGE</button>
              <button type="button" className="btn-s" onClick={() => drop(i)}>REMOVE</button>
            </li>
          ))}
        </ol>
      ) : null}
      <form className="staff-form" onSubmit={add}>
        <input className="staff-input" value={draft.q} maxLength={Q_MAX} onChange={(e) => setDraft({ ...draft, q: e.target.value })} placeholder="A question you are sure of" aria-label="The question" autoComplete="off" />
        {draft.options.map((o, i) => (
          <div key={i} className="staff-option">
            <input type="radio" name="quiz-right" checked={draft.answer === i} onChange={() => setDraft({ ...draft, answer: i })} aria-label={'Option ' + (i + 1) + ' is the right one'} />
            <input className="staff-input" value={o} onChange={(e) => option(i, e.target.value)} placeholder={'Option ' + (i + 1)} aria-label={'Option ' + (i + 1)} autoComplete="off" />
          </div>
        ))}
        <input className="staff-input" value={draft.fact} maxLength={FACT_MAX} onChange={(e) => setDraft({ ...draft, fact: e.target.value })} placeholder="One line shown after the answer (optional)" aria-label="A line shown after the answer" autoComplete="off" />
        <button type="submit" className="btn-s" disabled={!ready(draft) || (at < 0 && list.length >= QUIZ_MAX)}>{at < 0 ? 'ADD THE QUESTION' : 'SAVE THE QUESTION'}</button>
        {at >= 0 ? <button type="button" className="btn-s" onClick={stop}>LEAVE IT AS IT WAS</button> : null}
      </form>
      {changed ? (
        <div className="staff-line">
          {list.length && list.length < QUIZ_WRITTEN_MIN ? <span className="small">{QUIZ_WRITTEN_MIN - list.length + ' more to go.'}</span>
            : kept.length && !sure ? <button type="button" className="btn-s" onClick={() => setSure(true)}>{list.length ? 'PUT THIS ON THE PHONES' : 'TAKE THE QUIZ OFF'}</button>
              : (
                <>
                  {kept.length ? <span className="small staff-error" role="status">Everyone who has begun loses their answers.</span> : null}
                  <button type="button" className="btn-s" onClick={() => { setSure(false); onSet(list); }}>{list.length ? 'PUT THIS ON THE PHONES' : 'TAKE THE QUIZ OFF'}</button>
                </>
              )}
          <button type="button" className="btn-s" onClick={() => { setSure(false); setList(kept); stop(); }}>UNDO MY CHANGES</button>
        </div>
      ) : kept.length ? <p className="small" role="status">On the phones now.</p> : null}
    </section>
  );
}
