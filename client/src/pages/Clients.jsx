// Client management page: searchable cards with billing summaries, add/edit form, and confirm delete.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatINR } from '../api/format';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY_FORM = { name: '', email: '', phone: '', notes: '' };

export default function Clients() {
  const { showToast } = useToast();

  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadClients = async () => {
    setLoading(true);
    setPageError('');
    try {
      const res = await api.get('/clients');
      setClients(res.data.clients);
    } catch (err) {
      setPageError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, []);

  const visibleClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q)
    );
  }, [clients, search]);

  const validateForm = () => {
    const next = {};
    if (!form.name.trim()) {
      next.name = 'Client name is required';
    }
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) {
      next.email = 'Enter a valid email address';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setFormError('');
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setErrors({});
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setFormError('');
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        notes: form.notes.trim(),
      };

      if (editingId) {
        await api.put(`/clients/${editingId}`, payload);
        showToast('Client updated.');
      } else {
        await api.post('/clients', payload);
        showToast('Client added.');
      }
      resetForm();
      await loadClients();
    } catch (err) {
      const parsed = getApiError(err);
      setFormError(parsed.message);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors(parsed.fieldErrors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (client) => {
    setEditingId(client._id);
    setForm({
      name: client.name || '',
      email: client.email || '',
      phone: client.phone || '',
      notes: client.notes || '',
    });
    setErrors({});
    setFormError('');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setPageError('');
    try {
      await api.delete(`/clients/${deleteTarget._id}`);
      setClients((prev) => prev.filter((c) => c._id !== deleteTarget._id));
      if (editingId === deleteTarget._id) resetForm();
      showToast('Client deleted.');
      setDeleteTarget(null);
    } catch (err) {
      setPageError(getApiError(err).message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      {pageError && <div className="alert alert-error">{pageError}</div>}

      <section className="card">
        <h2>{editingId ? 'Edit client' : 'Add client'}</h2>
        {formError && <div className="alert alert-error">{formError}</div>}

        <form onSubmit={handleSubmit} className="form-grid" noValidate>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="name">Name *</label>
              <input
                id="name"
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Sneha Kapoor"
              />
              {errors.name && <span className="field-error">{errors.name}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="sneha.kapoor@example.com"
              />
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="phone">Phone</label>
              <input
                id="phone"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="+91 90000 10001"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="notes">Notes</label>
            <textarea
              id="notes"
              name="notes"
              rows={2}
              value={form.notes}
              onChange={handleChange}
              placeholder="Export preferences, feedback channel, billing notes..."
            />
          </div>

          <div className="actions">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : editingId ? 'Save changes' : 'Add client'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card">
        <div className="toolbar">
          <h2 style={{ margin: 0 }}>All clients ({visibleClients.length})</h2>
          <input
            type="search"
            className="search-input"
            aria-label="Search clients"
            placeholder="Search name, email, or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="status-message">Loading clients...</p>
        ) : clients.length === 0 ? (
          <p className="status-message">No clients yet. Add your first one above.</p>
        ) : visibleClients.length === 0 ? (
          <p className="status-message">No clients match your search.</p>
        ) : (
          <div className="client-grid">
            {visibleClients.map((client) => {
              const summary = client.summary || {
                projectCount: 0,
                totalBilled: 0,
                outstanding: 0,
              };
              return (
                <article key={client._id} className="client-card">
                  <div>
                    <div className="actions" style={{ justifyContent: 'space-between' }}>
                      <Link to={`/clients/${client._id}`}>
                        <strong style={{ fontSize: '1.02rem' }}>{client.name}</strong>
                      </Link>
                      <span className="muted num">
                        {summary.projectCount} {summary.projectCount === 1 ? 'project' : 'projects'}
                      </span>
                    </div>
                    <div className="muted" style={{ marginTop: '0.25rem' }}>
                      {client.email || 'No email'} {client.phone ? `· ${client.phone}` : ''}
                    </div>
                    {client.notes && (
                      <p className="muted" style={{ margin: '0.4rem 0 0' }}>
                        {client.notes}
                      </p>
                    )}
                  </div>

                  <div className="client-metrics">
                    <div>
                      <div className="muted">Total billed</div>
                      <strong className="num">{formatINR(summary.totalBilled)}</strong>
                    </div>
                    <div>
                      <div className="muted">Outstanding</div>
                      <strong className={`num ${summary.outstanding > 0 ? 'stat-value-danger' : ''}`}>
                        {formatINR(summary.outstanding)}
                      </strong>
                    </div>
                  </div>

                  <div className="actions">
                    <Link to={`/clients/${client._id}`} className="btn btn-secondary btn-sm">
                      View
                    </Link>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => startEdit(client)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setDeleteTarget(client)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete client"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? This cannot be undone.`
            : ''
        }
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
