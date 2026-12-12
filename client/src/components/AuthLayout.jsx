// Split authentication layout: form on the left, blue studio panel on the right.
import { Link } from 'react-router-dom';
import { LogoMark } from './Icons';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth-split">
      <div className="auth-panel">
        <section className="auth-card">
          <div className="auth-header">
            <Link to="/" className="brand">
              <LogoMark />
              <span>EditFlow</span>
            </Link>
            <h1>{title}</h1>
            <p className="muted">{subtitle}</p>
          </div>

          {children}

          {footer && <div className="auth-footer">{footer}</div>}
        </section>
      </div>

      <aside className="auth-aside" aria-hidden="true">
        <div className="auth-aside-inner">
          <svg viewBox="0 0 360 220" width="100%" role="presentation">
            <rect x="8" y="12" width="344" height="196" rx="12" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="1.5" />
            <rect x="24" y="34" width="312" height="18" rx="4" fill="#1e40af" />
            <rect x="24" y="68" width="140" height="28" rx="6" fill="#ffffff" />
            <rect x="174" y="68" width="96" height="28" rx="6" fill="#93c5fd" />
            <rect x="24" y="106" width="110" height="24" rx="6" fill="#bfdbfe" />
            <rect x="144" y="106" width="152" height="24" rx="6" fill="#ffffff" />
            <rect x="24" y="140" width="210" height="20" rx="6" fill="#60a5fa" />
            <line x1="196" y1="28" x2="196" y2="184" stroke="#ef4444" strokeWidth="2.5" />
            <polygon points="190,26 202,26 196,35" fill="#ef4444" />
          </svg>
          <p className="auth-aside-quote">
            Keep your editing clients, deadlines, revision notes, and payments in one calm workspace.
          </p>
        </div>
      </aside>
    </div>
  );
}
