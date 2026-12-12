// Client detail & complete history profile: contact details, billing summary, unified timeline, files, payments & appointments.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR, getDeadlineChip } from '../api/format';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';

export default function ClientDetail() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [tab, setTab] = useState('timeline');
  const [feedbackForm, setFeedbackForm] = useState({ rating: '', feedback: '', status: 'active' });
  const [savingMeta, setSavingMeta] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadClient = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/clients/${id}`);
      setData(res.data);
      const c = res.data.client;
      setFeedbackForm({
        rating: c.rating ? String(c.rating) : '',
        feedback: c.feedback || '',
        status: c.status || 'active',
      });
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClient();
  }, [id]);

  const handleSaveFeedback = async (e) => {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const payload = {
        status: feedbackForm.status,
        feedback: feedbackForm.feedback,
      };
      if (feedbackForm.rating) payload.rating = Number(feedbackForm.rating);
      await api.put(`/clients/${id}`, payload);
      showToast('Client profile updated.');
      await loadClient();
    } catch (err) {
      showToast(getApiError(err).message);
    } finally {
      setSavingMeta(false);
    }
  };

  if (loading && !data) return <p className="status-message">Loading client history...</p>;

  if (error) {
    return (
      <section className="card">
        <div className="alert alert-error">{error}</div>
        <Link to="/clients">&larr; Back to clients</Link>
      </section>
    );
  }

  const { client, summary, projects = [], payments = [], appointments = [], files = [], timeline = [] } = data;
  const completedCount = projects.filter((p) => ['paid', 'completed'].includes(p.status)).length;
  const activeCount = projects.filter((p) => !['paid', 'completed', 'delivered'].includes(p.status)).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/clients" className="muted">&larr; Back to clients</Link>
          <h2 style={{ marginTop: '0.25rem', marginBottom: '0.2rem' }}>{client.name}</h2>
          <div className="muted">
            {[client.company, client.category].filter(Boolean).join(' · ') || 'Client profile'} &middot;{' '}
            <span style={{ textTransform: 'capitalize' }}>{client.status || 'active'}</span>
          </div>
        </div>
        <Link to="/projects" className="btn btn-primary btn-sm">Add project</Link>
      </div>

      <div className="grid-stats">
        <div className="card stat-card">
          <div className="stat-label">Total billed</div>
          <div className="stat-value num">{formatINR(summary.totalBilled)}</div>
          <div className="muted">All projects combined</div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">Total paid</div>
          <div className="stat-value num">{formatINR(summary.totalPaid)}</div>
          <div className="muted">{completedCount} completed</div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">Outstanding</div>
          <div className={`stat-value num ${summary.outstanding > 0 ? 'stat-value-danger' : ''}`}>
            {formatINR(summary.outstanding)}
          </div>
          <div className="muted">Unpaid balance</div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">Projects ({summary.projectCount})</div>
          <div className="stat-value num">{activeCount} active</div>
          <div className="muted">Client since {formatDate(client.createdAt)}</div>
        </div>
      </div>

      <div className="grid-two">
        <section className="card">
          <h2>Contact &amp; brand info</h2>
          <ul className="list-plain">
            <li><span className="muted">Email</span><strong>{client.email || '—'}</strong></li>
            <li><span className="muted">Phone</span><strong>{client.phone || '—'}</strong></li>
            <li><span className="muted">Company / Brand</span><strong>{client.company || '—'}</strong></li>
            <li><span className="muted">Category</span><strong>{client.category || '—'}</strong></li>
            <li><span className="muted">Notes</span><span>{client.notes || '—'}</span></li>
          </ul>
        </section>

        <section className="card">
          <h2>Feedback &amp; status</h2>
          <form onSubmit={handleSaveFeedback} className="form-grid">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="cl-status">Client status</label>
                <select
                  id="cl-status"
                  value={feedbackForm.status}
                  onChange={(e) => setFeedbackForm({ ...feedbackForm, status: e.target.value })}
                >
                  <option value="active">Active</option>
                  <option value="vip">VIP / Repeat</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="cl-rating">Rating (1-5)</label>
                <select
                  id="cl-rating"
                  value={feedbackForm.rating}
                  onChange={(e) => setFeedbackForm({ ...feedbackForm, rating: e.target.value })}
                >
                  <option value="">No rating yet</option>
                  <option value="5">5 - Excellent</option>
                  <option value="4">4 - Great</option>
                  <option value="3">3 - Good</option>
                  <option value="2">2 - Fair</option>
                  <option value="1">1 - Needs work</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="cl-feedback">Client feedback / notes</label>
              <textarea
                id="cl-feedback"
                rows={2}
                value={feedbackForm.feedback}
                onChange={(e) => setFeedbackForm({ ...feedbackForm, feedback: e.target.value })}
                placeholder="Client feedback on delivered edits..."
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={savingMeta}>
                {savingMeta ? 'Saving...' : 'Save feedback'}
              </button>
            </div>
          </form>
        </section>
      </div>

      <section className="card">
        <div className="chip-group" style={{ marginBottom: '1rem' }}>
          {[
            ['timeline', `Interaction Timeline (${timeline.length})`],
            ['projects', `Projects & Instructions (${projects.length})`],
            ['payments', `Payments (${payments.length})`],
            ['appointments', `Appointments (${appointments.length})`],
            ['files', `Uploaded Files (${files.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`chip ${tab === key ? 'active' : ''}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'timeline' && (
          timeline.length === 0 ? (
            <p className="muted">No interaction history recorded for this client yet.</p>
          ) : (
            <ul className="timeline">
              {timeline.map((event) => (
                <li key={event.id} className="timeline-item">
                  <span className="timeline-dot" aria-hidden="true" />
                  <div className="timeline-row">
                    <div>
                      <strong>{event.title}</strong>
                      <div className="muted">{event.detail}</div>
                      <div className="muted" style={{ fontSize: '0.8rem' }}>{formatDate(event.date)}</div>
                    </div>
                    {event.link && (
                      <Link to={event.link} className="btn btn-secondary btn-sm">Open</Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )
        )}

        {tab === 'projects' && (
          projects.length === 0 ? (
            <p className="muted">No projects for this client yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Specs &amp; Subtitles</th>
                    <th>Deadline</th>
                    <th style={{ textAlign: 'right' }}>Price</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((proj) => {
                    const chip = getDeadlineChip(proj.deadline, proj.status);
                    return (
                      <tr key={proj._id}>
                        <td>
                          <Link to={`/projects/${proj._id}`}><strong>{proj.title}</strong></Link>
                          <div className="muted">{proj.category || 'General'} &middot; {proj.revisions?.length || 0} revision(s)</div>
                        </td>
                        <td className="muted">
                          {proj.editingSpecs?.style || 'Standard'} &middot;{' '}
                          {proj.subtitleSpecs?.needed ? `${proj.subtitleSpecs.language || 'Subtitled'}` : 'No subtitles'}
                        </td>
                        <td>
                          <div>{formatDate(proj.deadline)}</div>
                          {chip && <span className={`chip chip-${chip.tone}`}>{chip.label}</span>}
                        </td>
                        <td className="num" style={{ textAlign: 'right' }}>{formatINR(proj.price)}</td>
                        <td><StatusBadge status={proj.status} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'payments' && (
          payments.length === 0 ? (
            <p className="muted">No individual payment transactions logged for this client yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Invoice</th>
                    <th>Project</th>
                    <th>Method</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((pay) => (
                    <tr key={pay._id}>
                      <td>{formatDate(pay.paidAt || pay.createdAt)}</td>
                      <td className="num">{pay.invoiceNumber}</td>
                      <td>{pay.project?.title || '—'}</td>
                      <td style={{ textTransform: 'uppercase' }}>{pay.method}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatINR(pay.amount)}</td>
                      <td><StatusBadge status={pay.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'appointments' && (
          appointments.length === 0 ? (
            <p className="muted">No appointments scheduled with this client yet.</p>
          ) : (
            <ul className="list-plain">
              {appointments.map((appt) => (
                <li key={appt._id}>
                  <div>
                    <strong>{appt.type}</strong> ({appt.meetingType})
                    <div className="muted">{new Date(appt.startTime).toLocaleString('en-IN')}</div>
                  </div>
                  <StatusBadge status={appt.status} />
                </li>
              ))}
            </ul>
          )
        )}

        {tab === 'files' && (
          files.length === 0 ? (
            <p className="muted">No uploaded files associated with this client yet.</p>
          ) : (
            <ul className="list-plain">
              {files.map((file) => (
                <li key={file._id}>
                  <div>
                    <strong>{file.originalName}</strong>
                    <div className="muted">
                      {file.kind} &middot; {file.project?.title || 'Project'} &middot; {formatDate(file.createdAt)}
                    </div>
                  </div>
                  <span className="num muted">{(file.sizeBytes / 1024).toFixed(1)} KB</span>
                </li>
              ))}
            </ul>
          )
        )}
      </section>
    </div>
  );
}
