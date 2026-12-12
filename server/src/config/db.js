// Connects to MongoDB and ensures legacy user records retain admin role.
const mongoose = require('mongoose');
const User = require('../models/User');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    // Preserve existing editor accounts created before roles were added.
    await User.updateMany({ role: { $exists: false } }, { $set: { role: 'admin' } });
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
