// Projects page: Table + Kanban Board views, search, sort, status chips, quick moves, and CSV export.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR, getDeadlineChip } from '../api/format';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';

const STATUSES = ['editing', 'review', 'delivered', 'paid'];
const EMPTY_FORM = { client: '', title: '', deadline: '', price: '', status: 'editing' };

const escapeCsv = (value) => {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export default function Projects() {
  const { showToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [viewMode, setViewMode] = useState('table');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('deadline');
  const [updatingId, setUpdatingId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setPageError('');
    try {
      const [projRes, clientRes] = await Promise.all([api.get('/projects'), api.get('/clients')]);
      setProjects(projRes.data.projects);
      setClients(clientRes.data.clients);
    } catch (err) {
      setPageError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const statusCounts = useMemo(() => {
    const counts = { all: projects.length, editing: 0, review: 0, delivered: 0, paid: 0 };
    for (const p of projects) {
      counts[p.status] = (counts[p.status] || 0) + 1;
    }
    return counts;
  }, [projects]);

  const searchedAndSorted = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = projects.filter((p) => {
      if (!query) return true;
      const titleMatch = p.title.toLowerCase().includes(query);
      const clientMatch = (p.client?.name || '').toLowerCase().includes(query);
      return titleMatch || clientMatch;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
      return new Date(a.deadline) - new Date(b.deadline);
    });
  }, [projects, search, sortBy]);

  const tableProjects = useMemo(() => {
    if (!statusFilter) return searchedAndSorted;
    return searchedAndSorted.filter((p) => p.status === statusFilter);
  }, [searchedAndSorted, statusFilter]);

  const validateForm = () => {
    const next = {};
    if (!form.client) next.client = 'Please select a client';
    if (!form.title.trim()) next.title = 'Project title is required';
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setFormError('');
    try {
      const res = await api.post('/projects', {
        client: form.client,
        title: form.title.trim(),
        deadline: form.deadline,
        price: Number(form.price),
        status: form.status,
      });
      setForm(EMPTY_FORM);
      setProjects((prev) => [...prev, res.data.project]);
      showToast(`Project "${res.data.project.title}" added.`);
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

  const handleQuickStatus = async (projectId, nextStatus) => {
    const current = projects.find((p) => p._id === projectId);
    if (!current || current.status === nextStatus) return;

    setUpdatingId(projectId);
    setPageError('');
    try {
      const res = await api.put(`/projects/${projectId}`, { status: nextStatus });
      setProjects((prev) => prev.map((p) => (p._id === projectId ? res.data.project : p)));
      showToast(nextStatus === 'paid' ? 'Marked as paid.' : `Moved to ${nextStatus}.`);
    } catch (err) {
      setPageError(getApiError(err).message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Title', 'Client', 'Deadline', 'Price (INR)', 'Status', 'Revisions'];
    const rows = tableProjects.map((p) => [
      escapeCsv(p.title),
      escapeCsv(p.client?.name || ''),
      escapeCsv(formatDate(p.deadline)),
      escapeCsv(p.price),
      escapeCsv(p.status),
      escapeCsv(p.revisions?.length || 0),
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'editflow-projects.csv';
    link.click();
    URL.revokeObjectURL(url);
    showToast('CSV exported.');
  };

  const handleDropOnColumn = (e, targetStatus) => {
    e.preventDefault();
    setDragOverCol('');
    const projectId = e.dataTransfer.getData('text/plain');
    if (projectId) {
      handleQuickStatus(projectId, targetStatus);
    }
  };

  return (
    <div>
      {pageError && <div className="alert alert-error">{pageError}</div>}

      <section className="card">
        <h2>New project</h2>
        {!loading && clients.length === 0 ? (
          <p className="muted">
            No clients yet. <Link to="/clients">Add a client first</Link> before creating a project.
          </p>
        ) : (
          <>
            {formError && <div className="alert alert-error">{formError}</div>}
            <form onSubmit={handleSubmit} className="form-grid" noValidate>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="client">Client *</label>
                  <select id="client" name="client" value={form.client} onChange={handleChange}>
                    <option value="">Select client...</option>
                    {clients.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {errors.client && <span className="field-error">{errors.client}</span>}
                </div>

                <div className="form-group">
                  <label htmlFor="title">Title *</label>
                  <input
                    id="title"
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder="Product launch teaser"
                  />
                  {errors.title && <span className="field-error">{errors.title}</span>}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="deadline">Deadline *</label>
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
                  <label htmlFor="price">Price (INR) *</label>
                  <input
                    id="price"
                    name="price"
                    type="number"
                    min="0"
                    value={form.price}
                    onChange={handleChange}
                    placeholder="15000"
                  />
                  {errors.price && <span className="field-error">{errors.price}</span>}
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
              </div>

              <div>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Adding...' : 'Add project'}
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      <section className="card">
        <div className="toolbar">
          <div className="toolbar-controls">
            <input
              type="search"
              className="search-input"
              aria-label="Search projects by title or client"
              placeholder="Search title or client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="sort-select"
              aria-label="Sort projects"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="deadline">Sort: Deadline (soonest)</option>
              <option value="price-desc">Sort: Price (high to low)</option>
              <option value="price-asc">Sort: Price (low to high)</option>
              <option value="newest">Sort: Newest added</option>
            </select>
          </div>

          <div className="actions">
            <div className="view-toggle" role="group" aria-label="Switch projects view">
              <button
                type="button"
                className={viewMode === 'table' ? 'active' : ''}
                onClick={() => setViewMode('table')}
              >
                Table
              </button>
              <button
                type="button"
                className={viewMode === 'board' ? 'active' : ''}
                onClick={() => setViewMode('board')}
              >
                Board
              </button>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportCsv}
              disabled={tableProjects.length === 0}
            >
              Export CSV
            </button>
          </div>
        </div>

        {viewMode === 'table' && (
          <div className="chip-bar" role="group" aria-label="Filter by status">
            <button
              type="button"
              className={`filter-chip ${statusFilter === '' ? 'active' : ''}`}
              onClick={() => setStatusFilter('')}
            >
              All <span className="num">({statusCounts.all})</span>
            </button>
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className={`filter-chip ${statusFilter === s ? 'active' : ''}`}
                onClick={() => setStatusFilter(s)}
              >
                <span style={{ textTransform: 'capitalize' }}>{s}</span>
                <span className="num">({statusCounts[s] || 0})</span>
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <p className="status-message">Loading projects...</p>
        ) : projects.length === 0 ? (
          <p className="status-message">No projects yet. Add your first one.</p>
        ) : viewMode === 'table' ? (
          tableProjects.length === 0 ? (
            <p className="status-message">No projects match your search or filter.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Client</th>
                    <th>Deadline</th>
                    <th>Price</th>
                    <th>Status</th>
                    <th>Quick actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tableProjects.map((project) => {
                    const chip = getDeadlineChip(project.deadline, project.status);
                    const isBusy = updatingId === project._id;
                    return (
                      <tr key={project._id}>
                        <td>
                          <Link to={`/projects/${project._id}`}>
                            <strong>{project.title}</strong>
                          </Link>
                        </td>
                        <td>
                          {project.client?._id ? (
                            <Link to={`/clients/${project.client._id}`}>{project.client.name}</Link>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <div>{formatDate(project.deadline)}</div>
                          {chip && <span className={`chip chip-${chip.tone}`}>{chip.label}</span>}
                        </td>
                        <td className="num">{formatINR(project.price)}</td>
                        <td>
                          <StatusBadge status={project.status} />
                        </td>
                        <td>
                          <div className="actions">
                            <select
                              className="inline-select"
                              aria-label={`Change status for ${project.title}`}
                              value={project.status}
                              disabled={isBusy}
                              onChange={(e) => handleQuickStatus(project._id, e.target.value)}
                            >
                              {STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            {project.status !== 'paid' && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={isBusy}
                                onClick={() => handleQuickStatus(project._id, 'paid')}
                              >
                                Mark as paid
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="kanban-grid">
            {STATUSES.map((stage, stageIdx) => {
              const colProjects = searchedAndSorted.filter((p) => p.status === stage);
              return (
                <div
                  key={stage}
                  className={`kanban-col ${dragOverCol === stage ? 'drag-over' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(stage);
                  }}
                  onDragLeave={() => setDragOverCol('')}
                  onDrop={(e) => handleDropOnColumn(e, stage)}
                >
                  <div className="kanban-col-head">
                    <StatusBadge status={stage} />
                    <span className="muted num">{colProjects.length}</span>
                  </div>

                  {colProjects.length === 0 ? (
                    <p className="muted" style={{ fontSize: '0.84rem' }}>
                      No projects in {stage}.
                    </p>
                  ) : (
                    colProjects.map((project) => {
                      const chip = getDeadlineChip(project.deadline, project.status);
                      const isBusy = updatingId === project._id;
                      const prevStage = stageIdx > 0 ? STATUSES[stageIdx - 1] : null;
                      const nextStage = stageIdx < STATUSES.length - 1 ? STATUSES[stageIdx + 1] : null;

                      return (
                        <article
                          key={project._id}
                          className="kanban-card"
                          draggable={!isBusy}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('text/plain', project._id);
                          }}
                        >
                          <Link to={`/projects/${project._id}`}>
                            <strong style={{ fontSize: '0.94rem' }}>{project.title}</strong>
                          </Link>
                          <div className="muted">{project.client?.name || '—'}</div>
                          <div className="actions" style={{ justifyContent: 'space-between' }}>
                            <strong className="num" style={{ fontSize: '0.9rem' }}>
                              {formatINR(project.price)}
                            </strong>
                            <span className="muted">{formatDate(project.deadline)}</span>
                          </div>
                          {chip && (
                            <div>
                              <span className={`chip chip-${chip.tone}`}>{chip.label}</span>
                            </div>
                          )}
                          <div className="kanban-moves">
                            {prevStage ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={isBusy}
                                onClick={() => handleQuickStatus(project._id, prevStage)}
                              >
                                &larr; {prevStage}
                              </button>
                            ) : (
                              <span />
                            )}
                            {nextStage && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={isBusy}
                                onClick={() => handleQuickStatus(project._id, nextStage)}
                              >
                                {nextStage} &rarr;
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
