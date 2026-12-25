import { createRoot } from 'react-dom/client';
import Poster from './Poster.jsx';
import '../styles.css';
import { posterLang } from './live.js';
import { setLang } from '../i18n/index.js';
import './poster.css';

// The poster a venue puts up, at /poster/<venue>: the app's look, its code, and tonight live from the relay.
const asked = posterLang(location.search);
setLang(asked === 'both' ? 'en' : asked);
createRoot(document.getElementById('root')).render(<Poster />);
