// Calendar & Activities page: Month, Week, and Day views plus Activity CRUD.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, toInputDate } from '../api/format';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CATEGORIES = [
  { value: 'editing_deadline', label: 'Editing deadline' },
  { value: 'appointment', label: 'Appointment' },
  { value: 'delivery', label: 'Project delivery' },
  { value: 'payment_reminder', label: 'Payment reminder' },
  { value: 'revision_deadline', label: 'Revision deadline' },
  { value: 'consultation', label: 'Consultation' },
  { value: 'discussion', label: 'Project discussion' },
];

const CATEGORY_CLASS = {
  editing_deadline: 'badge-editing',
  appointment: 'badge-review',
  delivery: 'badge-delivered',
  payment_reminder: 'chip-danger',
  revision_deadline: 'badge-editing',
  consultation: 'badge-review',
  discussion: 'badge-paid',
};

const dateKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function Calendar() {
  const { showToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [viewMode, setViewMode] = useState('month'); // month | week | day
  const [cursor, setCursor] = useState(() => new Date());

  const [form, setForm] = useState({
    title: '',
    category: 'editing_deadline',
    date: dateKey(new Date()),
    client: '',
    project: '',
    notes: '',
  });
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [projRes, apptRes, actRes, clientRes] = await Promise.all([
        api.get('/projects'),
        api.get('/appointments'),
        api.get('/activities'),
        api.get('/clients'),
      ]);
      setProjects(projRes.data.projects || []);
      setAppointments(apptRes.data.appointments || []);
      setActivities(actRes.data.activities || []);
      setClients(clientRes.data.clients || []);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const unifiedEvents = useMemo(() => {
    const list = [];

    for (const p of projects) {
      if (!p.deadline) continue;
      list.push({
        id: `proj-${p._id}`,
        dateKey: dateKey(new Date(p.deadline)),
        title: `${p.title} (Deadline)`,
        category: p.status === 'delivered' ? 'delivery' : 'editing_deadline',
        link: `/projects/${p._id}`,
        badgeClass: `badge-${p.status}`,
      });
    }

    for (const a of appointments) {
      if (a.status === 'cancelled') continue;
      list.push({
        id: `appt-${a._id}`,
        dateKey: dateKey(new Date(a.startTime)),
        title: `${a.type}: ${a.contactName}`,
        category: 'appointment',
        link: '/appointments',
        badgeClass: 'badge-review',
      });
    }

    for (const act of activities) {
      list.push({
        id: `act-${act._id}`,
        dateKey: dateKey(new Date(act.date)),
        title: act.title,
        category: act.category,
        link: act.project ? `/projects/${act.project._id}` : null,
        badgeClass: CATEGORY_CLASS[act.category] || 'badge-review',
      });
    }

    return list;
  }, [projects, appointments, activities]);

  const eventsByDay = useMemo(() => {
    const map = new Map();
    for (const ev of unifiedEvents) {
      if (!map.has(ev.dateKey)) map.set(ev.dateKey, []);
      map.get(ev.dateKey).push(ev);
    }
    return map;
  }, [unifiedEvents]);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();

    if (viewMode === 'day') {
      return [{ date: cursor, key: dateKey(cursor), inMonth: true }];
    }

    if (viewMode === 'week') {
      const startOfWeek = new Date(cursor);
      startOfWeek.setDate(cursor.getDate() - cursor.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(startOfWeek);
        d.setDate(startOfWeek.getDate() + i);
        return { date: d, key: dateKey(d), inMonth: true };
      });
    }

    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const startDate = new Date(year, month, 1 - firstDayOfWeek);
    return Array.from({ length: 42 }, (_, idx) => {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + idx);
      return { date: d, key: dateKey(d), inMonth: d.getMonth() === month };
    });
  }, [cursor, viewMode]);

  const shiftCursor = (delta) => {
    setCursor((prev) => {
      const next = new Date(prev);
      if (viewMode === 'month') next.setMonth(prev.getMonth() + delta);
      else if (viewMode === 'week') next.setDate(prev.getDate() + delta * 7);
      else next.setDate(prev.getDate() + delta);
      return next;
    });
  };

  const handleSaveActivity = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.date) return;

    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        date: form.date,
        client: form.client || undefined,
        project: form.project || undefined,
        notes: form.notes.trim(),
      };

      if (editingId) {
        await api.put(`/activities/${editingId}`, payload);
        showToast('Activity updated.');
      } else {
        await api.post('/activities', payload);
        showToast('Activity added.');
      }
      setEditingId(null);
      setForm({
        title: '',
        category: 'editing_deadline',
        date: dateKey(new Date()),
        client: '',
        project: '',
        notes: '',
      });
      await loadAll();
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/activities/${deleteTarget._id}`);
      setActivities((prev) => prev.filter((a) => a._id !== deleteTarget._id));
      showToast('Activity deleted.');
      setDeleteTarget(null);
    } catch (err) {
      setError(getApiError(err).message);
      setDeleteTarget(null);
    }
  };

  const todayKey = dateKey(new Date());
  const headerLabel =
    viewMode === 'day'
      ? formatDate(cursor)
      : cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  if (loading) return <p className="status-message">Loading calendar...</p>;

  return (
    <div>
      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <div className="toolbar">
          <div className="actions">
            <h2 style={{ margin: 0 }}>{headerLabel}</h2>
            <div className="view-toggle" role="group" aria-label="Calendar view mode">
              {['month', 'week', 'day'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={viewMode === mode ? 'active' : ''}
                  style={{ textTransform: 'capitalize' }}
                  onClick={() => setViewMode(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div className="actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => shiftCursor(-1)}>
              &larr; Prev
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCursor(new Date())}>
              Today
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => shiftCursor(1)}>
              Next &rarr;
            </button>
          </div>
        </div>

        {viewMode !== 'day' && (
          <div className="calendar-weekdays">
            {WEEKDAYS.map((day) => (
              <div key={day} className="calendar-weekday">
                {day}
              </div>
            ))}
          </div>
        )}

        <div
          className="calendar-grid"
          style={viewMode === 'day' ? { gridTemplateColumns: '1fr' } : undefined}
        >
          {cells.map((cell) => {
            const items = eventsByDay.get(cell.key) || [];
            return (
              <div
                key={cell.key}
                className={`calendar-cell ${cell.inMonth ? '' : 'outside'} ${
                  cell.key === todayKey ? 'today' : ''
                }`}
              >
                <span className="calendar-day num">{cell.date.getDate()}</span>
                {items.map((ev) =>
                  ev.link ? (
                    <Link key={ev.id} to={ev.link} className={`calendar-pill ${ev.badgeClass}`} title={ev.title}>
                      {ev.title}
                    </Link>
                  ) : (
                    <span key={ev.id} className={`calendar-pill ${ev.badgeClass}`} title={ev.title}>
                      {ev.title}
                    </span>
                  )
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid-two">
        <section className="card">
          <h2>{editingId ? 'Edit activity' : 'Add calendar activity'}</h2>
          <form onSubmit={handleSaveActivity} className="form-grid">
            <div className="form-group">
              <label htmlFor="act-title">Title *</label>
              <input
                id="act-title"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Send payment reminder to Harsh"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="act-cat">Category</label>
                <select
                  id="act-cat"
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="act-date">Date *</label>
                <input
                  id="act-date"
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="act-client">Client (optional)</label>
                <select
                  id="act-client"
                  value={form.client}
                  onChange={(e) => setForm((p) => ({ ...p, client: e.target.value }))}
                >
                  <option value="">None</option>
                  {clients.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="act-project">Project (optional)</label>
                <select
                  id="act-project"
                  value={form.project}
                  onChange={(e) => setForm((p) => ({ ...p, project: e.target.value }))}
                >
                  <option value="">None</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="actions">
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Save activity' : 'Add activity'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditingId(null)}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="card">
          <h2>Custom activities ({activities.length})</h2>
          {activities.length === 0 ? (
            <p className="muted">No custom activities added yet.</p>
          ) : (
            <ul className="list-plain">
              {activities.map((act) => (
                <li key={act._id}>
                  <div>
                    <strong>{act.title}</strong>
                    <div className="muted">
                      {formatDate(act.date)} &middot; {act.category.replace('_', ' ')}
                      {act.client?.name ? ` · ${act.client.name}` : ''}
                    </div>
                  </div>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setEditingId(act._id);
                        setForm({
                          title: act.title,
                          category: act.category,
                          date: toInputDate(act.date),
                          client: act.client?._id || '',
                          project: act.project?._id || '',
                          notes: act.notes || '',
                        });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setDeleteTarget(act)}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete activity"
        message={deleteTarget ? `Delete "${deleteTarget.title}"?` : ''}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
