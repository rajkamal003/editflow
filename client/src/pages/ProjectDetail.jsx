// Project detail page: status stepper, edit form, confirm delete, and revision timeline.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR, getDeadlineChip, toInputDate } from '../api/format';
import ConfirmDialog from '../components/ConfirmDialog';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';

const STEPPER_STAGES = ['editing', 'review', 'delivered', 'paid'];
const STATUSES = [
  'submitted',
  'awaiting_confirmation',
  'confirmed',
  'payment_pending',
  'editing',
  'review',
  'in_review',
  'revision_required',
  'approved',
  'delivered',
  'paid',
  'completed',
];

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [project, setProject] = useState(null);
  const [clients, setClients] = useState([]);
  const [files, setFiles] = useState([]);
  const [deliverableUploading, setDeliverableUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [form, setForm] = useState({ client: '', title: '', deadline: '', price: '', status: 'editing' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [addingRevision, setAddingRevision] = useState(false);

  const [confirmProjectDelete, setConfirmProjectDelete] = useState(false);
  const [revisionToDelete, setRevisionToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const syncForm = (proj) => {
    setProject(proj);
    setForm({
      client: proj.client?._id || proj.client || '',
      title: proj.title || '',
      deadline: toInputDate(proj.deadline),
      price: String(proj.price ?? ''),
      status: proj.status || 'editing',
    });
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get(`/projects/${id}`),
      api.get('/clients'),
      api.get(`/files/project/${id}`),
    ])
      .then(([projRes, clientRes, fileRes]) => {
        if (!active) return;
        syncForm(projRes.data.project);
        setClients(clientRes.data.clients);
        setFiles(fileRes.data.files || []);
      })
      .catch((err) => {
        if (active) setPageError(getApiError(err).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const validateForm = () => {
    const next = {};
    if (!form.client) next.client = 'Please select a client';
    if (!form.title.trim()) next.title = 'Title is required';
    if (!form.deadline) next.deadline = 'Deadline is required';
    if (form.price === '' || Number(form.price) < 0) {
      next.price = 'Price must be 0 or greater';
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

  const handleSave = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    setFormError('');
    try {
      const res = await api.put(`/projects/${id}`, {
        client: form.client,
        title: form.title.trim(),
        deadline: form.deadline,
        price: Number(form.price),
        status: form.status,
      });
      syncForm(res.data.project);
      showToast('Project updated.');
    } catch (err) {
      const parsed = getApiError(err);
      setFormError(parsed.message);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors(parsed.fieldErrors);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleStepStatus = async (nextStatus) => {
    if (nextStatus === project.status || saving) return;
    setSaving(true);
    setPageError('');
    try {
      const res = await api.put(`/projects/${id}`, { status: nextStatus });
      syncForm(res.data.project);
      showToast(`Status changed to ${nextStatus}.`);
    } catch (err) {
      setPageError(getApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteProject = async () => {
    setDeleting(true);
    try {
      await api.delete(`/projects/${id}`);
      showToast('Project deleted.');
      navigate('/projects', { replace: true });
    } catch (err) {
      setPageError(getApiError(err).message);
      setConfirmProjectDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddRevision = async (e) => {
    e.preventDefault();
    if (!note.trim()) {
      setNoteError('Revision note is required');
      return;
    }

    setAddingRevision(true);
    setNoteError('');
    try {
      const res = await api.post(`/projects/${id}/revisions`, { note: note.trim() });
      setProject(res.data.project);
      setNote('');
      showToast('Revision logged.');
    } catch (err) {
      const parsed = getApiError(err);
      setNoteError(parsed.fieldErrors.note || parsed.message);
    } finally {
      setAddingRevision(false);
    }
  };

  const confirmDeleteRevision = async () => {
    if (!revisionToDelete) return;
    setDeleting(true);
    setPageError('');
    try {
      const res = await api.delete(`/projects/${id}/revisions/${revisionToDelete._id}`);
      setProject(res.data.project);
      setRevisionToDelete(null);
      showToast('Revision removed.');
    } catch (err) {
      setPageError(getApiError(err).message);
      setRevisionToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadFile = async (file) => {
    try {
      const res = await api.get(`/files/${file._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.originalName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPageError(getApiError(err).message);
    }
  };

  const handleUploadDeliverable = async (e) => {
    const picked = Array.from(e.target.files || []);
    if (picked.length === 0) return;

    setDeliverableUploading(true);
    setPageError('');
    try {
      const fd = new FormData();
      fd.append('projectId', id);
      fd.append('kind', 'deliverable');
      picked.forEach((f) => fd.append('files', f));
      const res = await api.post('/files/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFiles((prev) => [...(res.data.files || []), ...prev]);
      showToast('Final deliverable uploaded.');
    } catch (err) {
      setPageError(getApiError(err).message);
    } finally {
      setDeliverableUploading(false);
      e.target.value = '';
    }
  };

  if (loading) return <p className="status-message">Loading project...</p>;

  if (pageError && !project) {
    return (
      <section className="card">
        <div className="alert alert-error">{pageError}</div>
        <Link to="/projects">&larr; Back to projects</Link>
      </section>
    );
  }

  const currentIdx = STEPPER_STAGES.indexOf(project.status);
  const chip = getDeadlineChip(project.deadline, project.status);

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/projects" className="muted">
            &larr; Back to projects
          </Link>
          <h2 style={{ marginTop: '0.25rem' }}>{project.title}</h2>
        </div>
        <div className="actions">
          {chip && <span className={`chip chip-${chip.tone}`}>{chip.label}</span>}
          <StatusBadge status={project.status} />
          <Link to={`/projects/${id}/invoice`} className="btn btn-secondary btn-sm">
            View invoice
          </Link>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setConfirmProjectDelete(true)}
          >
            Delete project
          </button>
        </div>
      </div>

      {pageError && <div className="alert alert-error">{pageError}</div>}

      <section className="card">
        <div className="form-row">
          <div>
            <div className="muted">Client</div>
            <div>
              {project.client?._id ? (
                <Link to={`/clients/${project.client._id}`}>
                  <strong>{project.client.name}</strong>
                </Link>
              ) : (
                '—'
              )}
            </div>
          </div>
          <div>
            <div className="muted">Deadline</div>
            <div><strong>{formatDate(project.deadline)}</strong></div>
          </div>
          <div>
            <div className="muted">Price</div>
            <div className="num"><strong>{formatINR(project.price)}</strong></div>
          </div>
          <div>
            <div className="muted">Paid on</div>
            <div><strong>{project.paidAt ? formatDate(project.paidAt) : 'Not paid yet'}</strong></div>
          </div>
        </div>

        <div className="stepper" role="group" aria-label="Project status workflow">
          {STEPPER_STAGES.map((stage, idx) => {
            const cls =
              idx === currentIdx ? 'step-btn current' : idx < currentIdx ? 'step-btn done' : 'step-btn';
            return (
              <button
                key={stage}
                type="button"
                className={cls}
                disabled={saving}
                onClick={() => handleStepStatus(stage)}
              >
                {idx + 1}. {stage}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid-two">
        <section className="card">
          <h2>Edit details</h2>
          {formError && <div className="alert alert-error">{formError}</div>}

          <form onSubmit={handleSave} className="form-grid" noValidate>
            <div className="form-group">
              <label htmlFor="client">Client</label>
              <select id="client" name="client" value={form.client} onChange={handleChange}>
                {clients.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.client && <span className="field-error">{errors.client}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="title">Title</label>
              <input id="title" name="title" value={form.title} onChange={handleChange} />
              {errors.title && <span className="field-error">{errors.title}</span>}
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="deadline">Deadline</label>
                <input
                  id="deadline"
                  name="deadline"
                  type="date"
                  value={form.deadline}
                  onChange={handleChange}
                />
                {errors.deadline && <span className="field-error">{errors.deadline}</span>}
              </div>

              <div className="form-group">
                <label htmlFor="price">Price (INR)</label>
                <input
                  id="price"
                  name="price"
                  type="number"
                  min="0"
                  value={form.price}
                  onChange={handleChange}
                />
                {errors.price && <span className="field-error">{errors.price}</span>}
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="status">Status</label>
              <select id="status" name="status" value={form.status} onChange={handleChange}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </section>

        <section className="card">
          <h2>Revision timeline ({project.revisions.length})</h2>

          <form onSubmit={handleAddRevision} className="form-grid" style={{ marginBottom: '1.25rem' }} noValidate>
            <div className="form-group">
              <label htmlFor="revision-note">Log a revision request</label>
              <textarea
                id="revision-note"
                rows={2}
                value={note}
                onChange={(e) => {
                  setNote(e.target.value);
                  setNoteError('');
                }}
                placeholder="e.g. Trim intro by 3 seconds and lower music under dialogue"
              />
              {noteError && <span className="field-error">{noteError}</span>}
            </div>
            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={addingRevision}>
                {addingRevision ? 'Adding...' : 'Add revision'}
              </button>
            </div>
          </form>

          {project.revisions.length === 0 ? (
            <p className="muted">No revisions logged yet.</p>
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
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setRevisionToDelete(rev)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmProjectDelete}
        title="Delete project"
        message={`Delete "${project.title}" and all its revisions? This cannot be undone.`}
        busy={deleting}
        onConfirm={confirmDeleteProject}
        onCancel={() => setConfirmProjectDelete(false)}
      />

      <ConfirmDialog
        open={Boolean(revisionToDelete)}
        title="Remove revision"
        message="Remove this revision note from the project?"
        confirmLabel="Remove"
        busy={deleting}
        onConfirm={confirmDeleteRevision}
        onCancel={() => setRevisionToDelete(null)}
      />

      <section className="card" style={{ marginTop: '1.25rem' }}>
        <div className="page-header" style={{ marginBottom: '0.75rem' }}>
          <h2>Media files & final deliverables ({files.length})</h2>
          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
            <span>{deliverableUploading ? 'Uploading...' : 'Upload deliverable'}</span>
            <input
              type="file"
              multiple
              style={{ display: 'none' }}
              disabled={deliverableUploading}
              onChange={handleUploadDeliverable}
            />
          </label>
        </div>

        {files.length === 0 ? (
          <p className="muted">No raw media or deliverable files uploaded for this project yet.</p>
        ) : (
          <ul className="list-plain">
            {files.map((file) => (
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
                  onClick={() => handleDownloadFile(file)}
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
