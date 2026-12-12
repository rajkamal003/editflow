// Role-aware Payments page: Admin offline recording & ledger, Client Razorpay test-mode checkout & history.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR } from '../api/format';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useAuth } from '../context/AuthContext';

const METHODS = [
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'netbanking', label: 'Net Banking' },
  { value: 'wallet', label: 'Digital Wallet' },
  { value: 'offline', label: 'Bank Transfer / Offline' },
];

function loadRazorpayCheckoutScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Payments() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [config, setConfig] = useState({ razorpayConfigured: false, mode: 'unconfigured' });
  const [payments, setPayments] = useState([]);
  const [projects, setProjects] = useState([]);
  const [summary, setSummary] = useState({ totalReceived: 0, pendingAmount: 0, paymentCount: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Admin offline payment form
  const [offlineForm, setOfflineForm] = useState({
    projectId: '',
    amount: '',
    method: 'upi',
    paymentType: 'full',
    transactionRef: '',
    notes: '',
  });
  const [submittingOffline, setSubmittingOffline] = useState(false);
  const [offlineError, setOfflineError] = useState('');

  // Client checkout state
  const [payingProjectId, setPayingProjectId] = useState('');
  const [customAmounts, setCustomAmounts] = useState({});

  const loadAll = async (filterStatus = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const [cfgRes, payRes] = await Promise.all([
        api.get('/payments/config'),
        api.get('/payments', { params: filterStatus ? { status: filterStatus } : {} }),
      ]);
      setConfig(cfgRes.data);
      const list = payRes.data.payments || [];
      const projList = payRes.data.projects || [];
      setPayments(list);
      setProjects(projList);
      setSummary(payRes.data.summary || { totalReceived: 0, pendingAmount: 0, paymentCount: 0 });

      const firstOpen = projList.find((p) => p.remaining > 0);
      if (firstOpen && !offlineForm.projectId) {
        setOfflineForm((prev) => ({
          ...prev,
          projectId: firstOpen._id,
          amount: String(firstOpen.remaining),
        }));
      }
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [statusFilter]);

  const openBalanceProjects = useMemo(
    () => projects.filter((p) => p.remaining > 0 && p.status !== 'paid'),
    [projects]
  );

  const handleSelectOfflineProject = (projectId) => {
    const selected = projects.find((p) => p._id === projectId);
    setOfflineForm((prev) => ({
      ...prev,
      projectId,
      amount: selected ? String(selected.remaining || selected.price) : '',
    }));
  };

  const handleOfflineSubmit = async (e) => {
    e.preventDefault();
    if (!offlineForm.projectId || Number(offlineForm.amount) <= 0) {
      setOfflineError('Select a project and enter a positive payment amount.');
      return;
    }

    setSubmittingOffline(true);
    setOfflineError('');
    try {
      await api.post('/payments/offline', {
        projectId: offlineForm.projectId,
        amount: Number(offlineForm.amount),
        method: offlineForm.method,
        paymentType: offlineForm.paymentType,
        transactionRef: offlineForm.transactionRef,
        notes: offlineForm.notes,
      });
      showToast('Offline payment recorded.');
      setOfflineForm({
        projectId: '',
        amount: '',
        method: 'upi',
        paymentType: 'full',
        transactionRef: '',
        notes: '',
      });
      await loadAll();
    } catch (err) {
      setOfflineError(getApiError(err).message);
    } finally {
      setSubmittingOffline(false);
    }
  };

  const handlePayWithRazorpay = async (project) => {
    const rawAmount = customAmounts[project._id];
    const amount = rawAmount ? Number(rawAmount) : project.remaining;
    if (!Number.isFinite(amount) || amount < 1 || amount > project.remaining) {
      showToast(`Enter an amount between 1 and ${project.remaining}.`);
      return;
    }

    setPayingProjectId(project._id);
    try {
      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded) {
        showToast('Could not load Razorpay checkout script. Check your internet connection.');
        return;
      }

      const orderRes = await api.post('/payments/razorpay/order', {
        projectId: project._id,
        amount,
        paymentType: amount >= project.remaining ? 'full' : 'advance',
      });

      const { order, keyId, prefill } = orderRes.data;
      const options = {
        key: keyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'EditFlow',
        description: `Payment for ${project.title}`,
        order_id: order.id,
        prefill,
        theme: { color: '#2563eb' },
        handler: async (response) => {
          try {
            await api.post('/payments/razorpay/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              method: 'razorpay',
            });
            showToast('Payment verified and recorded.');
            await loadAll();
          } catch (verifyErr) {
            showToast(getApiError(verifyErr).message);
          }
        },
      };

      const rz = new window.Razorpay(options);
      rz.on('payment.failed', (resp) => {
        showToast(resp?.error?.description || 'Payment failed in checkout.');
      });
      rz.open();
    } catch (err) {
      showToast(getApiError(err).message);
    } finally {
      setPayingProjectId('');
    }
  };

  if (loading) return <p className="status-message">Loading payments...</p>;
  if (error) return <div className="alert alert-error">{error}</div>;

  return (
    <div>
      <section className="grid-stats">
        <div className="stat-card">
          <div className="stat-label">{isAdmin ? 'Total Received' : 'Total Paid'}</div>
          <div className="stat-value num">{formatINR(summary.totalReceived)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Outstanding Balance</div>
          <div className={`stat-value num ${summary.pendingAmount > 0 ? 'stat-value-danger' : ''}`}>
            {formatINR(summary.pendingAmount)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Transactions Logged</div>
          <div className="stat-value num">{summary.paymentCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Razorpay Test Mode</div>
          <div className="stat-value" style={{ fontSize: '1.05rem', marginTop: '0.35rem' }}>
            {config.razorpayConfigured ? 'Configured (Test)' : 'Not configured'}
          </div>
        </div>
      </section>

      {!config.razorpayConfigured && (
        <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
          Razorpay test-mode credentials (<code>RAZORPAY_KEY_ID</code> /{' '}
          <code>RAZORPAY_KEY_SECRET</code>) are not configured in <code>server/.env</code>. Online
          card/UPI checkout stays disabled until test keys are added; authorized offline payments can
          still be recorded by the editor.
        </div>
      )}

      {isAdmin && (
        <section className="card">
          <h2>Record authorized offline payment</h2>
          {offlineError && <div className="alert alert-error">{offlineError}</div>}

          {openBalanceProjects.length === 0 ? (
            <p className="muted">All projects currently have zero pending balance.</p>
          ) : (
            <form onSubmit={handleOfflineSubmit} className="form-grid" noValidate>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="pay-project">Project</label>
                  <select
                    id="pay-project"
                    value={offlineForm.projectId}
                    onChange={(e) => handleSelectOfflineProject(e.target.value)}
                  >
                    <option value="">Select a project...</option>
                    {openBalanceProjects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.title} ({p.client?.name || 'Client'}) — Due {formatINR(p.remaining)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="pay-amount">Amount (INR)</label>
                  <input
                    id="pay-amount"
                    type="number"
                    min="1"
                    value={offlineForm.amount}
                    onChange={(e) => setOfflineForm({ ...offlineForm, amount: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="pay-method">Payment method</label>
                  <select
                    id="pay-method"
                    value={offlineForm.method}
                    onChange={(e) => setOfflineForm({ ...offlineForm, method: e.target.value })}
                  >
                    {METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="pay-type">Payment type</label>
                  <select
                    id="pay-type"
                    value={offlineForm.paymentType}
                    onChange={(e) => setOfflineForm({ ...offlineForm, paymentType: e.target.value })}
                  >
                    <option value="full">Full payment</option>
                    <option value="advance">Advance payment</option>
                    <option value="balance">Remaining balance</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="pay-ref">Transaction reference</label>
                  <input
                    id="pay-ref"
                    type="text"
                    placeholder="UPI ref, UTR, or receipt id"
                    value={offlineForm.transactionRef}
                    onChange={(e) => setOfflineForm({ ...offlineForm, transactionRef: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="pay-notes">Notes</label>
                  <input
                    id="pay-notes"
                    type="text"
                    placeholder="Optional note"
                    value={offlineForm.notes}
                    onChange={(e) => setOfflineForm({ ...offlineForm, notes: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <button type="submit" className="btn btn-primary btn-sm" disabled={submittingOffline}>
                  {submittingOffline ? 'Recording...' : 'Record payment'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      <section className="card">
        <h2>Project invoices &amp; balances ({projects.length})</h2>
        {projects.length === 0 ? (
          <p className="muted">No projects available.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Project</th>
                  {isAdmin && <th>Client</th>}
                  <th style={{ textAlign: 'right' }}>Total</th>
                  <th style={{ textAlign: 'right' }}>Paid</th>
                  <th style={{ textAlign: 'right' }}>Remaining</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p._id}>
                    <td className="num">{p.invoiceNumber}</td>
                    <td>
                      <Link to={isAdmin ? `/projects/${p._id}` : `/portal/projects/${p._id}`}>
                        <strong>{p.title}</strong>
                      </Link>
                    </td>
                    {isAdmin && <td>{p.client?.name || '—'}</td>}
                    <td className="num" style={{ textAlign: 'right' }}>
                      {formatINR(p.price)}
                    </td>
                    <td className="num" style={{ textAlign: 'right' }}>
                      {formatINR(p.paidAmount)}
                    </td>
                    <td
                      className={`num ${p.remaining > 0 ? 'stat-value-danger' : ''}`}
                      style={{ textAlign: 'right' }}
                    >
                      <strong>{formatINR(p.remaining)}</strong>
                    </td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    <td>
                      <div className="actions">
                        <Link
                          to={isAdmin ? `/projects/${p._id}/invoice` : `/portal/projects/${p._id}/invoice`}
                          className="btn btn-secondary btn-sm"
                        >
                          Invoice
                        </Link>
                        {!isAdmin && p.remaining > 0 && (
                          <>
                            <input
                              type="number"
                              min="1"
                              max={p.remaining}
                              placeholder={String(p.remaining)}
                              aria-label={`Pay amount for ${p.title}`}
                              value={customAmounts[p._id] ?? ''}
                              onChange={(e) =>
                                setCustomAmounts((prev) => ({ ...prev, [p._id]: e.target.value }))
                              }
                              style={{ width: '92px' }}
                            />
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={!config.razorpayConfigured || payingProjectId === p._id}
                              title={
                                config.razorpayConfigured
                                  ? 'Pay securely via Razorpay test mode'
                                  : 'Configure Razorpay test keys in server/.env to enable'
                              }
                              onClick={() => handlePayWithRazorpay(p)}
                            >
                              {payingProjectId === p._id ? 'Opening...' : 'Pay via Razorpay'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <div className="page-header" style={{ marginBottom: '0.75rem' }}>
          <h2 style={{ marginBottom: 0 }}>Payment history ({payments.length})</h2>
          <select
            aria-label="Filter payments by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: 'auto' }}
          >
            <option value="">All statuses</option>
            <option value="successful">Successful</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>

        {payments.length === 0 ? (
          <p className="muted">No payment transactions recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Invoice</th>
                  <th>Project</th>
                  {isAdmin && <th>Client</th>}
                  <th>Method</th>
                  <th>Type</th>
                  <th>Reference</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((pay) => (
                  <tr key={pay._id}>
                    <td>{formatDate(pay.paidAt || pay.createdAt)}</td>
                    <td className="num">{pay.invoiceNumber}</td>
                    <td>{pay.project?.title || 'Project'}</td>
                    {isAdmin && <td>{pay.client?.name || '—'}</td>}
                    <td style={{ textTransform: 'uppercase' }}>{pay.method}</td>
                    <td style={{ textTransform: 'capitalize' }}>{pay.paymentType}</td>
                    <td className="num">{pay.transactionRef || pay.razorpayOrderId || '—'}</td>
                    <td className="num" style={{ textAlign: 'right' }}>
                      <strong>{formatINR(pay.amount)}</strong>
                    </td>
                    <td>
                      <StatusBadge status={pay.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
