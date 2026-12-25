import { Component } from 'react';
import { openAgain } from '../lib/crash.js';

/** Round the staff page: a panel that fails to draw must not leave the team in front of an empty screen. It opens again by itself. */
export class StaffGuard extends Component {
  state = { broken: false };

  static getDerivedStateFromError() { return { broken: true }; }

  componentDidCatch(error) {
    console.error('the staff page failed to draw', error);
    if (openAgain(3)) this.wait = setTimeout(() => location.reload(), 1500);
  }

  componentWillUnmount() { clearTimeout(this.wait); }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="staff" role="alert">
        <h1 className="h1">This page stopped.</h1>
        <p className="body">Reports are not shown until it is open again. If it does not come back by itself, open it again here, or use another device.</p>
        <button type="button" className="btn-s" onClick={() => location.reload()}>OPEN IT AGAIN</button>
      </main>
    );
  }
}
