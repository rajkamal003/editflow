// Public/admin video portfolio showcase item; only isApproved=true items appear in public gallery.
const mongoose = require('mongoose');

const PORTFOLIO_CATEGORIES = [
  'Wedding Cinematic Films',
  'Pre-Wedding Videos',
  'Wedding Photography',
  'Instagram Reels',
  'YouTube Videos',
  'Travel Cinematics',
  'Corporate Films',
  'Product Advertisements',
  'Birthday Highlights',
  'Event Videos',
  'Color-Graded Photography',
  'Promotional Videos',
];

const portfolioItemSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    title: { type: String, required: true, trim: true },
    category: { type: String, enum: PORTFOLIO_CATEGORIES, required: true },
    clientOrBrand: { type: String, trim: true, default: '' },
    completionDate: { type: Date, default: Date.now },
    duration: { type: String, trim: true, default: '02:30' },
    description: { type: String, trim: true, default: '' },
    editingStyle: { type: String, trim: true, default: 'Cinematic' },
    mediaType: { type: String, enum: ['video', 'image'], default: 'video' },
    thumbnailUrl: { type: String, trim: true, default: '' },
    videoUrl: { type: String, trim: true, default: '' },
    featured: { type: Boolean, default: false },
    isApproved: { type: Boolean, default: false },
  },
  { timestamps: true }
);

portfolioItemSchema.index({ isApproved: 1, featured: -1, completionDate: -1 });
portfolioItemSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('PortfolioItem', portfolioItemSchema);
module.exports.PORTFOLIO_CATEGORIES = PORTFOLIO_CATEGORIES;
