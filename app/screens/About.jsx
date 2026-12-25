// Two pages from the menu: ABOUT ME, the one form of what the people you match with can know of you, and HOW I LIKE TO
// MEET, what the relay goes by when it picks a time and a place.
import { ABOUT, MEETING, SETTINGS } from '../copy.js';
import { Back } from '../ui.jsx';
import { AboutForm } from './Plan.jsx';
import { Toggle } from './Settings.jsx';

function Page({ title, sub, onBack, children }) {
  return (
    <div className="scr">
      <Back onClick={onBack} />
      <h1 className="h1" style={{ margin: '6px 0 4px' }}>{title}</h1>
      <span className="small" style={{ marginBottom: 10 }}>{sub}</span>
      <div className="scroll" style={{ gap: 0, paddingBottom: 26 }}>{children}</div>
    </div>
  );
}

export const About = ({ onBack, ...form }) => <Page title={ABOUT.title} sub={ABOUT.sub} onBack={onBack}><AboutForm {...form} /></Page>;

/** `rows` is [{ id, on, none, onFlip }]: `none` is that this venue has nothing to go by yet, said once it is on. */
export function HowMeet({ rows, onBack }) {
  return (
    <Page title={MEETING.title} sub={MEETING.sub} onBack={onBack}>
      {rows.map((r) => <Toggle key={r.id} title={SETTINGS[r.id]} sub={r.on && r.none ? SETTINGS[r.id + 'None'] : SETTINGS[r.id + 'Sub']} on={r.on} onFlip={r.onFlip} />)}
    </Page>
  );
}
