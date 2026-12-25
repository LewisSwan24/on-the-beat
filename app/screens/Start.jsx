import { REHEARSE, START } from '../copy.js';
import { Ghost, Icon } from '../ui.jsx';

/**
 * Ways to begin, gentlest first: once, for someone who has just come in, and again from How this works. Every one of
 * them can be undone from Home; the first does nothing at all.
 */
export function Start({ cards, busy, onLook, onSong, onHi, onDuo, onTry, onClose }) {
  const rows = [
    { id: 'look', icon: 'visibility_off', label: START.look, sub: START.lookSub, onTap: onLook },
    cards.includes('hi') && { id: 'try', icon: 'smartphone', label: REHEARSE.row, sub: REHEARSE.rowSub, onTap: onTry },
    cards.includes('song') && { id: 'song', icon: 'music_note', label: START.song, sub: START.songSub, onTap: onSong, c: 'var(--song)' },
    cards.includes('hi') && { id: 'hi', icon: 'waving_hand', label: START.hi, sub: START.hiSub, more: busy?.hi, onTap: onHi, c: 'var(--hi)' },
    { id: 'duo', icon: 'favorite', label: START.duo, sub: START.duoSub, onTap: onDuo },
  ].filter(Boolean);
  return (
    <div className="scr tall">
      <h1 className="h1" style={{ marginBottom: 6 }}>{START.title}</h1>
      <span className="body muted" style={{ marginBottom: 18 }}>{START.sub}</span>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {rows.map((r) => (
          <button key={r.id} type="button" className="startrow" onClick={r.onTap} style={{ '--c': r.c ?? 'var(--line)' }}>
            <Icon name={r.icon} size={24} color={r.c ?? '#fff'} />
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span className="h2">{r.label}</span>
              <span className="small">{r.sub}</span>
              {r.more ? <span className="small tnum" style={{ color: r.c }}>{START.busy(r.more)}</span> : null}
            </span>
          </button>
        ))}
      </div>
      <div className="foot"><Ghost onClick={onClose}>{START.close}</Ghost></div>
    </div>
  );
}
