// Client portal: lists client's own projects, tracks 8-step editing progress, files, and revisions.
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR } from '../api/format';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';

const PROGRESS_STEPS = [
  'Request Submitted',
  'Request Confirmed',
  'Raw Files Received',
  'Editing Started',
  'First Draft Ready',
  'Client Review',
  'Revisions',
  'Final Delivery',
];

function getStepIndex(status, fileCount) {
  if (status === 'paid' || status === 'completed' || status === 'delivered') return 7;
  if (status === 'revision_required') return 6;
  if (status === 'review' || status === 'in_review' || status === 'approved') return 5;
  if (status === 'editing') return 3;
  if (status === 'confirmed' || status === 'payment_pending') return fileCount > 0 ? 2 : 1;
  return 0;
}

export default function ClientPortal() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [files, setFiles] = useState([]);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [revNote, setRevNote] = useState('');
  const [revError, setRevError] = useState('');
  const [submittingRev, setSubmittingRev] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const req = id
      ? api.get(`/client-portal/projects/${id}`)
      : api.get('/client-portal/projects');

    req
      .then((res) => {
        if (!active) return;
        if (id) {
          setDetail(res.data);
        } else {
          setProjects(res.data.projects || []);
          setFiles(res.data.files || []);
        }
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
  }, [id]);

  const handleDownload = async (file) => {
    try {
      const res = await api.get(`/files/${file._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.originalName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(getApiError(err).message);
    }
  };

  const handleRevisionSubmit = async (e) => {
    e.preventDefault();
    if (!revNote.trim()) {
      setRevError('Please enter your revision notes');
      return;
    }

    setSubmittingRev(true);
    setRevError('');
    try {
      const res = await api.post(`/client-portal/projects/${id}/revisions`, {
        note: revNote.trim(),
      });
      setDetail((prev) => ({ ...prev, project: res.data.project }));
      setRevNote('');
      showToast('Revision request sent.');
    } catch (err) {
      setRevError(getApiError(err).message);
    } finally {
      setSubmittingRev(false);
    }
  };

  if (loading) return <p className="status-message">Loading your workspace...</p>;
  if (error) return <div className="alert alert-error">{error}</div>;

  if (id && detail) {
    const { project, files: projFiles } = detail;
    const stepIdx = getStepIndex(project.status, projFiles.length);

    return (
      <div>
        <div className="page-header">
          <div>
            <Link to="/portal" className="muted">&larr; Back to My Projects</Link>
            <h2 style={{ marginTop: '0.25rem' }}>{project.title}</h2>
          </div>
          <div className="actions">
            <Link to={`/portal/projects/${id}/invoice`} className="btn btn-secondary btn-sm">
              View invoice
            </Link>
            <Link to="/payments" className="btn btn-primary btn-sm">
              Payments
            </Link>
            <StatusBadge status={project.status} />
          </div>
        </div>

        <section className="card">
          <h2>Editing progress</h2>
          <div className="grid-stats" style={{ marginBottom: 0 }}>
            {PROGRESS_STEPS.map((label, idx) => (
              <div
                key={label}
                className={`wizard-step-pill ${
                  idx === stepIdx ? 'active' : idx < stepIdx ? 'done' : ''
                }`}
              >
                {idx + 1}. {label}
              </div>
            ))}
          </div>
        </section>

        <div className="grid-two">
          <section className="card">
            <h2>Project files ({projFiles.length})</h2>
            {projFiles.length === 0 ? (
              <p className="muted">No files uploaded for this project yet.</p>
            ) : (
              <ul className="list-plain">
                {projFiles.map((file) => (
                  <li key={file._id}>
                    <div>
                      <strong>{file.originalName}</strong>
                      <div className="muted" style={{ textTransform: 'capitalize' }}>
                        {file.kind} &middot; {(file.sizeBytes / 1024).toFixed(1)} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleDownload(file)}
                    >
                      Download
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <h2>Revisions ({project.revisions.length})</h2>
            <form onSubmit={handleRevisionSubmit} className="form-grid" style={{ marginBottom: '1rem' }} noValidate>
              <div className="form-group">
                <label htmlFor="client-rev-note">Request a revision</label>
                <textarea
                  id="client-rev-note"
                  rows={2}
                  value={revNote}
                  onChange={(e) => {
                    setRevNote(e.target.value);
                    setRevError('');
                  }}
                  placeholder="Describe the changes you want..."
                />
                {revError && <span className="field-error">{revError}</span>}
              </div>
              <div>
                <button type="submit" className="btn btn-primary btn-sm" disabled={submittingRev}>
                  {submittingRev ? 'Sending...' : 'Request revision'}
                </button>
              </div>
            </form>

            {project.revisions.length === 0 ? (
              <p className="muted">No revisions requested yet.</p>
            ) : (
              <ul className="timeline">
                {project.revisions.map((rev) => (
                  <li key={rev._id} className="timeline-item">
                    <span className="timeline-dot" aria-hidden="true" />
                    <div className="timeline-row">
                      <div>
                        <div>{rev.note}</div>
                        <div className="muted">{formatDate(rev.requestedAt)}</div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h2>My editing projects ({projects.length})</h2>
        <div className="actions">
          <Link to="/payments" className="btn btn-secondary btn-sm">
            My Payments
          </Link>
          <Link to="/book-session" className="btn btn-secondary btn-sm">
            Book a Session
          </Link>
          <Link to="/book-video" className="btn btn-primary btn-sm">
            Book My Video
          </Link>
        </div>
      </div>

      <section className="card">
        {projects.length === 0 ? (
          <p className="muted">
            No editing projects yet. <Link to="/book-video">Submit your first video request.</Link>
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Category</th>
                  <th>Delivery target</th>
                  <th>Fee</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <Link to={`/portal/projects/${p._id}`}>
                        <strong>{p.title}</strong>
                      </Link>
                    </td>
                    <td>{p.category || 'General'}</td>
                    <td>{formatDate(p.deadline)}</td>
                    <td className="num">{formatINR(p.price)}</td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h2>My uploaded files ({files.length})</h2>
        {files.length === 0 ? (
          <p className="muted">No uploaded media files yet.</p>
        ) : (
          <ul className="list-plain">
            {files.map((file) => (
              <li key={file._id}>
                <div>
                  <strong>{file.originalName}</strong>
                  <div className="muted" style={{ textTransform: 'capitalize' }}>
                    {file.kind} &middot; {formatDate(file.createdAt)}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleDownload(file)}
                >
                  Download
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
