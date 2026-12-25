import { useEffect, useState } from 'react';
import { REHEARSE } from '../copy.js';
import { Back, Cta, Ghost } from '../ui.jsx';
import { Near } from './Hi.jsx';
import { Match } from './Met.jsx';

const NUMBER = 42;
const BACK_AFTER_MS = 2200;   // how long the made-up partner takes to wave back

/** A page of the rehearsal: a title, what is happening, and the way on. */
const Page = ({ title, text, children, onBack }) => (
  <div className="scr tall">
    <Back onClick={onBack} />
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
      <h1 className="h1">{title}</h1>
      {text.map((t) => <span key={t} className="lede">{t}</span>)}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 26 }}>{children}</div>
  </div>
);

/**
 * SAY HI from the wave to the meeting, with a partner this phone makes up: for somebody who would like to know what happens
 * before it happens. It uses the real screens, and nothing in it reaches the relay or anyone's phone.
 */
export function Rehearse({ spot, pick, onHi, onClose }) {
  const [step, setStep] = useState('start');
  const [waved, setWaved] = useState(false);
  const [quietly, setQuietly] = useState(false);
  useEffect(() => {
    if (!waved || step !== 'near') return undefined;
    const t = setTimeout(() => setStep('match'), BACK_AFTER_MS);
    return () => clearTimeout(t);
  }, [waved, step]);
  const nothing = () => {};
  let body;
  if (step === 'start') {
    body = <Page title={REHEARSE.title} text={REHEARSE.intro} onBack={onClose}><Cta hue="hi" onClick={() => setStep('near')}>{REHEARSE.begin}</Cta><Ghost onClick={onClose}>{REHEARSE.close}</Ghost></Page>;
  } else if (step === 'near') {
    body = (
      <Near near={[{ handle: 'practice', band: 'in this room', pick: null, waved, wavedAtYou: false }]} pick={pick} quietly={quietly} onQuietly={setQuietly}
        onBack={onClose} onWave={() => setWaved(true)} onTakeBack={() => setWaved(false)} onMore={nothing} />
    );
  } else if (step === 'match') {
    body = <Match match={{ id: 'practice', intent: 'hi', name: REHEARSE.partner, spot, pick: null, yourPick: pick || '–' }} number={NUMBER} held onMyWay={() => setStep('find')} onNotThis={() => setStep('no')} onPick={nothing} />;
  } else if (step === 'find') {
    body = <Page title={REHEARSE.find} text={REHEARSE.findSub} onBack={onClose}><Cta hue="hi" onClick={() => setStep('done')}>WE FOUND EACH OTHER</Cta></Page>;
  } else {
    body = <Page title={step === 'no' ? REHEARSE.no : REHEARSE.done} text={step === 'no' ? REHEARSE.noSub : REHEARSE.doneSub} onBack={onClose}><Cta hue="hi" onClick={onHi}>{REHEARSE.real}</Cta><Ghost onClick={onClose}>{REHEARSE.close}</Ghost></Page>;
  }
  return (
    <>
      <div className="practising" role="note">{REHEARSE.banner}</div>
      {body}
    </>
  );
}
