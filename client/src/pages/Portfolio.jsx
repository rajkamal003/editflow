// Public Media Gallery & Previous Works showcase (strictly approved items only).
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate } from '../api/format';
import { LogoMark } from '../components/Icons';
import { useAuth } from '../context/AuthContext';

export default function Portfolio() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [previewItem, setPreviewItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/portfolio')
      .then((res) => {
        if (active) setItems(res.data.items || []);
      })
      .catch((err) => {
        if (active) setError(getApiError(err).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set(items.map((item) => item.category));
    return ['All', ...Array.from(set)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (category && item.category !== category) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.clientOrBrand || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    });
  }, [items, category, search]);

  const featuredItems = useMemo(() => items.filter((item) => item.featured), [items]);
  const dashboardPath = user?.role === 'admin' ? '/dashboard' : '/portal';

  return (
    <div className="home-root">
      <header className="site-header scrolled">
        <div className="site-nav-inner">
          <Link to="/" className="brand">
            <LogoMark />
            <span>EditFlow</span>
          </Link>

          <nav className="site-nav-links">
            <Link to="/">Home</Link>
            <Link to="/portfolio"><strong>Previous Works</strong></Link>
            {user?.role === 'admin' && <Link to="/portfolio/manage">Manage Gallery</Link>}
          </nav>

          <div className="site-nav-actions">
            {user ? (
              <Link to={dashboardPath} className="btn btn-primary btn-sm">
                Go to workspace
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-sm">Log in</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Book a Project</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="home-section">
        <div className="home-container">
          <div className="page-header" style={{ marginBottom: '1.25rem' }}>
            <div>
              <h1>Previous Works &amp; Media Gallery</h1>
              <p className="muted" style={{ margin: 0 }}>
                Approved editing samples across wedding films, reels, travel stories, and commercials.
              </p>
            </div>
            <Link to={user?.role === 'client' ? '/book-video' : '/register'} className="btn btn-primary btn-sm">
              Request Video Editing
            </Link>
          </div>

          {loading ? (
            <p className="status-message">Loading portfolio showcase...</p>
          ) : error ? (
            <div className="alert alert-error">{error}</div>
          ) : (
            <>
              {featuredItems.length > 0 && !category && !search.trim() && (
                <section className="card" style={{ marginBottom: '1.5rem' }}>
                  <h2>Featured projects ({featuredItems.length})</h2>
                  <div className="home-features-grid" style={{ marginTop: '0.75rem' }}>
                    {featuredItems.map((item) => (
                      <article
                        key={item._id}
                        className="card"
                        style={{ marginBottom: 0, cursor: 'pointer' }}
                        onClick={() => setPreviewItem(item)}
                      >
                        <img
                          src={item.thumbnailUrl || '/portfolio/wedding-film.svg'}
                          alt={item.title}
                          loading="lazy"
                          style={{ width: '100%', height: '165px', objectFit: 'cover', borderRadius: '8px', marginBottom: '0.75rem' }}
                        />
                        <div className="actions" style={{ justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                          <span className="chip">{item.category}</span>
                          <span className="muted num">{item.duration}</span>
                        </div>
                        <h3 style={{ marginBottom: '0.3rem' }}>{item.title}</h3>
                        <p className="muted" style={{ margin: 0 }}>{item.description}</p>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              <section className="card">
                <div className="actions" style={{ justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <div className="chip-group">
                    {categories.map((cat) => {
                      const val = cat === 'All' ? '' : cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          className={`chip ${category === val ? 'active' : ''}`}
                          onClick={() => setCategory(val)}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="search"
                    aria-label="Search portfolio"
                    placeholder="Search title, client, style..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ maxWidth: '260px' }}
                  />
                </div>

                {filtered.length === 0 ? (
                  <p className="muted">No portfolio items match that filter yet.</p>
                ) : (
                  <div className="home-features-grid">
                    {filtered.map((item) => (
                      <article key={item._id} className="card" style={{ marginBottom: 0 }}>
                        <img
                          src={item.thumbnailUrl || '/portfolio/corporate-film.svg'}
                          alt={item.title}
                          loading="lazy"
                          style={{ width: '100%', height: '155px', objectFit: 'cover', borderRadius: '8px', marginBottom: '0.7rem' }}
                        />
                        <div className="actions" style={{ justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                          <span className="chip">{item.category}</span>
                          <span className="muted num">{item.duration || '—'}</span>
                        </div>
                        <h3 style={{ marginBottom: '0.25rem' }}>{item.title}</h3>
                        <div className="muted" style={{ fontSize: '0.84rem', marginBottom: '0.5rem' }}>
                          {item.clientOrBrand || 'Client project'} &middot; {item.editingStyle}
                        </div>
                        <p className="muted" style={{ marginBottom: '0.75rem' }}>{item.description}</p>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setPreviewItem(item)}
                        >
                          Preview details
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>

      {previewItem && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={previewItem.title}>
          <div className="modal-card" style={{ maxWidth: '620px' }}>
            {previewItem.videoUrl ? (
              <video
                src={previewItem.videoUrl}
                poster={previewItem.thumbnailUrl || '/portfolio/wedding-film.svg'}
                controls
                style={{ width: '100%', borderRadius: '8px', marginBottom: '0.85rem' }}
              />
            ) : (
              <img
                src={previewItem.thumbnailUrl || '/portfolio/wedding-film.svg'}
                alt={previewItem.title}
                style={{ width: '100%', maxHeight: '280px', objectFit: 'cover', borderRadius: '8px', marginBottom: '0.85rem' }}
              />
            )}

            <div className="actions" style={{ justifyContent: 'space-between', marginBottom: '0.35rem' }}>
              <span className="chip">{previewItem.category}</span>
              <span className="muted">{formatDate(previewItem.completionDate)}</span>
            </div>
            <h3>{previewItem.title}</h3>
            <p className="muted" style={{ marginBottom: '0.6rem' }}>
              Client / Brand: <strong>{previewItem.clientOrBrand || 'Studio Showcase'}</strong> &middot; Style:{' '}
              <strong>{previewItem.editingStyle}</strong> &middot; Duration:{' '}
              <strong>{previewItem.duration || '—'}</strong>
            </p>
            <p>{previewItem.description}</p>

            <div className="actions" style={{ justifyContent: 'flex-end', marginTop: '1rem' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPreviewItem(null)}>
                Close
              </button>
              <Link to={user?.role === 'client' ? '/book-video' : '/register'} className="btn btn-primary btn-sm">
                Book a similar edit
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
