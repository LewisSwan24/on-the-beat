import { MENU } from '../copy.js';
import { Back, Icon } from '../ui.jsx';

/**
 * Everything that is not a card, in one place: getting help first, then what there is to do tonight, then what is this
 * person's own. `groups` is [{ id, rows: [{ icon, label, sub, onTap }] }]; a group with nothing in it is not shown.
 */
export function Menu({ help, groups, onBack }) {
  return (
    <div className="scr">
      <Back onClick={onBack} />
      <h1 className="h1" style={{ margin: '6px 0 14px' }}>{MENU.title}</h1>
      <div className="scroll" style={{ gap: 22, paddingBottom: 26 }}>
        {help ? (
          <button type="button" className="startrow" style={{ '--c': 'var(--stop)' }} onClick={help.onTap}>
            <Icon name="report" size={24} color="var(--stop)" />
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}><span className="h2">{help.label}</span><span className="small">{help.sub}</span></span>
          </button>
        ) : null}
        {groups.filter((g) => g.rows.length).map((g) => (
          <section key={g.id} aria-labelledby={'menu-' + g.id}>
            <h2 id={'menu-' + g.id} className="label" style={{ margin: '0 0 6px' }}>{MENU[g.id]}</h2>
            {g.rows.map((r) => (
              <button key={r.label} type="button" className="srow" onClick={r.onTap}>
                <Icon name={r.icon} size={20} color="#fff" style={{ marginTop: 1 }} />
                <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3 }}><span className="body">{r.label}</span>{r.sub ? <span className="small">{r.sub}</span> : null}</span>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
