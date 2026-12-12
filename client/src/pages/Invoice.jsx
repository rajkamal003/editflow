// Printable invoice view showing payment history, paid total, and balance due via window.print().
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR } from '../api/format';
import { LogoMark, PrinterIcon } from '../components/Icons';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';

export default function Invoice() {
  const { id } = useParams();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [project, setProject] = useState(null);
  const [clientDetail, setClientDetail] = useState(null);
  const [payments, setPayments] = useState([]);
  const [paySummary, setPaySummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const projEndpoint = isAdmin ? `/projects/${id}` : `/client-portal/projects/${id}`;

    Promise.all([api.get(projEndpoint), api.get(`/payments/project/${id}`)])
      .then(async ([projRes, payRes]) => {
        if (!active) return;
        const proj = projRes.data.project;
        setProject(proj);
        setPayments(payRes.data.payments || []);
        setPaySummary(payRes.data.summary || null);

        if (isAdmin && proj.client?._id) {
          const clientRes = await api.get(`/clients/${proj.client._id}`);
          if (active) setClientDetail(clientRes.data.client);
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
  }, [id, isAdmin]);

  if (loading) return <p className="status-message">Loading invoice...</p>;

  const backPath = isAdmin ? `/projects/${id}` : `/portal/projects/${id}`;
  const listPath = isAdmin ? '/projects' : '/portal';

  if (error || !project) {
    return (
      <section className="card">
        <div className="alert alert-error">{error || 'Project not found'}</div>
        <Link to={listPath}>&larr; Back</Link>
      </section>
    );
  }

  const issueYear = project.paidAt || project.createdAt
    ? new Date(project.paidAt || project.createdAt).getFullYear()
    : 2026;
  const invoiceNumber = paySummary?.invoiceNumber || `INV-${issueYear}-${String(project._id).slice(-4).toUpperCase()}`;
  const client = clientDetail || project.client || {};
  const paidAmount = paySummary?.paidAmount ?? (project.status === 'paid' ? project.price : 0);
  const remainingAmount = paySummary?.remainingAmount ?? Math.max(0, project.price - paidAmount);

  return (
    <div>
      <div className="page-header no-print">
        <div className="actions">
          <Link to={backPath} className="muted">
            &larr; Back to project
          </Link>
          <Link to="/payments" className="btn btn-secondary btn-sm">
            All payments
          </Link>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
          <PrinterIcon />
          <span>Print or save as PDF</span>
        </button>
      </div>

      <article className="invoice-sheet">
        <div className="invoice-top">
          <div>
            <div className="brand" style={{ marginBottom: '0.35rem' }}>
              <LogoMark />
              <span>EditFlow Invoice</span>
            </div>
            <div className="muted num">Invoice #{invoiceNumber}</div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div style={{ marginBottom: '0.35rem' }}>
              <StatusBadge status={project.status} />
            </div>
            <div className="muted">Issued: {formatDate(project.createdAt)}</div>
            <div className="muted">Due: {formatDate(project.deadline)}</div>
            {project.paidAt && <div className="muted">Paid: {formatDate(project.paidAt)}</div>}
          </div>
        </div>

        <div className="invoice-parties">
          <div>
            <div className="muted" style={{ marginBottom: '0.2rem' }}>From</div>
            <strong>{isAdmin ? user?.name : 'EditFlow Studio'}</strong>
            {isAdmin && <div className="muted">{user?.email}</div>}
          </div>

          <div>
            <div className="muted" style={{ marginBottom: '0.2rem' }}>Bill to</div>
            <strong>{client.name || user?.name || 'Client'}</strong>
            {(client.email || (!isAdmin && user?.email)) && (
              <div className="muted">{client.email || user?.email}</div>
            )}
            {client.phone && <div className="muted">{client.phone}</div>}
            {client.company && <div className="muted">{client.company}</div>}
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th>Category</th>
                <th>Deadline</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>{project.title}</strong>
                  <div className="muted">Video editing service</div>
                </td>
                <td>{project.category || 'General'}</td>
                <td>{formatDate(project.deadline)}</td>
                <td className="num" style={{ textAlign: 'right' }}>
                  <strong>{formatINR(project.price)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {payments.length > 0 && (
          <div style={{ marginTop: '1.25rem' }}>
            <h3 style={{ marginBottom: '0.5rem' }}>Recorded payments</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Method</th>
                    <th>Type</th>
                    <th>Reference</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p._id}>
                      <td>{formatDate(p.paidAt || p.createdAt)}</td>
                      <td style={{ textTransform: 'uppercase' }}>{p.method}</td>
                      <td style={{ textTransform: 'capitalize' }}>{p.paymentType}</td>
                      <td className="num">{p.transactionRef || p.razorpayPaymentId || '—'}</td>
                      <td>
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="num" style={{ textAlign: 'right' }}>
                        {formatINR(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="invoice-total-box">
          <div style={{ minWidth: '240px' }}>
            <div
              className="actions"
              style={{ justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--border)' }}
            >
              <span className="muted">Subtotal</span>
              <span className="num">{formatINR(project.price)}</span>
            </div>
            <div
              className="actions"
              style={{ justifyContent: 'space-between', padding: '0.45rem 0', borderBottom: '1px solid var(--border)' }}
            >
              <span className="muted">Paid to date</span>
              <span className="num">{formatINR(paidAmount)}</span>
            </div>
            <div className="actions" style={{ justifyContent: 'space-between', paddingTop: '0.6rem', fontSize: '1.08rem' }}>
              <strong>{remainingAmount === 0 ? 'Balance due' : 'Remaining due'}</strong>
              <strong className="num">{formatINR(remainingAmount)}</strong>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
