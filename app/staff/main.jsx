import { createRoot } from 'react-dom/client';
import Staff, { staffLang } from './Staff.jsx';
import { StaffGuard } from './StaffGuard.jsx';
import '../styles.css';
import { setLang } from '../i18n/index.js';
import './staff.css';

// The venue team's page, at /staff. Its own service worker (public/staff-sw.js) only shows notifications: the page
// itself is live or nothing.
setLang(staffLang());
createRoot(document.getElementById('root')).render(<StaffGuard><Staff /></StaffGuard>);
