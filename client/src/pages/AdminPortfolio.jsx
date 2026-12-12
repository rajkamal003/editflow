// Admin Portfolio Manager: create, edit, approve/unapprove for public display, feature, or delete items.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate } from '../api/format';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';

const CATEGORIES = [
  'Wedding Cinematic Films',
  'Pre-Wedding Videos',
  'Wedding Photography',
  'Instagram Reels',
  'YouTube Videos',
  'Travel Cinematics',
  'Corporate Films',
  'Product Advertisements',
  'Birthday Highlights',
  'Event Videos',
  'Color-Graded Photography',
  'Promotional Videos',
];

const POSTERS = [
  { label: 'Wedding Film Poster', value: '/portfolio/wedding-film.svg' },
  { label: 'Instagram Reel Poster', value: '/portfolio/reel-edit.svg' },
  { label: 'Travel Cinematic Poster', value: '/portfolio/travel-cut.svg' },
  { label: 'Product Ad Poster', value: '/portfolio/product-ad.svg' },
  { label: 'Corporate / Event Poster', value: '/portfolio/corporate-film.svg' },
  { label: 'Color Grade Poster', value: '/portfolio/color-grade.svg' },
];

const EMPTY_FORM = {
  title: '',
  category: 'Wedding Cinematic Films',
  clientOrBrand: '',
  duration: '03:00',
  editingStyle: 'Cinematic',
  mediaType: 'video',
  thumbnailUrl: '/portfolio/wedding-film.svg',
  videoUrl: '',
  description: '',
  featured: false,
  isApproved: true,
};

export default function AdminPortfolio() {
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState('');
  const [deleteId, setDeleteId] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadItems = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/portfolio/admin');
      setItems(res.data.items || []);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Portfolio title is required.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await api.put(`/portfolio/${editingId}`, form);
        showToast('Portfolio item updated.');
      } else {
        await api.post('/portfolio', form);
        showToast('Portfolio item added.');
      }
      setForm(EMPTY_FORM);
      setEditingId('');
      await loadItems();
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleApproval = async (item) => {
    try {
      await api.put(`/portfolio/${item._id}`, { isApproved: !item.isApproved });
      showToast(item.isApproved ? 'Hidden from public gallery.' : 'Approved for public gallery.');
      loadItems();
    } catch (err) {
      showToast(getApiError(err).message);
    }
  };

  const handleToggleFeatured = async (item) => {
    try {
      await api.put(`/portfolio/${item._id}`, { featured: !item.featured });
      showToast(item.featured ? 'Removed from featured.' : 'Marked as featured.');
      loadItems();
    } catch (err) {
      showToast(getApiError(err).message);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/portfolio/${deleteId}`);
      showToast('Portfolio item deleted.');
      setItems((prev) => prev.filter((item) => item._id !== deleteId));
    } catch (err) {
      showToast(getApiError(err).message);
    } finally {
      setDeleteId('');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 style={{ marginBottom: '0.2rem' }}>Manage Previous Works &amp; Gallery</h2>
          <p className="muted" style={{ margin: 0 }}>
            Only items marked as approved are visible on the public <Link to="/portfolio">Previous Works</Link> gallery.
          </p>
        </div>
        <Link to="/portfolio" className="btn btn-secondary btn-sm">
          View public gallery
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <h2>{editingId ? 'Edit portfolio item' : 'Add portfolio showcase item'}</h2>
        <form onSubmit={handleSubmit} className="form-grid" noValidate>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="pf-title">Project title</label>
              <input
                id="pf-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Jaipur Palace Wedding Film"
              />
            </div>

            <div className="form-group">
              <label htmlFor="pf-cat">Category</label>
              <select
                id="pf-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="pf-client">Client or brand</label>
              <input
                id="pf-client"
                type="text"
                value={form.clientOrBrand}
                onChange={(e) => setForm({ ...form, clientOrBrand: e.target.value })}
                placeholder="Optional client name"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="pf-duration">Duration</label>
              <input
                id="pf-duration"
                type="text"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                placeholder="04:20"
              />
            </div>

            <div className="form-group">
              <label htmlFor="pf-style">Editing style</label>
              <input
                id="pf-style"
                type="text"
                value={form.editingStyle}
                onChange={(e) => setForm({ ...form, editingStyle: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="pf-poster">Thumbnail poster</label>
              <select
                id="pf-poster"
                value={form.thumbnailUrl}
                onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })}
              >
                {POSTERS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="pf-desc">Description</label>
            <textarea
              id="pf-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Summarize editing approach, color grading, and story pacing..."
            />
          </div>

          <div className="actions">
            <label className="actions" style={{ gap: '0.4rem' }}>
              <input
                type="checkbox"
                checked={form.isApproved}
                onChange={(e) => setForm({ ...form, isApproved: e.target.checked })}
                style={{ width: 'auto' }}
              />
              <span>Approved for public display</span>
            </label>

            <label className="actions" style={{ gap: '0.4rem' }}>
              <input
                type="checkbox"
                checked={form.featured}
                onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                style={{ width: 'auto' }}
              />
              <span>Featured item</span>
            </label>
          </div>

          <div className="actions">
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save changes' : 'Add portfolio item'}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setEditingId('');
                  setForm(EMPTY_FORM);
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card">
        <h2>Portfolio catalog ({items.length})</h2>
        {loading ? (
          <p className="status-message">Loading portfolio catalog...</p>
        ) : items.length === 0 ? (
          <p className="muted">No portfolio items yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Category</th>
                  <th>Client / Brand</th>
                  <th>Completed</th>
                  <th>Public</th>
                  <th>Featured</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item._id}>
                    <td><strong>{item.title}</strong></td>
                    <td>{item.category}</td>
                    <td>{item.clientOrBrand || '—'}</td>
                    <td>{formatDate(item.completionDate)}</td>
                    <td>
                      <button
                        type="button"
                        className={`chip ${item.isApproved ? 'active' : ''}`}
                        onClick={() => handleToggleApproval(item)}
                      >
                        {item.isApproved ? 'Approved' : 'Draft / Hidden'}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`chip ${item.featured ? 'active' : ''}`}
                        onClick={() => handleToggleFeatured(item)}
                      >
                        {item.featured ? 'Featured' : 'Standard'}
                      </button>
                    </td>
                    <td>
                      <div className="actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setEditingId(item._id);
                            setForm({
                              title: item.title,
                              category: item.category,
                              clientOrBrand: item.clientOrBrand || '',
                              duration: item.duration || '03:00',
                              editingStyle: item.editingStyle || 'Cinematic',
                              mediaType: item.mediaType || 'video',
                              thumbnailUrl: item.thumbnailUrl || '/portfolio/wedding-film.svg',
                              videoUrl: item.videoUrl || '',
                              description: item.description || '',
                              featured: Boolean(item.featured),
                              isApproved: Boolean(item.isApproved),
                            });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setDeleteId(item._id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete portfolio item"
        message="Remove this item from the portfolio catalog?"
        confirmLabel="Delete item"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId('')}
      />
    </div>
  );
}
