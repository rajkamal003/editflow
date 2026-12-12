// Modular landing page sections with inline SVG illustrations and honest copy.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import {
  BoardIcon,
  ChartIcon,
  ChevronDownIcon,
  ClientsIcon,
  ClockIcon,
  InvoiceIcon,
  PaymentIcon,
  ProjectsIcon,
  RevisionIcon,
} from './Icons';

const FEATURES = [
  {
    icon: ClientsIcon,
    title: 'Client management',
    text: 'Keep contact details, notes, total billed, and unpaid balances for every client.',
  },
  {
    icon: ProjectsIcon,
    title: 'Project tracking',
    text: 'Track every cut from first rough assembly to final delivered master and payment.',
  },
  {
    icon: RevisionIcon,
    title: 'Revision history',
    text: 'Log timestamped client revision requests inside each project so nothing gets lost in chat.',
  },
  {
    icon: PaymentIcon,
    title: 'Payment tracking',
    text: 'See which delivered edits are still awaiting payment and record when invoices are paid.',
  },
  {
    icon: ClockIcon,
    title: 'Deadline alerts',
    text: 'Spot edits due in the next 7 days and overdue deliverables before a client has to follow up.',
  },
  {
    icon: ChartIcon,
    title: 'Earnings dashboard',
    text: 'Review monthly paid totals over the last 6 months alongside pending payments.',
  },
  {
    icon: BoardIcon,
    title: 'Kanban board',
    text: 'Switch between a sortable table and a drag-and-drop workflow board by stage.',
  },
  {
    icon: InvoiceIcon,
    title: 'Printable invoices',
    text: 'Open a clean invoice view for any project and save or print it as a PDF.',
  },
];

const PIPELINE = [
  {
    stage: 'Editing',
    badgeClass: 'badge-editing',
    title: 'Haldi morning candid montage',
    client: 'Vikram Rao',
    meta: 'Due in 2 days · ₹16,500',
  },
  {
    stage: 'Review',
    badgeClass: 'badge-review',
    title: 'Arangetram stage multi-cam cut',
    client: 'Ishita Bose',
    meta: '3 revisions logged · ₹22,000',
  },
  {
    stage: 'Delivered',
    badgeClass: 'badge-delivered',
    title: 'Kochi sangeet full edit',
    client: 'Arjun Nair',
    meta: 'Awaiting payment · ₹36,000',
  },
  {
    stage: 'Paid',
    badgeClass: 'badge-paid',
    title: 'Reception highlight film',
    client: 'Sneha Kapoor',
    meta: 'Paid · ₹42,000',
  },
];

const FAQS = [
  {
    q: 'Who is EditFlow built for?',
    a: 'Freelance video editors working with recurring clients, agencies, or creators who want one simple place for deadlines, revision notes, and payment status.',
  },
  {
    q: 'Can clients or other editors see my projects?',
    a: 'No. Every account is isolated on the server, so your clients, projects, and revenue totals are only visible when signed in as you.',
  },
  {
    q: 'How are revisions stored?',
    a: 'Revision requests live directly inside each project with a timestamp so you can check off feedback without hunting through WhatsApp or email threads.',
  },
  {
    q: 'Do I need to install extra tools to make invoices?',
    a: 'No. Each project includes a print-ready invoice route that uses your browser print dialog to save cleanly as a PDF.',
  },
  {
    q: 'Can I export my project list?',
    a: 'Yes. You can export the currently filtered project list as a CSV file directly from your browser.',
  },
];

const TICKER_MESSAGES = [
  'New wedding project received.',
  'Cinematic video editing in progress.',
  'Instagram Reel completed.',
  'Client requested revisions.',
  'Final video delivered.',
  'New client registered.',
  'New editing appointment booked.',
];

