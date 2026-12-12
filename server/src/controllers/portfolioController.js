// Portfolio controllers: public approved gallery and admin-only portfolio management.
const PortfolioItem = require('../models/PortfolioItem');
const asyncHandler = require('../middleware/asyncHandler');

const pickPortfolioFields = (body) => {
  const allowed = [
    'project',
    'title',
    'category',
    'clientOrBrand',
    'completionDate',
    'duration',
    'description',
    'editingStyle',
    'mediaType',
    'thumbnailUrl',
    'videoUrl',
    'featured',
    'isApproved',
  ];
  const data = {};
  for (const key of allowed) {
    if (body[key] !== undefined) data[key] = body[key];
  }
  return data;
};

// Public gallery endpoint strictly enforces isApproved: true regardless of query parameters.
const getPublicPortfolio = asyncHandler(async (req, res) => {
  const filter = { isApproved: true };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.featured === 'true') filter.featured = true;
  if (req.query.q && req.query.q.trim()) {
    const regex = new RegExp(req.query.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { clientOrBrand: regex }, { editingStyle: regex }];
  }

  const items = await PortfolioItem.find(filter)
    .select('-project -__v')
    .sort({ featured: -1, completionDate: -1, createdAt: -1 });

  res.json({ items });
});

const getAdminPortfolio = asyncHandler(async (req, res) => {
  const items = await PortfolioItem.find({ user: req.user._id }).sort({
    featured: -1,
    createdAt: -1,
  });
  res.json({ items });
});

const createPortfolioItem = asyncHandler(async (req, res) => {
  const data = pickPortfolioFields(req.body);
  if (data.project === '') delete data.project;

  const item = await PortfolioItem.create({
    ...data,
    user: req.user._id,
  });

  res.status(201).json({ item });
});

const updatePortfolioItem = asyncHandler(async (req, res) => {
  const updates = pickPortfolioFields(req.body);
  if (updates.project === '') updates.project = null;

  const item = await PortfolioItem.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    updates,
    { new: true, runValidators: true }
  );

  if (!item) {
    return res.status(404).json({ message: 'Portfolio item not found' });
  }

  return res.json({ item });
});

const deletePortfolioItem = asyncHandler(async (req, res) => {
  const item = await PortfolioItem.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!item) {
    return res.status(404).json({ message: 'Portfolio item not found' });
  }

  return res.json({ message: 'Portfolio item deleted' });
});

module.exports = {
  getPublicPortfolio,
  getAdminPortfolio,
  createPortfolioItem,
  updatePortfolioItem,
  deletePortfolioItem,
};
