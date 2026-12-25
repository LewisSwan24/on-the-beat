import { useMemo } from 'react';
import { INVITE } from '../copy.js';
import { qrMatrix, qrPath } from '../lib/qr.js';
import { Back, Cta } from '../ui.jsx';

/** BRING SOMEONE IN: a code for the person beside you to point their camera at, or the address to send. */
export function Invite({ url, venue, onShare, onBack }) {
  const qr = useMemo(() => qrMatrix(url), [url]);
  const box = qr ? qr.size + 8 : 0;
  return (
    <div className="scr">
      <Back onClick={onBack} />
      <h1 className="h1" style={{ margin: '6px 0 4px' }}>{INVITE.title}</h1>
      <span className="small" style={{ marginBottom: 14 }}>{INVITE.how}</span>
      <div className="scroll invite">
        {qr ? (
          <svg viewBox={`0 0 ${box} ${box}`} shapeRendering="crispEdges" role="img" aria-label={INVITE.code}>
            <rect width={box} height={box} fill="#fff" />
            <path d={qrPath(qr)} fill="#000" />
          </svg>
        ) : null}
        {venue ? <span className="body"><span>{INVITE.opens}</span> <strong translate="no">{venue}</strong></span> : null}
        <span className="small" translate="no">{url.replace(/^https?:\/\//, '')}</span>
        <Cta plain onClick={onShare}>{INVITE.send}</Cta>
        <span className="small">{INVITE.nothing}</span>
      </div>
    </div>
  );
}
