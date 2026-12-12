// Analytics, saved Report snapshots, and preserved History queries scoped to the admin editor.
const Appointment = require('../models/Appointment');
const Client = require('../models/Client');
const Payment = require('../models/Payment');
const Project = require('../models/Project');
const Report = require('../models/Report');
const asyncHandler = require('../middleware/asyncHandler');

const COMPLETED_STATUSES = ['paid', 'completed'];
const ACTIVE_STATUSES = ['editing', 'review', 'in_review', 'revision_required', 'approved', 'confirmed'];
const PENDING_STATUSES = ['submitted', 'awaiting_confirmation', 'payment_pending'];

const monthKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const buildLastSixMonths = (now) => {
  const buckets = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({
      key: monthKey(d),
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      total: 0,
      count: 0,
    });
  }
  return buckets;
};

const computeAnalyticsForAdmin = async (userId, { from, to } = {}) => {
  const dateFilter = {};
  if (from) dateFilter.$gte = new Date(from);
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    dateFilter.$lte = end;
  }
  const hasRange = Boolean(from || to);

  const projQuery = { user: userId };
  const payQuery = { user: userId };
  const apptQuery = { adminUser: userId };

  if (hasRange) {
    projQuery.createdAt = dateFilter;
    payQuery.createdAt = dateFilter;
    apptQuery.startTime = dateFilter;
  }

  const [projects, clients, payments, appointments] = await Promise.all([
    Project.find(projQuery).populate('client', 'name email company').sort({ createdAt: -1 }),
    Client.find({ user: userId }).sort({ createdAt: -1 }),
    Payment.find(payQuery).populate('client', 'name').sort({ createdAt: -1 }),
    Appointment.find(apptQuery).sort({ startTime: -1 }),
  ]);

  const now = new Date();
  const earningsMonths = buildLastSixMonths(now);
  const earningsByKey = new Map(earningsMonths.map((m) => [m.key, m]));
  const activityMonths = buildLastSixMonths(now);
  const activityByKey = new Map(activityMonths.map((m) => [m.key, m]));

  const statusBreakdown = {};
  const categoryMap = new Map();
  let totalRevenue = 0;
  let pendingPaymentsAmount = 0;
  let completedProjects = 0;
  let activeProjects = 0;
  let pendingProjects = 0;
  let deliveredProjects = 0;
  let revisionCount = 0;

  const clientStatsMap = new Map(
    clients.map((c) => [
      String(c._id),
      {
        _id: c._id,
        name: c.name,
        company: c.company || '',
        projectCount: 0,
        totalBilled: 0,
        totalPaid: 0,
        outstanding: 0,
      },
    ])
  );

  for (const project of projects) {
    statusBreakdown[project.status] = (statusBreakdown[project.status] || 0) + 1;
    revisionCount += Array.isArray(project.revisions) ? project.revisions.length : 0;

    if (COMPLETED_STATUSES.includes(project.status)) completedProjects += 1;
    if (ACTIVE_STATUSES.includes(project.status)) activeProjects += 1;
    if (PENDING_STATUSES.includes(project.status)) pendingProjects += 1;
    if (project.status === 'delivered') deliveredProjects += 1;

    const categoryName = project.category || 'General';
    if (!categoryMap.has(categoryName)) {
      categoryMap.set(categoryName, { category: categoryName, count: 0, revenue: 0 });
    }
    const cat = categoryMap.get(categoryName);
    cat.count += 1;

    const activityBucket = activityByKey.get(monthKey(project.createdAt));
    if (activityBucket) {
      activityBucket.count += 1;
    }

    const clientId = project.client?._id ? String(project.client._id) : String(project.client);
    const clientRow = clientStatsMap.get(clientId);
    if (clientRow) {
      clientRow.projectCount += 1;
      clientRow.totalBilled += project.price;
    }

    if (project.status === 'paid') {
      totalRevenue += project.price;
      cat.revenue += project.price;
      if (clientRow) clientRow.totalPaid += project.price;

      const earnedBucket = earningsByKey.get(monthKey(project.paidAt || project.updatedAt));
      if (earnedBucket) earnedBucket.total += project.price;
    } else {
      pendingPaymentsAmount += project.price;
      if (clientRow) clientRow.outstanding += project.price;
    }
  }

  const appointmentStats = {
    total: appointments.length,
    pending: 0,
    confirmed: 0,
    rescheduled: 0,
    completed: 0,
    cancelled: 0,
  };
  for (const appt of appointments) {
    if (appointmentStats[appt.status] !== undefined) {
      appointmentStats[appt.status] += 1;
    }
  }

  const successfulPayments = payments.filter((p) => p.status === 'successful');
  const paymentStats = {
    transactionCount: payments.length,
    successfulCount: successfulPayments.length,
    totalRecordedPaid: successfulPayments.reduce((sum, p) => sum + p.amount, 0),
    offlineCount: successfulPayments.filter((p) => p.gateway === 'offline').length,
    gatewayCount: successfulPayments.filter((p) => p.gateway === 'razorpay_test').length,
  };

  return {
    summary: {
      totalProjects: projects.length,
      completedProjects,
      activeProjects,
      pendingProjects,
      deliveredProjects,
      totalRevenue,
      pendingPaymentsAmount,
      appointmentCount: appointments.length,
      revisionCount,
    },
    monthlyEarnings: earningsMonths.map(({ label, total }) => ({ label, total })),
    monthlyActivity: activityMonths.map(({ label, count }) => ({ label, count })),
    statusBreakdown,
    categoryDistribution: Array.from(categoryMap.values()).sort((a, b) => b.count - a.count),
    appointmentStats,
    paymentStats,
    clientPerformance: Array.from(clientStatsMap.values()).sort((a, b) => b.totalBilled - a.totalBilled),
  };
};

