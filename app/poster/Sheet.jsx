import { useMemo } from 'react';
import { SHEET } from '../copy.js';
import { lineIn } from '../i18n/index.js';
import { qrMatrix, qrPath } from '../lib/qr.js';

const CARDS = 10;   // two across and five down, 91 by 55 mm, near enough a business card

/** A line in English, and under it the same in Chinese: paper cannot be asked for another language. */
const Both = ({ as: As = 'p', className, children }) => (
  <As className={className}><span translate="no" lang="en">{children}</span><span translate="no" lang="zh-Hans" className="szh">{lineIn('zh', children)}</span></As>
);

/**
 * A page of A4 for a wall: 'join', by the doors; 'band', where wristbands are lent; 'cards', ten to cut out and hand over; or 'help', for the inside of a toilet door, where the code opens the app at
 * asking the venue's team to come. Nothing live is on it, so a printed one stays true all night. 'help' is only for a
 * venue whose team reads the app.
 */
export function Sheet({ kind, show, origin }) {
  const s = SHEET[kind];
  const at = origin + '/?v=' + encodeURIComponent(show.id) + (kind === 'help' ? '&do=help' : '');
  const qr = useMemo(() => qrMatrix(at), [at]);
  if (kind === 'help' && !show.team) return <main className="sheet"><Both className="slede">{SHEET.noTeam}</Both></main>;
  const box = qr ? qr.size + 8 : 0;
  const code = qr ? (
    <svg className="sqr" viewBox={`0 0 ${box} ${box}`} shapeRendering="crispEdges" role="img" aria-label={'QR code for ' + at}>
      <rect width={box} height={box} fill="#fff" />
      <path d={qrPath(qr)} fill="#000" />
    </svg>
  ) : null;
  if (kind === 'cards') {
    return (
      <>
        <main className="sheet cards">
          {Array.from({ length: CARDS }, (_, i) => (
            <section key={i} className="scard" aria-hidden={i > 0 || undefined}>
              {code}
              <div>
                <strong translate="no">ON THE BEAT!</strong>
                <Both>{s.line}</Both>
                <Both className="tiny">{s.small}</Both>
                <span className="tiny" translate="no">{show.venue}</span>
              </div>
            </section>
          ))}
        </main>
        <button type="button" className="sprint" onClick={() => window.print()}>{SHEET.print}</button>
      </>
    );
  }
  return (
    <>
      <main className={'sheet ' + kind}>
        <span className="svenue" translate="no">{show.venue}</span>
        <Both as="h1" className="shead">{s.head}</Both>
        <Both className="slede">{s.sub}</Both>
        <div className="sbody">
          {code}
          <ol className="ssteps">{s.steps.map((x) => <Both key={x} as="li">{x}</Both>)}</ol>
        </div>
        <Both className="sfoot">{s.foot}</Both>
        <span className="svenue" translate="no">ON THE BEAT! · {origin.replace(/^https?:\/\//, '')}</span>
      </main>
      <button type="button" className="sprint" onClick={() => window.print()}>{SHEET.print}</button>
    </>
  );
}
