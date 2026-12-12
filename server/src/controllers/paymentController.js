// Payment controllers: offline recording, Razorpay test-mode order/verify/webhook, and billing summaries.
const Client = require('../models/Client');
const Notification = require('../models/Notification');
const Payment = require('../models/Payment');
const Project = require('../models/Project');
const asyncHandler = require('../middleware/asyncHandler');
const {
  createRazorpayOrder,
  getRazorpayCredentials,
  isRazorpayConfigured,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} = require('../utils/razorpay');

const deriveInvoiceNumber = (project) => {
  const issueYear = new Date(project.paidAt || project.createdAt || Date.now()).getFullYear();
  return `INV-${issueYear}-${String(project._id).slice(-4).toUpperCase()}`;
};

const canAccessProject = async (reqUser, project) => {
  if (!project) return false;
  if (reqUser.role === 'admin') {
    return Boolean(project.user && project.user.equals(reqUser._id));
  }
  const ownedClient = await Client.exists({ _id: project.client, accountUser: reqUser._id });
  return Boolean(ownedClient);
};

const syncProjectPaymentTotals = async (projectId) => {
  const [project, successfulPayments] = await Promise.all([
    Project.findById(projectId),
    Payment.find({ project: projectId, status: 'successful' }).select('amount paidAt'),
  ]);

  if (!project) return null;

  const paidTotal = successfulPayments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const remaining = Math.max(0, Number(project.price || 0) - paidTotal);

  if (paidTotal > 0 && remaining === 0) {
    project.status = 'paid';
    project.paymentStatus = 'successful';
    if (!project.paidAt) project.paidAt = new Date();
  } else if (paidTotal > 0) {
    project.paymentStatus = 'partially_paid';
  }

  await project.save();
  return {
    paidTotal,
    remaining,
    project,
  };
};

const buildPaidMapForProjects = async (projectIds) => {
  if (!projectIds.length) return new Map();
  const rows = await Payment.aggregate([
    { $match: { project: { $in: projectIds }, status: 'successful' } },
    { $group: { _id: '$project', totalPaid: { $sum: '$amount' } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.totalPaid]));
};

const getPaymentConfig = asyncHandler(async (req, res) => {
  const configured = isRazorpayConfigured();
  const { keyId } = getRazorpayCredentials();
  res.json({
    razorpayConfigured: configured,
    keyId: configured ? keyId : null,
    mode: configured ? (keyId.startsWith('rzp_test_') ? 'test' : 'configured') : 'unconfigured',
  });
});

const getPayments = asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const query = {};

  if (isAdmin) {
    query.user = req.user._id;
    if (req.query.clientId) query.client = req.query.clientId;
  } else {
    const ownedClients = await Client.find({ accountUser: req.user._id }).select('_id');
    const clientIds = ownedClients.map((c) => c._id);
    query.client = { $in: clientIds };
  }

  if (req.query.status) query.status = req.query.status;
  if (req.query.projectId) query.project = req.query.projectId;

  const projectQuery = isAdmin ? { user: req.user._id } : { client: query.client };

  const [payments, projects] = await Promise.all([
    Payment.find(query)
      .populate('client', 'name email company')
      .populate('project', 'title projectCode price status paymentStatus deadline')
      .sort({ createdAt: -1 }),
    Project.find(projectQuery)
      .populate('client', 'name email company')
      .sort({ createdAt: -1 }),
  ]);

  const paidByProject = await buildPaidMapForProjects(projects.map((p) => p._id));

  const projectBalances = projects.map((proj) => {
    const fromRecords = paidByProject.get(String(proj._id)) || 0;
    const paidAmount = proj.status === 'paid' && fromRecords === 0 ? proj.price : fromRecords;
    const remaining = Math.max(0, proj.price - paidAmount);
    return {
      _id: proj._id,
      projectCode: proj.projectCode,
      title: proj.title,
      client: proj.client,
      price: proj.price,
      status: proj.status,
      paymentStatus: proj.paymentStatus,
      deadline: proj.deadline,
      paidAmount,
      remaining,
      invoiceNumber: deriveInvoiceNumber(proj),
    };
  });

  const totalReceived = payments
    .filter((p) => p.status === 'successful')
    .reduce((sum, p) => sum + p.amount, 0);

  const pendingAmount = projectBalances
    .filter((p) => p.remaining > 0 && p.status !== 'paid')
    .reduce((sum, p) => sum + p.remaining, 0);

  res.json({
    payments,
    projects: projectBalances,
    summary: {
      totalReceived,
      pendingAmount,
      paymentCount: payments.length,
    },
  });
});