const getAnalytics = asyncHandler(async (req, res) => {
  const analytics = await computeAnalyticsForAdmin(req.user._id, {
    from: req.query.from,
    to: req.query.to,
  });
  res.json(analytics);
});

const getSavedReports = asyncHandler(async (req, res) => {
  const reports = await Report.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ reports });
});

const createSavedReport = asyncHandler(async (req, res) => {
  const { title, periodStart, periodEnd } = req.body;
  const metrics = await computeAnalyticsForAdmin(req.user._id, {
    from: periodStart,
    to: periodEnd,
  });

  const report = await Report.create({
    user: req.user._id,
    generatedBy: req.user._id,
    title: title || `EditFlow Report (${new Date().toLocaleDateString('en-IN')})`,
    periodStart: periodStart ? new Date(periodStart) : null,
    periodEnd: periodEnd ? new Date(periodEnd) : null,
    metrics,
  });

  res.status(201).json({ report });
});

const deleteSavedReport = asyncHandler(async (req, res) => {
  const report = await Report.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!report) {
    return res.status(404).json({ message: 'Report not found' });
  }
  return res.json({ message: 'Report deleted' });
});

const getHistory = asyncHandler(async (req, res) => {
  const { clientId, status, category, from, to, archived } = req.query;
  const dateFilter = {};
  if (from) dateFilter.$gte = new Date(from);
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    dateFilter.$lte = end;
  }
  const hasRange = Boolean(from || to);

  const clientQuery = { user: req.user._id };
  const projectQuery = { user: req.user._id };
  const paymentQuery = { user: req.user._id };
  const apptQuery = { adminUser: req.user._id };
  const reportQuery = { user: req.user._id };

  if (clientId) {
    clientQuery._id = clientId;
    projectQuery.client = clientId;
    paymentQuery.client = clientId;
    apptQuery.client = clientId;
  }
  if (status) {
    projectQuery.status = status;
  }
  if (category) {
    projectQuery.category = category;
  }
  if (archived === 'only') {
    clientQuery.isArchived = true;
    projectQuery.isArchived = true;
  } else if (archived === 'active') {
    clientQuery.isArchived = false;
    projectQuery.isArchived = false;
  }
  if (hasRange) {
    clientQuery.createdAt = dateFilter;
    projectQuery.createdAt = dateFilter;
    paymentQuery.createdAt = dateFilter;
    apptQuery.startTime = dateFilter;
    reportQuery.createdAt = dateFilter;
  }

  const [clients, projects, payments, appointments, reports] = await Promise.all([
    Client.find(clientQuery).sort({ createdAt: -1 }),
    Project.find(projectQuery).populate('client', 'name company').sort({ updatedAt: -1 }),
    Payment.find(paymentQuery)
      .populate('client', 'name')
      .populate('project', 'title projectCode')
      .sort({ createdAt: -1 }),
    Appointment.find(apptQuery).populate('client', 'name').sort({ startTime: -1 }),
    Report.find(reportQuery).sort({ createdAt: -1 }),
  ]);

  res.json({
    clients,
    projects,
    payments,
    appointments,
    reports,
  });
});

module.exports = {
  getAnalytics,
  getSavedReports,
  createSavedReport,
  deleteSavedReport,
  getHistory,
};
