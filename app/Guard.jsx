import { Component } from 'react';
import { CRASH, HELP, LOW } from './copy.js';
import { openAgain } from './lib/crash.js';
import { helpNow } from './lib/help.js';
import { connect } from './lib/net.js';
import * as store from './lib/store.js';

/**
 * Round the whole phone page. When a screen fails to draw, React takes the page down to nothing: this stands there instead.
 * It opens the page again by itself once, and otherwise says so and still lets somebody ask the venue's team for help, over a
 * line of its own that needs nothing of the page that broke.
 */
export class Guard extends Component {
  state = { broken: false, help: '', low: false };   // help: '' | asking | asked | away (nobody on the team is there) | unsent; low: kept off their own screens

  static getDerivedStateFromError() { return { broken: true }; }

  componentDidCatch(error) {
    console.error('the page failed to draw', error);
    if (openAgain(1)) location.reload();
  }

  componentWillUnmount() { this.end(); }

  end() {
    clearTimeout(this.wait);
    this.line?.close();
    this.line = null;
  }

  ask = () => {
    if (this.line && this.state.help !== 'unsent') return;
    this.end();
    let s = null;
    try { s = store.load(); } catch { /* nothing to read: no room to ask in */ }
    const night = s && store.tonight(s);
    if (!night?.show?.room || !night.me || night.left) { this.setState({ help: 'unsent' }); return; }
    const low = !!s.helpLow || !!night.state?.helpAsk?.low;
    this.setState({ help: 'asking', low });
    let sent = false;
    this.line = connect({
      venue: night.show.room, me: night.me,
      onView: (v) => {
        if (v?.team === false) { this.setState({ help: 'unsent' }); this.end(); return; }   // a venue with nobody to read it
        const open = helpNow(v);
        if (open) { this.setState({ help: open.away ? 'away' : 'asked', low: low || !!open.low }); clearTimeout(this.wait); return; }
        // Only once it is known that none is open: a second one would change how the first was asked.
        if (!sent) { sent = true; this.line.send({ t: 'report', help: true, handle: null, why: '', kind: null, low }); }
      },
      onMessage: (m) => { if (m.t === 'error' && m.help) this.setState({ help: 'unsent' }); },
    });
    this.line.needIn?.(true);
    // As they were: hidden stays hidden.
    if (night.state?.invisible) this.line.keep('invisible', { t: 'invisible', on: true, seq: night.state.seq ?? 0 });
    this.wait = setTimeout(() => { if (this.state.help === 'asking') this.setState({ help: 'unsent' }); }, 15_000);   // it still goes if the signal comes back
  };

  render() {
    if (!this.state.broken) return this.props.children;
    const { help, low } = this.state;
    const said = low ? { asking: LOW.asking, asked: LOW.sent, away: LOW.slowSub, unsent: LOW.unsentSub } : { ...CRASH, away: HELP.away };
    return (
      <div className="app">
        <div className="stage">
          <div className="scr tall">
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }} role="alert">
              <h1 className="h1">{CRASH.title}</h1>
              <span className="lede muted">{CRASH.sub}</span>
              {help ? <span className="lede" role="status">{said[help]}</span> : null}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingBottom: 20 }}>
              <button type="button" className="cta" style={{ '--c': 'var(--hi)', '--g': 'transparent' }} onClick={() => location.reload()}>{CRASH.again}</button>
              {help === 'asked' || help === 'away' ? null : <button type="button" className="ghost" style={{ color: 'var(--stop)' }} disabled={help === 'asking'} onClick={this.ask}>{CRASH.help}</button>}
            </div>
          </div>
        </div>
      </div>
    );
  }
}