const getProjectPayments = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.projectId);
  if (!project || !(await canAccessProject(req.user, project))) {
    return res.status(404).json({ message: 'Project not found' });
  }

  const payments = await Payment.find({ project: project._id }).sort({ createdAt: -1 });
  const recordedPaid = payments
    .filter((p) => p.status === 'successful')
    .reduce((sum, p) => sum + p.amount, 0);
  const paidAmount = project.status === 'paid' && recordedPaid === 0 ? project.price : recordedPaid;

  return res.json({
    payments,
    summary: {
      totalAmount: project.price,
      paidAmount,
      remainingAmount: Math.max(0, project.price - paidAmount),
      invoiceNumber: deriveInvoiceNumber(project),
    },
  });
});

const recordOfflinePayment = asyncHandler(async (req, res) => {
  const { projectId, amount, method, paymentType, transactionRef, notes, paidAt } = req.body;
  const project = await Project.findOne({ _id: projectId, user: req.user._id });
  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }

  const paidMap = await buildPaidMapForProjects([project._id]);
  const alreadyPaid = paidMap.get(String(project._id)) || 0;
  const effectivePaid = project.status === 'paid' && alreadyPaid === 0 ? project.price : alreadyPaid;
  const remaining = Math.max(0, project.price - effectivePaid);
  const numericAmount = Number(amount);

  if (remaining === 0 && project.price > 0) {
    return res.status(400).json({ message: 'This project is already fully paid' });
  }
  if (numericAmount > remaining && project.price > 0) {
    return res.status(400).json({
      message: `Amount exceeds remaining balance of ${remaining}`,
    });
  }

  const payment = await Payment.create({
    user: project.user,
    project: project._id,
    client: project.client,
    recordedBy: req.user._id,
    invoiceNumber: deriveInvoiceNumber(project),
    amount: numericAmount,
    paymentType: paymentType || (numericAmount >= remaining ? 'full' : 'advance'),
    method: method || 'offline',
    gateway: 'offline',
    status: 'successful',
    transactionRef: transactionRef ? String(transactionRef).trim() : '',
    notes: notes ? String(notes).trim() : '',
    paidAt: paidAt ? new Date(paidAt) : new Date(),
  });

  const syncResult = await syncProjectPaymentTotals(project._id);
  const client = await Client.findById(project.client).select('name accountUser');

  if (client?.accountUser) {
    await Notification.create({
      recipient: client.accountUser,
      title: 'Payment recorded',
      message: `Payment of ₹${numericAmount} recorded for "${project.title}".`,
      type: 'payment_received',
      link: `/portal/projects/${project._id}`,
    });
  }

  return res.status(201).json({
    payment,
    project: syncResult.project,
    summary: {
      paidTotal: syncResult.paidTotal,
      remaining: syncResult.remaining,
    },
  });
});

