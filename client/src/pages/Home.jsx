// Public landing page with sticky navigation, dynamic studio activity, approved portfolio, FAQ, and contact footer.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DashboardPreviewSection,
  FaqSection,
  FeaturesSection,
  HeroSection,
  HowItWorksSection,
  PortfolioShowcaseSection,
  StatusFlowSection,
} from '../components/HomeSections';
import { LogoMark, MenuIcon } from '../components/Icons';
import { useAuth } from '../context/AuthContext';

export default function Home() {
  const { user } = useAuth();
  const isClient = user?.role === 'client';
  const dashboardPath = isClient ? '/portal' : '/dashboard';
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const contactEmail = import.meta.env.VITE_CONTACT_EMAIL || 'studio@editflow.local';
  const socialLinks = [
    { label: 'LinkedIn', url: import.meta.env.VITE_SOCIAL_LINKEDIN },
    { label: 'Instagram', url: import.meta.env.VITE_SOCIAL_INSTAGRAM },
    { label: 'YouTube', url: import.meta.env.VITE_SOCIAL_YOUTUBE },
    { label: 'GitHub', url: import.meta.env.VITE_SOCIAL_GITHUB },
  ].filter((item) => item.url && String(item.url).trim());

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const nodes = document.querySelectorAll('.reveal');
    if (typeof IntersectionObserver === 'undefined') {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12 }
    );

    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, []);

  const closeMenu = () => setMenuOpen(false);
  const bookVideoPath = isClient ? '/book-video' : user ? '/projects' : '/register';
  const bookSessionPath = isClient ? '/book-session' : user ? '/appointments' : '/register';

  return (
    <div>
      <header className={`site-header ${scrolled ? 'scrolled' : ''}`}>
        <div className="site-nav-inner">
          <Link to="/" className="brand" onClick={closeMenu}>
            <LogoMark />
            <span>EditFlow</span>
          </Link>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <MenuIcon />
          </button>

          <nav className={`site-nav-links ${menuOpen ? 'open' : ''}`}>
            <a href="#features" onClick={closeMenu}>
              Services
            </a>
            <Link to="/portfolio" onClick={closeMenu}>
              Previous Works
            </Link>
            <a href="#how-it-works" onClick={closeMenu}>
              How it works
            </a>
            <a href="#faq" onClick={closeMenu}>
              FAQ
            </a>
            <a href="#contact" onClick={closeMenu}>
              Contact Us
            </a>
          </nav>

          <div className="site-nav-actions">
            {user ? (
              <Link to={dashboardPath} className="btn btn-primary btn-sm">
                Go to workspace
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-sm">
                  Log in
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <HeroSection
          isSignedIn={Boolean(user)}
          isClient={isClient}
          dashboardPath={dashboardPath}
        />
        <FeaturesSection />
        <PortfolioShowcaseSection />
        <HowItWorksSection />
        <StatusFlowSection />
        <DashboardPreviewSection />
        <FaqSection />

        <section className="cta-band">
          <div className="cta-band-inner">
            <div>
              <h2>Ready to start or organize your next video edit?</h2>
              <p>Submit raw clips as a client or manage deadlines, sessions, and invoices as an editor.</p>
            </div>
            <div className="actions">
              <Link to={bookVideoPath} className="btn btn-white">
                {user ? 'Open workspace' : 'Book My Video'}
              </Link>
              {!user && (
                <Link to="/login" className="btn btn-secondary" style={{ background: 'transparent', color: '#ffffff', borderColor: 'rgba(255,255,255,0.5)' }}>
                  Studio Login
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer id="contact" className="home-footer-dark">
        <div className="home-footer-grid">
          <div>
            <div className="brand" style={{ color: '#ffffff', marginBottom: '0.75rem' }}>
              <LogoMark />
              <span>EditFlow</span>
            </div>
            <h2>Let&apos;s Create Something Amazing Together.</h2>
            <p>
              Have a project in mind? Need professional video editing or creative support? Get in touch with us and let&apos;s bring your ideas to life.
            </p>
          </div>

          <div>
            <h3>Quick Links</h3>
            <ul className="footer-link-list">
              <li><a href="#top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Home</a></li>
              <li><a href="#features">Services</a></li>
              <li><Link to="/portfolio">Previous Works</Link></li>
              <li><Link to={bookVideoPath}>Book My Video</Link></li>
              <li><Link to={bookSessionPath}>Book a Session</Link></li>
              <li><a href="#contact">Contact Us</a></li>
            </ul>
          </div>

          <div>
            <h3>Connect With Me</h3>
            <ul className="footer-link-list">
              {socialLinks.map((s) => (
                <li key={s.label}>
                  <a href={s.url} target="_blank" rel="noreferrer">{s.label}</a>
                </li>
              ))}
              <li>
                <a href={`mailto:${contactEmail}`}>Email Studio</a>
              </li>
            </ul>
          </div>

          <div>
            <h3>Contact Information</h3>
            <ul className="footer-link-list">
              <li><a href={`mailto:${contactEmail}`}>{contactEmail}</a></li>
              <li style={{ color: '#93c5fd', fontSize: '0.9rem' }}>Mon &ndash; Sat, 10:00 &ndash; 19:00 IST</li>
              <li><Link to={bookSessionPath}>Schedule a consultation</Link></li>
              <li><Link to={user ? dashboardPath : '/login'}>Client &amp; Editor Support</Link></li>
            </ul>
          </div>
        </div>

        <div className="home-footer-bottom">
          <span>&copy; 2026 EditFlow. All Rights Reserved.</span>
          <span>Video Editing Service &amp; Project Management Platform</span>
        </div>
      </footer>
    </div>
  );
}
