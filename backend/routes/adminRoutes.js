const express = require('express');
const User = require('../models/User');
const AlertEvent = require('../models/AlertEvent');
const Subscription = require('../models/Subscription');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

// Promote user to admin (use carefully)
router.put('/users/:id/role', async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role.' });
    }
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
});

// Get all users
router.get('/users', async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const users = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));
    const total = await User.countDocuments();
    res.json({ success: true, total, users });
  } catch (error) {
    next(error);
  }
});

// Deactivate user
router.put('/users/:id/deactivate', async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({ success: true, message: 'User deactivated.', user });
  } catch (error) {
    next(error);
  }
});

// System broadcast alert to ALL connected users
router.post('/broadcast', async (req, res, next) => {
  try {
    const { title, message, type = 'system', severity = 'medium' } = req.body;

    const alert = await AlertEvent.create({
      type,
      severity,
      title,
      message,
      location: { type: 'Point', coordinates: [0, 0] },
      radius: 999999999,
      source: 'admin',
      triggeredBy: req.user._id,
    });

    const io = req.app.get('io');
    io.emit('alert', {
      alertId: alert._id,
      type,
      severity,
      title,
      message,
      timestamp: alert.createdAt,
      broadcast: true,
    });

    res.json({ success: true, message: 'Broadcast sent to all users.', alert });
  } catch (error) {
    next(error);
  }
});

// Get system stats
router.get('/stats', async (req, res, next) => {
  try {
    const [users, alerts, subscriptions, activeAlerts] = await Promise.all([
      User.countDocuments({ isActive: true }),
      AlertEvent.countDocuments(),
      Subscription.countDocuments({ isActive: true }),
      AlertEvent.countDocuments({ isActive: true }),
    ]);

    res.json({ success: true, stats: { users, alerts, subscriptions, activeAlerts } });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
