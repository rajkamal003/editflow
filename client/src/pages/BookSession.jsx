// Client appointment booking ("Book a Session") with live slot checks and appointment history.
import { useEffect, useState } from 'react';
import api, { getApiError } from '../api/axios';
import { formatDate } from '../api/format';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';

const APPOINTMENT_TYPES = [
  'Video Editing Consultation',
  'Project Discussion',
  'Wedding Film Discussion',
  'Editing Requirements Discussion',
  'Revision Discussion',
  'General Consultation',
  'Custom Session',
];

const MEETING_TYPES = ['Online Video Call', 'Phone Call', 'In-Person'];

const getTomorrowDate = () => {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
};

export default function BookSession() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [date, setDate] = useState(getTomorrowDate);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');

  const [projects, setProjects] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [pageError, setPageError] = useState('');

  const [form, setForm] = useState({
    type: APPOINTMENT_TYPES[0],
    meetingType: MEETING_TYPES[0],
    project: '',
    contactName: user?.name || '',
    contactEmail: user?.email || '',
    contactPhone: user?.phone || '',
    clientNotes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadSlots = async (targetDate) => {
    if (!targetDate) return;
    setSlotsLoading(true);
    setSelectedSlot('');
    try {
      const res = await api.get(`/appointments/slots?date=${targetDate}`);
      setSlots(res.data.slots || []);
    } catch (err) {
      setPageError(getApiError(err).message);
    } finally {
      setSlotsLoading(false);
    }
  };

  const loadData = async () => {
    setLoadingList(true);
    try {
      const [apptRes, projRes] = await Promise.all([
        api.get('/appointments'),
        api.get('/client-portal/projects'),
      ]);
      setAppointments(apptRes.data.appointments || []);
      setProjects(projRes.data.projects || []);
    } catch (err) {
      setPageError(getApiError(err).message);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadSlots(date);
  }, [date]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedSlot) {
      setFormError('Please select an available time slot');
      return;
    }
    if (!form.contactName.trim()) {
      setFormError('Contact name is required');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      await api.post('/appointments', {
        ...form,
        startTime: selectedSlot,
        project: form.project || undefined,
      });
      showToast('Session booked. Waiting for editor confirmation.');
      setForm((prev) => ({ ...prev, clientNotes: '' }));
      await Promise.all([loadData(), loadSlots(date)]);
    } catch (err) {
      setFormError(getApiError(err).message);
      loadSlots(date);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.patch(`/appointments/${cancelTarget._id}`, { status: 'cancelled' });
      showToast('Appointment cancelled.');
      setCancelTarget(null);
      await Promise.all([loadData(), loadSlots(date)]);
    } catch (err) {
      setPageError(getApiError(err).message);
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div>
      {pageError && <div className="alert alert-error">{pageError}</div>}

      <div className="grid-two">
        <section className="card">
          <h2>Book an editing session</h2>
          {formError && <div className="alert alert-error">{formError}</div>}

          <form onSubmit={handleBook} className="form-grid" noValidate>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="appt-type">Session type</label>
                <select
                  id="appt-type"
                  value={form.type}
                  onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
                >
                  {APPOINTMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="appt-meeting">Meeting format</label>
                <select
                  id="appt-meeting"
                  value={form.meetingType}
                  onChange={(e) => setForm((p) => ({ ...p, meetingType: e.target.value }))}
                >
                  {MEETING_TYPES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="appt-date">Choose date</label>
                <input
                  id="appt-date"
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label htmlFor="appt-project">Related project (optional)</label>
                <select
                  id="appt-project"
                  value={form.project}
                  onChange={(e) => setForm((p) => ({ ...p, project: e.target.value }))}
                >
                  <option value="">New consultation / general</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Available time slots (IST)</label>
              {slotsLoading ? (
                <p className="muted">Checking open slots...</p>
              ) : slots.length === 0 ? (
                <p className="muted">No available slots on this date. Try another day.</p>
              ) : (
                <div className="chip-bar" style={{ marginBottom: 0 }}>
                  {slots.map((slot) => (
                    <button
                      key={slot.startTime}
                      type="button"
                      className={`filter-chip num ${selectedSlot === slot.startTime ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedSlot(slot.startTime);
                        setFormError('');
                      }}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="appt-name">Your name *</label>
                <input
                  id="appt-name"
                  value={form.contactName}
                  onChange={(e) => setForm((p) => ({ ...p, contactName: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label htmlFor="appt-phone">Phone</label>
                <input
                  id="appt-phone"
                  value={form.contactPhone}
                  onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))}
                  placeholder="+91 90000 10001"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="appt-notes">Discussion notes</label>
              <textarea
                id="appt-notes"
                rows={2}
                value={form.clientNotes}
                onChange={(e) => setForm((p) => ({ ...p, clientNotes: e.target.value }))}
                placeholder="Share what you want to review during the call..."
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Booking...' : 'Confirm booking'}
              </button>
            </div>
          </form>
        </section>

        <section className="card">
          <h2>My appointments ({appointments.length})</h2>
          {loadingList ? (
            <p className="status-message">Loading appointments...</p>
          ) : appointments.length === 0 ? (
            <p className="muted">No appointments booked yet.</p>
          ) : (
            <ul className="list-plain">
              {appointments.map((appt) => (
                <li key={appt._id}>
                  <div>
                    <strong>{appt.type}</strong>
                    <div className="muted">
                      {formatDate(appt.startTime)} &middot;{' '}
                      {new Date(appt.startTime).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      ({appt.durationMinutes} min) &middot; {appt.meetingType}
                    </div>
                    {appt.meetingLink && (
                      <div style={{ marginTop: '0.2rem', fontSize: '0.84rem' }}>
                        Meeting link:{' '}
                        <a href={appt.meetingLink} target="_blank" rel="noreferrer">
                          {appt.meetingLink}
                        </a>
                      </div>
                    )}
                  </div>
                  <div className="actions">
                    <span className={`badge badge-${appt.status === 'confirmed' ? 'paid' : appt.status === 'cancelled' ? 'editing' : 'review'}`}>
                      {appt.status}
                    </span>
                    {appt.status !== 'cancelled' && appt.status !== 'completed' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setCancelTarget(appt)}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel appointment"
        message={cancelTarget ? `Cancel "${cancelTarget.type}"?` : ''}
        confirmLabel="Cancel session"
        busy={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