const createRazorpayOrderHandler = asyncHandler(async (req, res) => {
  const { projectId, amount, paymentType } = req.body;
  const project = await Project.findById(projectId).populate('client', 'name email phone');

  if (!project || !(await canAccessProject(req.user, project))) {
    return res.status(404).json({ message: 'Project not found' });
  }

  if (!isRazorpayConfigured()) {
    return res.status(503).json({
      message: 'Razorpay test gateway is not configured on this server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env.',
    });
  }

  const paidMap = await buildPaidMapForProjects([project._id]);
  const alreadyPaid = paidMap.get(String(project._id)) || 0;
  const effectivePaid = project.status === 'paid' && alreadyPaid === 0 ? project.price : alreadyPaid;
  const remaining = Math.max(0, project.price - effectivePaid);

  if (remaining <= 0) {
    return res.status(400).json({ message: 'This project has no pending balance' });
  }

  const numericAmount = amount ? Number(amount) : remaining;
  if (!Number.isFinite(numericAmount) || numericAmount < 1 || numericAmount > remaining) {
    return res.status(400).json({
      message: `Payment amount must be between 1 and ${remaining}`,
    });
  }

  const receipt = `ef_${String(project._id).slice(-8)}_${Date.now().toString().slice(-6)}`;
  const order = await createRazorpayOrder({
    amountInRupees: numericAmount,
    receipt,
    notes: {
      projectId: String(project._id),
      projectTitle: project.title,
    },
  });

  const payment = await Payment.create({
    user: project.user,
    project: project._id,
    client: project.client._id || project.client,
    recordedBy: req.user._id,
    invoiceNumber: deriveInvoiceNumber(project),
    amount: numericAmount,
    paymentType: paymentType || (numericAmount >= remaining ? 'full' : 'advance'),
    method: 'razorpay',
    gateway: 'razorpay_test',
    status: 'pending',
    razorpayOrderId: order.id,
    notes: 'Razorpay test-mode checkout order',
  });

  const { keyId } = getRazorpayCredentials();

  return res.status(201).json({
    order,
    payment,
    keyId,
    prefill: {
      name: project.client?.name || req.user.name,
      email: project.client?.email || req.user.email,
      contact: project.client?.phone || '',
    },
  });
});

const verifyRazorpayPaymentHandler = asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, method } = req.body;

  const payment = await Payment.findOne({ razorpayOrderId: razorpay_order_id });
  if (!payment) {
    return res.status(404).json({ message: 'Payment order not found' });
  }

  const project = await Project.findById(payment.project);
  if (!project || !(await canAccessProject(req.user, project))) {
    return res.status(403).json({ message: 'You are not allowed to verify this payment' });
  }

  if (payment.status === 'successful') {
    const syncResult = await syncProjectPaymentTotals(project._id);
    return res.json({
      payment,
      project: syncResult.project,
      summary: {
        paidTotal: syncResult.paidTotal,
        remaining: syncResult.remaining,
      },
    });
  }

  const valid = verifyCheckoutSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });

  if (!valid) {
    payment.status = 'failed';
    payment.notes = 'Signature verification failed';
    await payment.save();
    return res.status(400).json({ message: 'Invalid Razorpay signature. Payment not confirmed.' });
  }

  payment.status = 'successful';
  payment.razorpayPaymentId = razorpay_payment_id;
  payment.razorpaySignature = razorpay_signature;
  payment.transactionRef = razorpay_payment_id;
  if (method) payment.method = method;
  payment.paidAt = new Date();
  await payment.save();

  const syncResult = await syncProjectPaymentTotals(project._id);

  await Notification.create({
    recipient: project.user,
    title: 'Payment received',
    message: `₹${payment.amount} received via Razorpay test mode for "${project.title}".`,
    type: 'payment_received',
    link: `/projects/${project._id}`,
  });

  return res.json({
    payment,
    project: syncResult.project,
    summary: {
      paidTotal: syncResult.paidTotal,
      remaining: syncResult.remaining,
    },
  });
});

const razorpayWebhookHandler = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body);

  if (!verifyWebhookSignature(rawBody, signature)) {
    return res.status(400).json({ message: 'Invalid webhook signature' });
  }

  const event = req.body?.event;
  const entity = req.body?.payload?.payment?.entity;

  if (!entity?.order_id) {
    return res.json({ received: true });
  }

  const payment = await Payment.findOne({ razorpayOrderId: entity.order_id });
  if (!payment) {
    return res.json({ received: true });
  }

  if (event === 'payment.captured' && payment.status !== 'successful') {
    payment.status = 'successful';
    payment.razorpayPaymentId = entity.id || payment.razorpayPaymentId;
    payment.transactionRef = entity.id || payment.transactionRef;
    payment.paidAt = new Date();
    await payment.save();
    await syncProjectPaymentTotals(payment.project);
  } else if (event === 'payment.failed' && payment.status !== 'successful') {
    payment.status = 'failed';
    payment.notes = entity.error_description || 'Razorpay webhook reported failure';
    await payment.save();
  }

  return res.json({ received: true });
});

module.exports = {
  getPaymentConfig,
  getPayments,
  getProjectPayments,
  recordOfflinePayment,
  createRazorpayOrderHandler,
  verifyRazorpayPaymentHandler,
  razorpayWebhookHandler,
};
