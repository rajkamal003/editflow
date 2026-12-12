// Comprehensive Reports & Analytics page with SVG charts, period filter, snapshots, CSV & PDF export.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR } from '../api/format';
import ConfirmDialog from '../components/ConfirmDialog';
import { DownloadIcon, PrinterIcon } from '../components/Icons';
import { useToast } from '../components/Toast';

export default function Reports() {
  const { showToast } = useToast();

  const [analytics, setAnalytics] = useState(null);
  const [savedReports, setSavedReports] = useState([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [snapshotTitle, setSnapshotTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = async (rangeFrom = from, rangeTo = to) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (rangeFrom) params.from = rangeFrom;
      if (rangeTo) params.to = rangeTo;
      const [analyticsRes, listRes] = await Promise.all([
        api.get('/reports/analytics', { params }),
        api.get('/reports'),
      ]);
      setAnalytics(analyticsRes.data);
      setSavedReports(listRes.data.reports || []);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleSaveSnapshot = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/reports', {
        title: snapshotTitle.trim() || undefined,
        periodStart: from || undefined,
        periodEnd: to || undefined,
      });
      setSavedReports((prev) => [res.data.report, ...prev]);
      setSnapshotTitle('');
      showToast('Report snapshot saved.');
    } catch (err) {
      showToast(getApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSnapshot = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/reports/${deleteId}`);
      setSavedReports((prev) => prev.filter((r) => r._id !== deleteId));
      showToast('Report deleted.');
    } catch (err) {
      showToast(getApiError(err).message);
    } finally {
      setDeleteId('');
    }
  };

  const handleExportCsv = () => {
    if (!analytics) return;
    const rows = [
      ['Section', 'Label', 'Count', 'Amount (INR)'],
      ['Summary', 'Total Projects', analytics.summary.totalProjects, ''],
      ['Summary', 'Completed Projects', analytics.summary.completedProjects, analytics.summary.totalRevenue],
      ['Summary', 'Active Projects', analytics.summary.activeProjects, ''],
      ['Summary', 'Pending Payments', analytics.summary.deliveredProjects, analytics.summary.pendingPaymentsAmount],
      ...analytics.monthlyEarnings.map((m) => ['Monthly Revenue', m.label, '', m.total]),
      ...analytics.categoryDistribution.map((c) => ['Category', c.category, c.count, c.revenue]),
      ...analytics.clientPerformance.map((c) => ['Client', c.name, c.projectCount, c.totalPaid]),
    ];

    const csv = rows
      .map((r) => r.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `editflow-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('CSV report exported.');
  };

  if (loading && !analytics) return <p className="status-message">Loading analytics and reports...</p>;
  if (error) return <div className="alert alert-error">{error}</div>;

  const summary = analytics?.summary || {};
  const monthly = analytics?.monthlyEarnings || [];
  const monthlyActivity = analytics?.monthlyActivity || [];
  const categories = analytics?.categoryDistribution || [];
  const clientPerf = analytics?.clientPerformance || [];
  const apptStats = analytics?.appointmentStats || {};
  const payStats = analytics?.paymentStats || {};
  const topPaidClients = clientPerf.filter((c) => c.totalPaid > 0).slice(0, 6);
  const outstandingClients = clientPerf.filter((c) => c.outstanding > 0);

  const maxMonth = Math.max(...monthly.map((m) => m.total), 1);
  const maxAct = Math.max(...monthlyActivity.map((m) => m.count), 1);
  const maxClientPaid = Math.max(...topPaidClients.map((c) => c.totalPaid), 1);

  return (
    <div>
      <section className="card no-print">
        <div className="page-header" style={{ marginBottom: '0.75rem' }}>
          <h2 style={{ marginBottom: 0 }}>Analytics &amp; reporting period</h2>
          <div className="actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
              <DownloadIcon />
              <span>Export CSV</span>
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
              <PrinterIcon />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="rep-from">From date</label>
            <input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="rep-to">To date</label>
            <input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="form-group" style={{ justifyContent: 'flex-end' }}>
            <div className="actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => loadReports(from, to)}>
                Apply filter
              </button>
              {(from || to) && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setFrom('');
                    setTo('');
                    loadReports('', '');
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="grid-stats">
        <div className="stat-card">
          <div className="stat-label">Total Revenue</div>
          <div className="stat-value num">{formatINR(summary.totalRevenue || 0)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending Payments</div>
          <div className={`stat-value num ${summary.pendingPaymentsAmount > 0 ? 'stat-value-danger' : ''}`}>
            {formatINR(summary.pendingPaymentsAmount || 0)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Completed / Active</div>
          <div className="stat-value num">
            {summary.completedProjects || 0} / {summary.activeProjects || 0}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Appointments / Revisions</div>
          <div className="stat-value num">
            {summary.appointmentCount || 0} / {summary.revisionCount || 0}
          </div>
        </div>
      </section>

      <div className="grid-two">
        <section className="card">
          <h2>Monthly revenue (6 months)</h2>
          <div className="chart-box">
            <svg viewBox="0 0 420 190" className="chart-svg" role="img" aria-label="Monthly earnings bar chart">
              <line x1="16" y1="150" x2="404" y2="150" stroke="#cbd5e1" strokeWidth="1" />
              {monthly.map((m, idx) => {
                const h = m.total > 0 ? Math.max(4, (m.total / maxMonth) * 114) : 2;
                const x = 28 + idx * 62;
                const y = 150 - h;
                return (
                  <g key={m.label}>
                    <rect x={x} y={y} width="36" height={h} rx="4" fill={m.total > 0 ? '#2563eb' : '#e2e8f0'} />
                    {m.total > 0 && (
                      <text x={x + 18} y={y - 6} textAnchor="middle" fontSize="10" fontWeight="600" fill="#334155">
                        {formatINR(m.total)}
                      </text>
                    )}
                    <text x={x + 18} y="170" textAnchor="middle" fontSize="11" fill="#64748b">
                      {m.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <section className="card">
          <h2>Monthly project activity</h2>
          <div className="chart-box">
            <svg viewBox="0 0 420 190" className="chart-svg" role="img" aria-label="Monthly project activity chart">
              <line x1="16" y1="150" x2="404" y2="150" stroke="#cbd5e1" strokeWidth="1" />
              {monthlyActivity.map((m, idx) => {
                const h = m.count > 0 ? Math.max(6, (m.count / maxAct) * 114) : 2;
                const x = 28 + idx * 62;
                const y = 150 - h;
                return (
                  <g key={m.label}>
                    <rect x={x} y={y} width="36" height={h} rx="4" fill={m.count > 0 ? '#0284c7' : '#e2e8f0'} />
                    {m.count > 0 && (
                      <text x={x + 18} y={y - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill="#334155">
                        {m.count}
                      </text>
                    )}
                    <text x={x + 18} y="170" textAnchor="middle" fontSize="11" fill="#64748b">
                      {m.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>
      </div>

      <div className="grid-two">
        <section className="card">
          <h2>Project categories ({categories.length})</h2>
          {categories.length === 0 ? (
            <p className="muted">No categorized projects in this range.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th style={{ textAlign: 'right' }}>Projects</th>
                    <th style={{ textAlign: 'right' }}>Paid revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.category}>
                      <td>{cat.category}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{cat.count}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{formatINR(cat.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <h2>Payments &amp; appointments breakdown</h2>
          <ul className="list-plain">
            <li>
              <span>Recorded payments ({payStats.successfulCount || 0} successful)</span>
              <strong className="num">{formatINR(payStats.totalRecordedPaid || 0)}</strong>
            </li>
            <li>
              <span>Offline / Gateway transactions</span>
              <strong className="num">{payStats.offlineCount || 0} / {payStats.gatewayCount || 0}</strong>
            </li>
            <li>
              <span>Appointments confirmed / pending</span>
              <strong className="num">{apptStats.confirmed || 0} / {apptStats.pending || 0}</strong>
            </li>
            <li>
              <span>Appointments completed / cancelled</span>
              <strong className="num">{apptStats.completed || 0} / {apptStats.cancelled || 0}</strong>
            </li>
          </ul>
        </section>
      </div>

      <div className="grid-two">
        <section className="card">
          <h2>Top clients by amount paid</h2>
          {topPaidClients.length === 0 ? (
            <p className="muted">No paid client projects recorded yet.</p>
          ) : (
            <>
              <svg
                viewBox={`0 0 420 ${topPaidClients.length * 38 + 12}`}
                width="100%"
                role="img"
                aria-label="Top clients by amount paid"
                style={{ marginBottom: '0.75rem' }}
              >
                {topPaidClients.map((client, idx) => {
                  const paid = client.totalPaid;
                  const barW = Math.max(8, (paid / maxClientPaid) * 210);
                  const y = idx * 38 + 8;
                  return (
                    <g key={client._id}>
                      <text x="0" y={y + 16} fontSize="12" fill="#334155">
                        {client.name.slice(0, 18)}
                      </text>
                      <rect x="135" y={y + 4} width={barW} height="16" rx="4" fill="#2563eb" />
                      <text x={142 + barW} y={y + 16} fontSize="11" fontWeight="600" fill="#0f172a">
                        {formatINR(paid)}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Projects</th>
                      <th style={{ textAlign: 'right' }}>Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topPaidClients.map((c) => (
                      <tr key={c._id}>
                        <td>
                          <Link to={`/clients/${c._id}`}>{c.name}</Link>
                        </td>
                        <td className="num">{c.projectCount}</td>
                        <td className="num" style={{ textAlign: 'right' }}>
                          {formatINR(c.totalPaid)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <section className="card">
          <h2>Outstanding amount per client</h2>
          {outstandingClients.length === 0 ? (
            <p className="muted">All client balances are settled.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Client</th>
                    <th style={{ textAlign: 'right' }}>Total billed</th>
                    <th style={{ textAlign: 'right' }}>Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {outstandingClients.map((c) => (
                    <tr key={c._id}>
                      <td>
                        <Link to={`/clients/${c._id}`}>
                          <strong>{c.name}</strong>
                        </Link>
                      </td>
                      <td className="num" style={{ textAlign: 'right' }}>
                        {formatINR(c.totalBilled)}
                      </td>
                      <td className="num stat-value-danger" style={{ textAlign: 'right' }}>
                        <strong>{formatINR(c.outstanding)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Saved report snapshots ({savedReports.length})</h2>
        <form onSubmit={handleSaveSnapshot} className="actions no-print" style={{ marginBottom: '1rem' }}>
          <input
            type="text"
            placeholder="Report title (e.g. Q4 Studio Revenue Summary)"
            value={snapshotTitle}
            onChange={(e) => setSnapshotTitle(e.target.value)}
            style={{ maxWidth: '340px' }}
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save snapshot'}
          </button>
        </form>

        {savedReports.length === 0 ? (
          <p className="muted">No saved report snapshots yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Generated</th>
                  <th>Period</th>
                  <th style={{ textAlign: 'right' }}>Projects</th>
                  <th style={{ textAlign: 'right' }}>Revenue</th>
                  <th className="no-print">Action</th>
                </tr>
              </thead>
              <tbody>
                {savedReports.map((rep) => (
                  <tr key={rep._id}>
                    <td><strong>{rep.title}</strong></td>
                    <td>{formatDate(rep.createdAt)}</td>
                    <td className="muted">
                      {rep.periodStart || rep.periodEnd
                        ? `${rep.periodStart ? formatDate(rep.periodStart) : 'Start'} - ${rep.periodEnd ? formatDate(rep.periodEnd) : 'Present'}`
                        : 'All time'}
                    </td>
                    <td className="num" style={{ textAlign: 'right' }}>{rep.metrics?.summary?.totalProjects ?? '—'}</td>
                    <td className="num" style={{ textAlign: 'right' }}>
                      {formatINR(rep.metrics?.summary?.totalRevenue || 0)}
                    </td>
                    <td className="no-print">
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setDeleteId(rep._id)}
                      >
                        Delete
                      </button>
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
        title="Delete saved report"
        message="Delete this saved report snapshot? Live project records are not affected."
        confirmLabel="Delete report"
        onConfirm={handleDeleteSnapshot}
        onCancel={() => setDeleteId('')}
      />
    </div>
  );
}
