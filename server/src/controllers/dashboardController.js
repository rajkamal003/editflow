// Computes dashboard stats (deadlines, payments, 6-month earnings, weekly activity, appointments) for req.user.
const Appointment = require('../models/Appointment');
const Client = require('../models/Client');
const Notification = require('../models/Notification');
const Project = require('../models/Project');
const asyncHandler = require('../middleware/asyncHandler');

const ACTIVE_STATUSES = ['editing', 'review', 'in_review', 'revision_required', 'approved', 'confirmed'];
const REVIEW_STATUSES = ['review', 'in_review', 'revision_required'];
const REQUEST_STATUSES = ['submitted', 'awaiting_confirmation'];
const COMPLETED_STATUSES = ['paid', 'completed'];

const monthKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const dayKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const buildLastSixMonths = (now) => {
  const months = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: monthKey(d),
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      total: 0,
    });
  }
  return months;
};

const buildLastSevenDays = (now) => {
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push({
      key: dayKey(d),
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      count: 0,
    });
  }
  return days;
};

const getDashboard = asyncHandler(async (req, res) => {
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [projects, totalClients, upcomingAppointments, recentNotifications] = await Promise.all([
    Project.find({ user: req.user._id }).populate('client', 'name').sort({ deadline: 1 }),
    Client.countDocuments({ user: req.user._id }),
    Appointment.find({
      adminUser: req.user._id,
      status: { $in: ['pending', 'confirmed', 'rescheduled'] },
      startTime: { $gte: now },
    })
      .populate('client', 'name')
      .populate('project', 'title')
      .sort({ startTime: 1 })
      .limit(5),
    Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(5),
  ]);

  const dueThisWeek = [];
  const overdue = [];
  const pendingPayments = { count: 0, amount: 0 };
  let totalEarned = 0;
  const statusCounts = { editing: 0, review: 0, delivered: 0, paid: 0 };

  let activeProjects = 0;
  let completedProjects = 0;
  let pendingReviews = 0;
  let newRequests = 0;

  const monthBuckets = buildLastSixMonths(now);
  const bucketByKey = new Map(monthBuckets.map((m) => [m.key, m]));
  const weekBuckets = buildLastSevenDays(now);
  const weekByKey = new Map(weekBuckets.map((w) => [w.key, w]));

  for (const project of projects) {
    statusCounts[project.status] = (statusCounts[project.status] || 0) + 1;

    if (ACTIVE_STATUSES.includes(project.status)) {
      activeProjects += 1;
      if (project.deadline < now) {
        overdue.push(project);
      } else if (project.deadline <= weekAhead) {
        dueThisWeek.push(project);
      }
    }

    if (REVIEW_STATUSES.includes(project.status)) pendingReviews += 1;
    if (REQUEST_STATUSES.includes(project.status)) newRequests += 1;
    if (COMPLETED_STATUSES.includes(project.status)) completedProjects += 1;

    if (project.status === 'delivered') {
      pendingPayments.count += 1;
      pendingPayments.amount += project.price;
    } else if (project.status === 'paid') {
      totalEarned += project.price;
      const earnedDate = project.paidAt || project.updatedAt;
      const bucket = bucketByKey.get(monthKey(earnedDate));
      if (bucket) {
        bucket.total += project.price;
      }
    }

    const updatedBucket = weekByKey.get(dayKey(project.updatedAt));
    if (updatedBucket) updatedBucket.count += 1;
  }

  const monthlyEarnings = monthBuckets.map(({ label, total }) => ({ label, total }));
  const weeklyActivity = weekBuckets.map(({ label, count }) => ({ label, count }));
  const recentProjects = [...projects]
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .slice(0, 5);

  res.json({
    dueThisWeek,
    overdue,
    pendingPayments,
    totalEarned,
    statusCounts,
    monthlyEarnings,
    weeklyActivity,
    recentProjects,
    upcomingAppointments,
    recentNotifications,
    totals: {
      clients: totalClients,
      projects: projects.length,
      activeProjects,
      completedProjects,
      pendingReviews,
      newRequests,
      upcomingAppointments: upcomingAppointments.length,
    },
  });
});

module.exports = { getDashboard };
