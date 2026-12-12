// Admin appointments manager and studio availability configuration.
import { useEffect, useState } from 'react';
import api, { getApiError } from '../api/axios';
import { formatDate } from '../api/format';
import { useToast } from '../components/Toast';

const DAY_LABELS = [
  { num: 0, label: 'Sun' },
  { num: 1, label: 'Mon' },
  { num: 2, label: 'Tue' },
  { num: 3, label: 'Wed' },
  { num: 4, label: 'Thu' },
  { num: 5, label: 'Fri' },
  { num: 6, label: 'Sat' },
];

const STATUSES = ['pending', 'confirmed', 'rescheduled', 'completed', 'cancelled'];

export default function AdminAppointments() {
  const { showToast } = useToast();

  const [appointments, setAppointments] = useState([]);
  const [availability, setAvailability] = useState({
    workingDays: [1, 2, 3, 4, 5, 6],
    startHour: 10,
    endHour: 19,
    slotDurationMinutes: 30,
    blockedDatesText: '',
  });
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingAvail, setSavingAvail] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({
    status: 'confirmed',
    meetingLink: '',
    adminNotes: '',
    startTime: '',
  });

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [apptRes, availRes] = await Promise.all([
        api.get('/appointments'),
        api.get('/appointments/availability'),
      ]);
      setAppointments(apptRes.data.appointments || []);
      const a = availRes.data.availability;
      if (a) {
        setAvailability({
          workingDays: a.workingDays || [1, 2, 3, 4, 5, 6],
          startHour: a.startHour ?? 10,
          endHour: a.endHour ?? 19,
          slotDurationMinutes: a.slotDurationMinutes ?? 30,
          blockedDatesText: (a.blockedDates || []).join(', '),
        });
      }
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveAvailability = async (e) => {
    e.preventDefault();
    setSavingAvail(true);
    setError('');
    try {
      const blockedDates = availability.blockedDatesText
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));

      await api.put('/appointments/availability', {
        workingDays: availability.workingDays,
        startHour: Number(availability.startHour),
        endHour: Number(availability.endHour),
        slotDurationMinutes: Number(availability.slotDurationMinutes),
        blockedDates,
      });
      showToast('Availability updated.');
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setSavingAvail(false);
    }
  };

  const toggleDay = (dayNum) => {
    setAvailability((prev) => {
      const exists = prev.workingDays.includes(dayNum);
      return {
        ...prev,
        workingDays: exists
          ? prev.workingDays.filter((d) => d !== dayNum)
          : [...prev.workingDays, dayNum].sort(),
      };
    });
  };

  const startManage = (appt) => {
    setEditingId(appt._id);
    setEditDraft({
      status: appt.status,
      meetingLink: appt.meetingLink || '',
      adminNotes: appt.adminNotes || '',
      startTime: appt.startTime ? new Date(appt.startTime).toISOString().slice(0, 16) : '',
    });
  };

  const handleUpdateAppointment = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        status: editDraft.status,
        meetingLink: editDraft.meetingLink,
        adminNotes: editDraft.adminNotes,
      };
      if (editDraft.startTime) {
        payload.startTime = new Date(editDraft.startTime).toISOString();
      }
      const res = await api.patch(`/appointments/${editingId}`, payload);
      setAppointments((prev) =>
        prev.map((a) => (a._id === editingId ? res.data.appointment : a))
      );
      setEditingId(null);
      showToast('Appointment updated.');
    } catch (err) {
      setError(getApiError(err).message);
    }
  };

  const visible = statusFilter
    ? appointments.filter((a) => a.status === statusFilter)
    : appointments;

  return (
    <div>
      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <h2>Studio availability</h2>
        <form onSubmit={handleSaveAvailability} className="form-grid">
          <div className="form-group">
            <label>Working days</label>
            <div className="chip-bar" style={{ marginBottom: 0 }}>
              {DAY_LABELS.map((d) => (
                <button
                  key={d.num}
                  type="button"
                  className={`filter-chip ${availability.workingDays.includes(d.num) ? 'active' : ''}`}
                  onClick={() => toggleDay(d.num)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="avail-start">Start hour (0-23 IST)</label>
              <input
                id="avail-start"
                type="number"
                min="0"
                max="22"
                value={availability.startHour}
                onChange={(e) => setAvailability((p) => ({ ...p, startHour: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label htmlFor="avail-end">End hour (1-24 IST)</label>
              <input
                id="avail-end"
                type="number"
                min="1"
                max="24"
                value={availability.endHour}
                onChange={(e) => setAvailability((p) => ({ ...p, endHour: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label htmlFor="avail-dur">Slot length (minutes)</label>
              <select
                id="avail-dur"
                value={availability.slotDurationMinutes}
                onChange={(e) =>
                  setAvailability((p) => ({ ...p, slotDurationMinutes: e.target.value }))
                }
              >
                <option value={30}>30 minutes</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="avail-blocked">Blocked dates (comma-separated YYYY-MM-DD)</label>
            <input
              id="avail-blocked"
              value={availability.blockedDatesText}
              onChange={(e) =>
                setAvailability((p) => ({ ...p, blockedDatesText: e.target.value }))
              }
              placeholder="2026-12-25, 2027-01-01"
            />
          </div>

          <div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingAvail}>
              {savingAvail ? 'Saving...' : 'Save availability'}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="toolbar">
          <h2 style={{ margin: 0 }}>Client bookings ({visible.length})</h2>
          <select
            className="sort-select"
            aria-label="Filter bookings by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <p className="status-message">Loading bookings...</p>
        ) : visible.length === 0 ? (
          <p className="muted">No appointments match this filter.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Session</th>
                  <th>Client</th>
                  <th>Date & Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((appt) => (
                  <tr key={appt._id}>
                    <td>
                      <strong>{appt.type}</strong>
                      <div className="muted">{appt.meetingType}</div>
                    </td>
                    <td>
                      <div>{appt.contactName}</div>
                      <div className="muted">{appt.contactEmail}</div>
                    </td>
                    <td>
                      <div>{formatDate(appt.startTime)}</div>
                      <div className="muted num">
                        {new Date(appt.startTime).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${appt.status === 'confirmed' || appt.status === 'completed' ? 'paid' : appt.status === 'cancelled' ? 'editing' : 'review'}`}>
                        {appt.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => startManage(appt)}
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingId && (
        <section className="card">
          <h2>Update appointment</h2>
          <form onSubmit={handleUpdateAppointment} className="form-grid">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="edit-status">Status</label>
                <select
                  id="edit-status"
                  value={editDraft.status}
                  onChange={(e) => setEditDraft((p) => ({ ...p, status: e.target.value }))}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="edit-time">Date & Time (UTC)</label>
                <input
                  id="edit-time"
                  type="datetime-local"
                  value={editDraft.startTime}
                  onChange={(e) => setEditDraft((p) => ({ ...p, startTime: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="edit-link">Meeting link (Google Meet / Zoom URL)</label>
              <input
                id="edit-link"
                value={editDraft.meetingLink}
                onChange={(e) => setEditDraft((p) => ({ ...p, meetingLink: e.target.value }))}
                placeholder="https://meet.google.com/..."
              />
            </div>

            <div className="form-group">
              <label htmlFor="edit-notes">Private editor notes</label>
              <textarea
                id="edit-notes"
                rows={2}
                value={editDraft.adminNotes}
                onChange={(e) => setEditDraft((p) => ({ ...p, adminNotes: e.target.value }))}
              />
            </div>

            <div className="actions">
              <button type="submit" className="btn btn-primary btn-sm">
                Save changes
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditingId(null)}
              >
                Close
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
