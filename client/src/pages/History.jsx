// Business History explorer: filter preserved clients, projects, payments, appointments, and reports.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR } from '../api/format';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';

export default function History() {
  const { showToast } = useToast();

  const [data, setData] = useState({
    clients: [],
    projects: [],
    payments: [],
    appointments: [],
    reports: [],
  });
  const [tab, setTab] = useState('all');
  const [filters, setFilters] = useState({
    clientId: '',
    status: '',
    from: '',
    to: '',
    archived: 'all',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHistory = async (activeFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (activeFilters.clientId) params.clientId = activeFilters.clientId;
      if (activeFilters.status) params.status = activeFilters.status;
      if (activeFilters.from) params.from = activeFilters.from;
      if (activeFilters.to) params.to = activeFilters.to;
      if (activeFilters.archived) params.archived = activeFilters.archived;

      const res = await api.get('/reports/history', { params });
      setData({
        clients: res.data.clients || [],
        projects: res.data.projects || [],
        payments: res.data.payments || [],
        appointments: res.data.appointments || [],
        reports: res.data.reports || [],
      });
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleToggleProjectArchive = async (proj) => {
    try {
      const next = !proj.isArchived;
      await api.put(`/projects/${proj._id}`, { isArchived: next });
      showToast(next ? 'Project archived.' : 'Project restored.');
      loadHistory();
    } catch (err) {
      showToast(getApiError(err).message);
    }
  };

  const handleToggleClientArchive = async (client) => {
    try {
      const next = !client.isArchived;
      await api.put(`/clients/${client._id}`, { isArchived: next });
      showToast(next ? 'Client archived.' : 'Client restored.');
      loadHistory();
    } catch (err) {
      showToast(getApiError(err).message);
    }
  };

  if (loading && !data.projects.length && !data.clients.length) {
    return <p className="status-message">Loading business history...</p>;
  }
  if (error) return <div className="alert alert-error">{error}</div>;

  const showSection = (name) => tab === 'all' || tab === name;

  return (
    <div>
      <section className="card">
        <h2>Filter preserved history</h2>
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="hist-client">Client</label>
            <select
              id="hist-client"
              value={filters.clientId}
              onChange={(e) => setFilters({ ...filters, clientId: e.target.value })}
            >
              <option value="">All clients</option>
              {data.clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="hist-status">Project status</label>
            <select
              id="hist-status"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="">All statuses</option>
              <option value="editing">Editing</option>
              <option value="review">Review</option>
              <option value="delivered">Delivered</option>
              <option value="paid">Paid</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="hist-archived">Archive state</label>
            <select
              id="hist-archived"
              value={filters.archived}
              onChange={(e) => setFilters({ ...filters, archived: e.target.value })}
            >
              <option value="all">Active &amp; Archived</option>
              <option value="active">Active only</option>
              <option value="only">Archived only</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="hist-from">From</label>
            <input
              id="hist-from"
              type="date"
              value={filters.from}
              onChange={(e) => setFilters({ ...filters, from: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label htmlFor="hist-to">To</label>
            <input
              id="hist-to"
              type="date"
              value={filters.to}
              onChange={(e) => setFilters({ ...filters, to: e.target.value })}
            />
          </div>
        </div>

        <div className="actions" style={{ marginTop: '0.75rem', justifyContent: 'space-between' }}>
          <div className="chip-group">
            {[
              ['all', `All (${data.projects.length + data.clients.length + data.payments.length + data.appointments.length + data.reports.length})`],
              ['projects', `Projects (${data.projects.length})`],
              ['clients', `Clients (${data.clients.length})`],
              ['payments', `Payments (${data.payments.length})`],
              ['appointments', `Appointments (${data.appointments.length})`],
              ['reports', `Reports (${data.reports.length})`],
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

          <div className="actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => loadHistory(filters)}>
              Apply filters
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const reset = { clientId: '', status: '', from: '', to: '', archived: 'all' };
                setFilters(reset);
                loadHistory(reset);
              }}
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      {showSection('projects') && (
        <section className="card">
          <h2>Previous projects ({data.projects.length})</h2>
          {data.projects.length === 0 ? (
            <p className="muted">No matching projects found.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Project</th>
                    <th>Client</th>
                    <th>Revisions</th>
                    <th style={{ textAlign: 'right' }}>Price</th>
                    <th>Status</th>
                    <th>Archive</th>
                  </tr>
                </thead>
                <tbody>
                  {data.projects.map((p) => (
                    <tr key={p._id}>
                      <td className="num">{p.projectCode || '—'}</td>
                      <td>
                        <Link to={`/projects/${p._id}`}>
                          <strong>{p.title}</strong>
                        </Link>
                      </td>
                      <td>{p.client?.name || '—'}</td>
                      <td className="num">{p.revisions?.length || 0}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatINR(p.price)}</td>
                      <td><StatusBadge status={p.status} /></td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleToggleProjectArchive(p)}
                        >
                          {p.isArchived ? 'Restore' : 'Archive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {showSection('payments') && (
        <section className="card">
          <h2>Payment &amp; invoice history ({data.payments.length})</h2>
          {data.payments.length === 0 ? (
            <p className="muted">No recorded payments match the current filters.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Invoice</th>
                    <th>Client</th>
                    <th>Project</th>
                    <th>Method</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((pay) => (
                    <tr key={pay._id}>
                      <td>{formatDate(pay.paidAt || pay.createdAt)}</td>
                      <td className="num">{pay.invoiceNumber}</td>
                      <td>{pay.client?.name || '—'}</td>
                      <td>{pay.project?.title || '—'}</td>
                      <td style={{ textTransform: 'uppercase' }}>{pay.method}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatINR(pay.amount)}</td>
                      <td><StatusBadge status={pay.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {showSection('clients') && (
        <section className="card">
          <h2>Client records ({data.clients.length})</h2>
          {data.clients.length === 0 ? (
            <p className="muted">No clients match the filters.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Company</th>
                    <th>Email</th>
                    <th>Rating</th>
                    <th>State</th>
                    <th>Archive</th>
                  </tr>
                </thead>
                <tbody>
                  {data.clients.map((c) => (
                    <tr key={c._id}>
                      <td>
                        <Link to={`/clients/${c._id}`}><strong>{c.name}</strong></Link>
                      </td>
                      <td>{c.company || '—'}</td>
                      <td>{c.email || '—'}</td>
                      <td className="num">{c.rating ? `${c.rating}/5` : '—'}</td>
                      <td>{c.isArchived ? 'Archived' : 'Active'}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleToggleClientArchive(c)}
                        >
                          {c.isArchived ? 'Restore' : 'Archive'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {showSection('appointments') && (
        <section className="card">
          <h2>Appointments history ({data.appointments.length})</h2>
          {data.appointments.length === 0 ? (
            <p className="muted">No appointments recorded.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date &amp; time</th>
                    <th>Type</th>
                    <th>Client</th>
                    <th>Meeting</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.appointments.map((a) => (
                    <tr key={a._id}>
                      <td>{new Date(a.startTime).toLocaleString('en-IN')}</td>
                      <td>{a.type}</td>
                      <td>{a.client?.name || a.contactName}</td>
                      <td>{a.meetingType}</td>
                      <td><StatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {showSection('reports') && (
        <section className="card">
          <h2>Previous report snapshots ({data.reports.length})</h2>
          {data.reports.length === 0 ? (
            <p className="muted">No saved report snapshots yet.</p>
          ) : (
            <ul className="list-plain">
              {data.reports.map((rep) => (
                <li key={rep._id}>
                  <div>
                    <strong>{rep.title}</strong>
                    <div className="muted">{formatDate(rep.createdAt)}</div>
                  </div>
                  <span className="num">
                    {formatINR(rep.metrics?.summary?.totalRevenue || 0)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