export function HeroSection({ isSignedIn, isClient, dashboardPath = '/dashboard' }) {
  const [tickerIdx, setTickerIdx] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const timer = setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % TICKER_MESSAGES.length);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="home-section">
      <div className="home-container hero-grid">
        <div>
          <div className="activity-ticker" aria-live="polite">
            <span className="ticker-dot" aria-hidden="true" />
            <span>Studio activity: {TICKER_MESSAGES[tickerIdx]}</span>
          </div>

          <h1 className="hero-title">
            Keep every client, cut, revision, and invoice in one place.
          </h1>
          <p className="hero-subtitle">
            EditFlow connects freelance video editors and clients in one calm workspace to submit raw media, schedule sessions, log feedback, and track payments.
          </p>
          <div className="actions">
            {isSignedIn ? (
              <>
                <Link to={dashboardPath} className="btn btn-primary">
                  Go to workspace
                </Link>
                {isClient && (
                  <Link to="/book-video" className="btn btn-secondary">
                    Book My Video
                  </Link>
                )}
              </>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary">
                  Book My Video
                </Link>
                <Link to="/portfolio" className="btn btn-secondary">
                  Previous Works
                </Link>
                <Link to="/login" className="btn btn-secondary">
                  Log in
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="hero-stage" aria-label="Editing timeline illustration">
          <svg viewBox="0 0 460 190" width="100%" role="img" aria-label="Video timeline with clips and red playhead">
            <rect x="0" y="0" width="460" height="190" rx="10" fill="#f8fafd" stroke="#e2e8f0" />
            <rect x="14" y="14" width="432" height="22" rx="4" fill="#eff6ff" />
            <text x="24" y="29" fontSize="11" fontWeight="600" fill="#1e3a8a" fontFamily="system-ui, sans-serif">
              00:00          00:15          00:30          00:45          01:00
            </text>

            {/* Video track V1 */}
            <text x="14" y="64" fontSize="11" fontWeight="700" fill="#64748b" fontFamily="system-ui, sans-serif">V1</text>
            <rect x="42" y="46" width="128" height="28" rx="6" fill="#2563eb" />
            <text x="52" y="64" fontSize="11" fontWeight="600" fill="#ffffff" fontFamily="system-ui, sans-serif">Intro_Drone.mov</text>
            <rect x="176" y="46" width="144" height="28" rx="6" fill="#3b82f6" />
            <text x="186" y="64" fontSize="11" fontWeight="600" fill="#ffffff" fontFamily="system-ui, sans-serif">Reception_A_Cam</text>
            <rect x="326" y="46" width="114" height="28" rx="6" fill="#93c5fd" />
            <text x="336" y="64" fontSize="11" fontWeight="600" fill="#0f172a" fontFamily="system-ui, sans-serif">End_Slate</text>

            {/* Audio track A1 */}
            <text x="14" y="106" fontSize="11" fontWeight="700" fill="#64748b" fontFamily="system-ui, sans-serif">A1</text>
            <rect x="42" y="88" width="210" height="26" rx="6" fill="#dbeafe" stroke="#bfdbfe" />
            <text x="52" y="105" fontSize="11" fontWeight="600" fill="#1e40af" fontFamily="system-ui, sans-serif">Lav_Mic_Vows_Clean.wav</text>
            <rect x="258" y="88" width="182" height="26" rx="6" fill="#e0f2fe" stroke="#bae6fd" />
            <text x="268" y="105" fontSize="11" fontWeight="600" fill="#0369a1" fontFamily="system-ui, sans-serif">Acoustic_Bed.wav</text>

            {/* Revision marker */}
            <rect x="42" y="128" width="398" height="22" rx="5" fill="#ffffff" stroke="#e2e8f0" />
            <circle cx="216" cy="139" r="4" fill="#dc2626" />
            <text x="226" y="143" fontSize="11" fill="#334155" fontFamily="system-ui, sans-serif">
              Revision #2: Lower music under vows
            </text>

            {/* Red playhead */}
            <line x1="216" y1="12" x2="216" y2="176" stroke="#dc2626" strokeWidth="2" />
            <polygon points="210,12 222,12 216,21" fill="#dc2626" />
          </svg>

          <div className="hero-float-row">
            <div className="mini-float-card">
              <div className="actions" style={{ justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <strong style={{ fontSize: '0.9rem' }}>Reception highlight film</strong>
                <span className="badge badge-paid">paid</span>
              </div>
              <div className="muted num">Sneha Kapoor &middot; ₹42,000</div>
            </div>

            <div className="mini-float-card">
              <div className="actions" style={{ justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <strong style={{ fontSize: '0.9rem' }}>Wedding documentary cut</strong>
                <span className="chip chip-danger">Overdue</span>
              </div>
              <div className="muted num">Editing &middot; ₹45,000</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FeaturesSection() {
  return (
    <section id="features" className="home-section home-section-alt reveal">
      <div className="home-container">
        <div className="section-heading">
          <h2>What you can do</h2>
          <p className="muted">
            Practical tools built around how freelance editors actually deliver projects and collect payments.
          </p>
        </div>

        <div className="feature-grid">
          {FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.title} className="feature-card">
                <div className="feature-icon">
                  <Icon />
                </div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="home-section reveal">
      <div className="home-container">
        <div className="section-heading">
          <h2>How it works</h2>
          <p className="muted">Three straightforward steps from adding a client to closing the invoice.</p>
        </div>

        <div className="steps-grid">
          <article className="step-card">
            <span className="step-num">1</span>
            <h3>Add a client</h3>
            <p className="muted">
              Save contact details and delivery notes (such as preferred export format or feedback channel).
            </p>
            <svg viewBox="0 0 240 84" width="100%" style={{ marginTop: '0.75rem' }} aria-hidden="true">
              <rect x="2" y="4" width="236" height="76" rx="8" fill="#f8fafd" stroke="#e2e8f0" />
              <circle cx="34" cy="42" r="16" fill="#eff6ff" stroke="#bfdbfe" />
              <rect x="62" y="26" width="110" height="10" rx="4" fill="#cbd5e1" />
              <rect x="62" y="44" width="144" height="8" rx="4" fill="#e2e8f0" />
            </svg>
          </article>

          <article className="step-card">
            <span className="step-num">2</span>
            <h3>Track the project</h3>
            <p className="muted">
              Set the deadline and fee, move through Editing and Review, and log every revision request.
            </p>
            <svg viewBox="0 0 240 84" width="100%" style={{ marginTop: '0.75rem' }} aria-hidden="true">
              <rect x="2" y="4" width="236" height="76" rx="8" fill="#f8fafd" stroke="#e2e8f0" />
              <rect x="14" y="18" width="66" height="48" rx="6" fill="#fef3c7" />
              <rect x="88" y="18" width="66" height="48" rx="6" fill="#dbeafe" />
              <rect x="162" y="18" width="64" height="48" rx="6" fill="#e0f2fe" />
            </svg>
          </article>

          <article className="step-card">
            <span className="step-num">3</span>
            <h3>Get paid</h3>
            <p className="muted">
              Export a clean PDF invoice, mark the project as paid, and see your monthly earnings update.
            </p>
            <svg viewBox="0 0 240 84" width="100%" style={{ marginTop: '0.75rem' }} aria-hidden="true">
              <rect x="2" y="4" width="236" height="76" rx="8" fill="#f8fafd" stroke="#e2e8f0" />
              <rect x="20" y="50" width="26" height="18" rx="3" fill="#bfdbfe" />
              <rect x="58" y="38" width="26" height="30" rx="3" fill="#93c5fd" />
              <rect x="96" y="28" width="26" height="40" rx="3" fill="#3b82f6" />
              <rect x="134" y="18" width="26" height="50" rx="3" fill="#2563eb" />
              <rect x="176" y="24" width="46" height="20" rx="9" fill="#dcfce7" />
            </svg>
          </article>
        </div>
      </div>
    </section>
  );
}

export function StatusFlowSection() {
  return (
    <section className="home-section home-section-alt reveal">
      <div className="home-container">
        <div className="section-heading">
          <h2>Clear status flow</h2>
          <p className="muted">
            Every project moves through four clear stages so you always know what is in progress and what is unpaid.
          </p>
        </div>

        <div className="pipeline-grid">
          {PIPELINE.map((item) => (
            <div key={item.stage} className="pipeline-col">
              <span className={`badge ${item.badgeClass}`}>{item.stage}</span>
              <div className="pipeline-card">
                <strong style={{ fontSize: '0.94rem', display: 'block', marginBottom: '0.2rem' }}>
                  {item.title}
                </strong>
                <div className="muted">{item.client}</div>
                <div className="muted num" style={{ marginTop: '0.35rem' }}>
                  {item.meta}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function DashboardPreviewSection() {
  const sampleBars = [
    { label: 'Jul', value: 18 },
    { label: 'Aug', value: 32 },
    { label: 'Sep', value: 24 },
    { label: 'Oct', value: 42 },
    { label: 'Nov', value: 28 },
    { label: 'Dec', value: 36 },
  ];

  return (
    <section className="home-section reveal">
      <div className="home-container preview-grid">
        <div>
          <div className="section-heading" style={{ marginBottom: '1rem' }}>
            <h2>Your studio at a glance</h2>
          </div>
          <p className="muted" style={{ fontSize: '0.98rem' }}>
            Instead of checking spreadsheets at the end of the month, your dashboard shows upcoming deadlines, overdue work, delivered projects waiting on payment, and your last 6 months of paid revenue in one screen.
          </p>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="grid-stats" style={{ marginBottom: '1rem' }}>
            <div className="card stat-card" style={{ padding: '0.85rem' }}>
              <span className="stat-label">Pending payments</span>
              <strong className="num" style={{ fontSize: '1.25rem' }}>₹55,500</strong>
            </div>
            <div className="card stat-card" style={{ padding: '0.85rem' }}>
              <span className="stat-label">Total earned</span>
              <strong className="num" style={{ fontSize: '1.25rem' }}>₹94,500</strong>
            </div>
          </div>

          <svg viewBox="0 0 360 120" width="100%" role="img" aria-label="Sample 6-month earnings bar chart">
            <line x1="12" y1="92" x2="348" y2="92" stroke="#cbd5e1" strokeWidth="1" />
            {sampleBars.map((bar, idx) => {
              const h = bar.value * 1.6;
              const x = 24 + idx * 54;
              const y = 92 - h;
              return (
                <g key={bar.label}>
                  <rect x={x} y={y} width="32" height={h} rx="4" fill="#2563eb" />
                  <text
                    x={x + 16}
                    y="110"
                    textAnchor="middle"
                    fontSize="11"
                    fill="#64748b"
                    fontFamily="system-ui, sans-serif"
                  >
                    {bar.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
}

export function PortfolioShowcaseSection() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    let active = true;
    api
      .get('/portfolio')
      .then((res) => {
        if (!active) return;
        const all = res.data.items || [];
        const featured = all.filter((i) => i.featured);
        setItems((featured.length >= 3 ? featured : all).slice(0, 3));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section id="portfolio-showcase" className="home-section reveal">
      <div className="home-container">
        <div className="page-header" style={{ marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ marginBottom: '0.3rem' }}>Previous Works Showcase</h2>
            <p className="muted" style={{ margin: 0 }}>
              Approved projects delivered across wedding films, social reels, and brand stories.
            </p>
          </div>
          <Link to="/portfolio" className="btn btn-secondary btn-sm">
            View full gallery &rarr;
          </Link>
        </div>

        <div className="home-features-grid">
          {items.map((item) => (
            <article key={item._id} className="card" style={{ marginBottom: 0 }}>
              <img
                src={item.thumbnailUrl || '/portfolio/wedding-film.svg'}
                alt={item.title}
                loading="lazy"
                style={{ width: '100%', height: '165px', objectFit: 'cover', borderRadius: '8px', marginBottom: '0.75rem' }}
              />
              <div className="actions" style={{ justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                <span className="chip">{item.category}</span>
                <span className="muted num">{item.duration}</span>
              </div>
              <h3 style={{ marginBottom: '0.3rem' }}>{item.title}</h3>
              <p className="muted" style={{ margin: 0 }}>{item.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState(0);

  return (
    <section id="faq" className="home-section home-section-alt reveal">
      <div className="home-container">
        <div className="section-heading">
          <h2>Frequently asked questions</h2>
          <p className="muted">Straight answers about how EditFlow works.</p>
        </div>

        <div className="faq-list">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={item.q} className="faq-item">
                <button
                  type="button"
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                >
                  <span>{item.q}</span>
                  <ChevronDownIcon />
                </button>
                {isOpen && <div className="faq-answer">{item.a}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
