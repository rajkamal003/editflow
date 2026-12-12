// Admin Dashboard: studio totals, deadline alerts, 6-month revenue & weekly activity charts, appointments & recent activity.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiError } from '../api/axios';
import { formatDate, formatINR, getDeadlineChip } from '../api/format';
import StatusBadge from '../components/StatusBadge';

const STATUSES = ['editing', 'review', 'delivered', 'paid'];

function EarningsBarChart({ data }) {
  const maxVal = Math.max(...data.map((d) => d.total), 1);
  const hasAny = data.some((d) => d.total > 0);
  const width = 560;
  const height = 190;
  const padLeft = 18;
  const padTop = 26;
  const chartHeight = 128;
  const slotWidth = (width - padLeft * 2) / Math.max(data.length, 1);
  const barWidth = Math.min(44, slotWidth * 0.52);

  if (!hasAny) {
    return <p className="muted">No paid projects in the last 6 months yet.</p>;
  }

  return (
    <div className="chart-box">
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Monthly earnings for the last 6 months"
      >
        {[0.25, 0.5, 0.75, 1].map((step) => {
          const y = padTop + chartHeight - chartHeight * step;
          return (
            <line
              key={step}
              x1={padLeft}
              y1={y}
              x2={width - padLeft}
              y2={y}
              stroke="#e2e8f0"
              strokeWidth="1"
            />
          );
        })}

        <line
          x1={padLeft}
          y1={padTop + chartHeight}
          x2={width - padLeft}
          y2={padTop + chartHeight}
          stroke="#cbd5e1"
          strokeWidth="1"
        />

        {data.map((item, idx) => {
          const barH = item.total > 0 ? Math.max(4, (item.total / maxVal) * chartHeight) : 2;
          const x = padLeft + idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = padTop + chartHeight - barH;

          return (
            <g key={item.label}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx="4"
                fill={item.total > 0 ? '#2563eb' : '#e2e8f0'}
              />
              {item.total > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={y - 7}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#334155"
                >
                  {formatINR(item.total)}
                </text>
              )}
              <text
                x={x + barWidth / 2}
                y={padTop + chartHeight + 20}
                textAnchor="middle"
                fontSize="11"
                fill="#64748b"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function WeeklyActivityChart({ data }) {
  const maxVal = Math.max(...data.map((d) => d.count), 1);
  const hasAny = data.some((d) => d.count > 0);
  const width = 480;
  const height = 190;
  const padLeft = 18;
  const padTop = 26;
  const chartHeight = 128;
  const slotWidth = (width - padLeft * 2) / Math.max(data.length, 1);
  const barWidth = Math.min(36, slotWidth * 0.5);

  if (!hasAny) {
    return <p className="muted">No project updates logged in the last 7 days.</p>;
  }

  return (
    <div className="chart-box">
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Weekly project activity for the last 7 days"
      >
        <line
          x1={padLeft}
          y1={padTop + chartHeight}
          x2={width - padLeft}
          y2={padTop + chartHeight}
          stroke="#cbd5e1"
          strokeWidth="1"
        />

        {data.map((item, idx) => {
          const barH = item.count > 0 ? Math.max(6, (item.count / maxVal) * chartHeight) : 2;
          const x = padLeft + idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = padTop + chartHeight - barH;

          return (
            <g key={item.label}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx="4"
                fill={item.count > 0 ? '#0284c7' : '#e2e8f0'}
              />
              {item.count > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={y - 7}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="#334155"
                >
                  {item.count}
                </text>
              )}
              <text
                x={x + barWidth / 2}
                y={padTop + chartHeight + 20}
                textAnchor="middle"
                fontSize="11"
                fill="#64748b"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    api
      .get('/dashboard')
      .then((res) => {
        if (active) setData(res.data);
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
  }, []);

  if (loading) return <p className="status-message">Loading dashboard...</p>;
  if (error) return <div className="alert alert-error">{error}</div>;

  const totals = data.totals || {};
  const totalProjects = totals.projects ?? STATUSES.reduce((sum, s) => sum + (data.statusCounts?.[s] || 0), 0);
  const needsAttention = [...data.overdue, ...data.dueThisWeek];
  const recentProjects = data.recentProjects || [];
  const monthlyEarnings = data.monthlyEarnings || [];
  const weeklyActivity = data.weeklyActivity || [];
  const upcomingAppointments = data.upcomingAppointments || [];
  const recentNotifications = data.recentNotifications || [];

  return (
    <div>
      <div className="grid-stats">
        <div className="card stat-card">
          <div className="stat-label">Total clients</div>
          <div className="stat-value num">{totals.clients ?? 0}</div>
          <div className="muted">
            <Link to="/clients">Manage clients</Link>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">Active / Completed</div>
          <div className="stat-value num">
            {totals.activeProjects ?? 0} / {totals.completedProjects ?? 0}
          </div>
          <div className="muted">{totalProjects} total projects</div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">Due this week</div>
          <div className="stat-value num">{data.dueThisWeek.length}</div>
          <div className="muted">Active edits due in 7 days</div>
        </div>

        <div className={`card stat-card ${data.overdue.length > 0 ? 'stat-card-alert' : ''}`}>
          <div className="stat-label">Overdue</div>
          <div className={`stat-value num ${data.overdue.length > 0 ? 'stat-value-danger' : ''}`}>
            {data.overdue.length}
          </div>
          <div className="muted">Active edits past deadline</div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">Pending reviews / requests</div>
          <div className="stat-value num">
            {totals.pendingReviews ?? 0} / {totals.newRequests ?? 0}
          </div>
          <div className="muted">Reviews &amp; new bookings</div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">Upcoming appointments</div>
          <div className="stat-value num">{totals.upcomingAppointments ?? upcomingAppointments.length}</div>
          <div className="muted">
            <Link to="/appointments">Open schedule</Link>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">Pending payments</div>
          <div className="stat-value num">{formatINR(data.pendingPayments.amount)}</div>
          <div className="muted">
            {data.pendingPayments.count} delivered{' '}
            {data.pendingPayments.count === 1 ? 'project' : 'projects'}
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-label">Total earned</div>
          <div className="stat-value num">{formatINR(data.totalEarned)}</div>
          <div className="muted">From paid projects</div>
        </div>
      </div>

      <div className="grid-two">
        <section className="card">
          <h2>Monthly earnings (last 6 months)</h2>
          <EarningsBarChart data={monthlyEarnings} />
        </section>

        <section className="card">
          <h2>Weekly activity (last 7 days)</h2>
          <WeeklyActivityChart data={weeklyActivity} />
        </section>
      </div>

      <section className="card">
        <div className="page-header" style={{ marginBottom: '0.75rem' }}>
          <h2>Projects by status ({totalProjects})</h2>
          <Link to="/projects" className="muted">
            View all projects &rarr;
          </Link>
        </div>

        {totalProjects === 0 ? (
          <p className="muted">
            No projects yet. <Link to="/projects">Add your first one.</Link>
          </p>
        ) : (
          <>
            <div className="breakdown-bar" aria-label="Project status breakdown">
              {STATUSES.map((status) => {
                const count = data.statusCounts?.[status] || 0;
                if (!count) return null;
                const pct = (count / totalProjects) * 100;
                return (
                  <div
                    key={status}
                    className={`seg-${status}`}
                    style={{ width: `${pct}%` }}
                    title={`${status}: ${count}`}
                  />
                );
              })}
            </div>

            <div className="legend-row">
              {STATUSES.map((status) => (
                <div key={status} className="legend-item">
                  <span className={`legend-dot seg-${status}`} />
                  <StatusBadge status={status} />
                  <strong className="num">{data.statusCounts?.[status] || 0}</strong>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <div className="grid-two">
        <section className="card">
          <h2>Needs attention ({needsAttention.length})</h2>
          {needsAttention.length === 0 ? (
            <p className="muted">Nothing overdue or due in the next 7 days.</p>
          ) : (
            <ul className="list-plain">
              {needsAttention.map((proj) => {
                const chip = getDeadlineChip(proj.deadline, proj.status);
                return (
                  <li key={proj._id}>
                    <div>
                      <Link to={`/projects/${proj._id}`}>
                        <strong>{proj.title}</strong>
                      </Link>
                      <div className="muted">
                        {proj.client?.name || '—'} &middot;{' '}
                        <span className="num">{formatINR(proj.price)}</span>
                      </div>
                    </div>
                    <div className="actions">
                      {chip && <span className={`chip chip-${chip.tone}`}>{chip.label}</span>}
                      <StatusBadge status={proj.status} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="page-header" style={{ marginBottom: '0.5rem' }}>
            <h2 style={{ marginBottom: 0 }}>Upcoming appointments ({upcomingAppointments.length})</h2>
            <Link to="/appointments" className="muted">Manage &rarr;</Link>
          </div>
          {upcomingAppointments.length === 0 ? (
            <p className="muted">No upcoming sessions scheduled.</p>
          ) : (
            <ul className="list-plain">
              {upcomingAppointments.map((appt) => (
                <li key={appt._id}>
                  <div>
                    <strong>{appt.type}</strong>
                    <div className="muted">
                      {appt.client?.name || appt.contactName} &middot;{' '}
                      {new Date(appt.startTime).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <StatusBadge status={appt.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid-two">
        <section className="card">
          <h2>Recent projects ({recentProjects.length})</h2>
          {recentProjects.length === 0 ? (
            <p className="muted">No recent updates yet.</p>
          ) : (
            <ul className="list-plain">
              {recentProjects.map((proj) => (
                <li key={proj._id}>
                  <div>
                    <Link to={`/projects/${proj._id}`}>
                      <strong>{proj.title}</strong>
                    </Link>
                    <div className="muted">
                      {proj.client?.name || '—'} &middot; Updated {formatDate(proj.updatedAt)}
                    </div>
                  </div>
                  <div className="actions">
                    <span className="muted num">{formatINR(proj.price)}</span>
                    <StatusBadge status={proj.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>Recent notifications ({recentNotifications.length})</h2>
          {recentNotifications.length === 0 ? (
            <p className="muted">No notifications yet.</p>
          ) : (
            <ul className="list-plain">
              {recentNotifications.map((notif) => (
                <li key={notif._id}>
                  <div>
                    <strong>{notif.title}</strong>
                    <div className="muted">{notif.message}</div>
                  </div>
                  {notif.link && (
                    <Link to={notif.link} className="btn btn-secondary btn-sm">Open</Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
