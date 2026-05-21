const AlertEvent = require('../models/AlertEvent');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const logger = require('../config/logger');

// Helper: find users within radius using geospatial query
const findAffectedUsers = async (longitude, latitude, radius) => {
  return await User.find({
    location: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [parseFloat(longitude), parseFloat(latitude)],
        },
        $maxDistance: parseInt(radius),
      },
    },
    isActive: true,
  }).select('_id name email socketId notificationPreferences');
};

// Helper: find subscriptions within radius for a given alert type
const findAffectedSubscriptions = async (longitude, latitude, radius, alertType) => {
  const typeFilter = alertType === 'all'
    ? {}
    : { type: { $in: [alertType, 'all'] } };

  return await Subscription.find({
    ...typeFilter,
    isActive: true,
    location: {
      $geoWithin: {
        $centerSphere: [
          [parseFloat(longitude), parseFloat(latitude)],
          parseInt(radius) / 6378100, // convert meters to radians
        ],
      },
    },
  }).populate('userId', '_id name email socketId notificationPreferences');
};

// @desc    Trigger an alert (admin/system)
// @route   POST /api/alerts/trigger
// @access  Admin
const triggerAlert = async (req, res, next) => {
  try {
    const { type, severity, title, message, longitude, latitude, radius, address } = req.body;

    if (!longitude || !latitude) {
      return res.status(400).json({ error: 'Location coordinates are required.' });
    }

    // Find affected users by location proximity
    const nearbyUsers = await findAffectedUsers(longitude, latitude, radius || 5000);

    // Also find by subscriptions
    const affectedSubs = await findAffectedSubscriptions(longitude, latitude, radius || 5000, type);
    const subUserIds = new Set(affectedSubs.map(s => s.userId?._id?.toString()).filter(Boolean));

    // Merge unique affected users
    const allAffectedIds = [
      ...new Set([
        ...nearbyUsers.map(u => u._id.toString()),
        ...subUserIds,
      ])
    ];

    // Create alert event
    const alert = await AlertEvent.create({
      type,
      severity: severity || 'medium',
      title,
      message,
      location: {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)],
        address: address || '',
      },
      radius: parseInt(radius) || 5000,
      affectedUsers: allAffectedIds,
      affectedCount: allAffectedIds.length,
      source: 'admin',
      triggeredBy: req.user?._id || null,
    });

    // Push real-time notifications via Socket.io
    const io = req.app.get('io');
    const notificationPayload = {
      alertId: alert._id,
      type,
      severity: severity || 'medium',
      title,
      message,
      location: { longitude: parseFloat(longitude), latitude: parseFloat(latitude), address },
      radius: parseInt(radius) || 5000,
      timestamp: alert.createdAt,
    };

    let notifiedCount = 0;

    // Notify users who are within radius (location-based)
    for (const user of nearbyUsers) {
      const prefKey = type === 'system' ? 'system' : type;
      if (user.socketId && user.notificationPreferences[prefKey] !== false) {
        io.to(user.socketId).emit('alert', notificationPayload);
        notifiedCount++;
      }
    }

    // Broadcast to subscription room channels
    io.to(`alert_type_${type}`).emit('alert', notificationPayload);
    io.to('alert_type_all').emit('alert', notificationPayload);

    logger.info(`Alert triggered: ${type} - ${title} | Affected: ${allAffectedIds.length} users | Notified: ${notifiedCount}`);

    res.status(201).json({
      success: true,
      alert,
      affectedCount: allAffectedIds.length,
      notifiedCount,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all active alerts
// @route   GET /api/alerts
// @access  Private
const getAlerts = async (req, res, next) => {
  try {
    const { type, severity, page = 1, limit = 20 } = req.query;
    const filter = { isActive: true };
    if (type) filter.type = type;
    if (severity) filter.severity = severity;

    const alerts = await AlertEvent.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('triggeredBy', 'name email');

    const total = await AlertEvent.countDocuments(filter);

    res.json({ success: true, total, page: parseInt(page), alerts });
  } catch (error) {
    next(error);
  }
};

// @desc    Get alert history
// @route   GET /api/alerts/history
// @access  Private
const getAlertHistory = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, type, from, to } = req.query;
    const filter = {};

    if (type) filter.type = type;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const alerts = await AlertEvent.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit))
      .populate('triggeredBy', 'name email');

    const total = await AlertEvent.countDocuments(filter);

    res.json({ success: true, total, page: parseInt(page), alerts });
  } catch (error) {
    next(error);
  }
};

// @desc    Get alerts near user's current location
// @route   GET /api/alerts/nearby
// @access  Private
const getNearbyAlerts = async (req, res, next) => {
  try {
    const { longitude, latitude, radius = 10000 } = req.query;

    const lng = parseFloat(longitude) || req.user.location?.coordinates[0];
    const lat = parseFloat(latitude) || req.user.location?.coordinates[1];

    if (!lng || !lat) {
      return res.status(400).json({ error: 'Location not available. Please update your location.' });
    }

    const alerts = await AlertEvent.find({
      isActive: true,
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [lng, lat] },
          $maxDistance: parseInt(radius),
        },
      },
    }).sort({ createdAt: -1 }).limit(50);

    res.json({ success: true, count: alerts.length, alerts });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single alert
// @route   GET /api/alerts/:id
// @access  Private
const getAlert = async (req, res, next) => {
  try {
    const alert = await AlertEvent.findById(req.params.id).populate('triggeredBy', 'name email');
    if (!alert) return res.status(404).json({ error: 'Alert not found.' });
    res.json({ success: true, alert });
  } catch (error) {
    next(error);
  }
};

// @desc    Deactivate an alert
// @route   DELETE /api/alerts/:id
// @access  Admin
const deactivateAlert = async (req, res, next) => {
  try {
    const alert = await AlertEvent.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!alert) return res.status(404).json({ error: 'Alert not found.' });
    res.json({ success: true, message: 'Alert deactivated.', alert });
  } catch (error) {
    next(error);
  }
};

// @desc    Get analytics summary
// @route   GET /api/alerts/analytics
// @access  Admin
const getAnalytics = async (req, res, next) => {
  try {
    const [total, byType, bySeverity, recentAlerts] = await Promise.all([
      AlertEvent.countDocuments(),
      AlertEvent.aggregate([
        { $group: { _id: '$type', count: { $sum: 1 }, avgAffected: { $avg: '$affectedCount' } } },
      ]),
      AlertEvent.aggregate([
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
      AlertEvent.find().sort({ createdAt: -1 }).limit(5).select('type title affectedCount createdAt'),
    ]);

    const activeUsers = await User.countDocuments({ isActive: true });
    const totalAffected = await AlertEvent.aggregate([
      { $group: { _id: null, total: { $sum: '$affectedCount' } } },
    ]);

    res.json({
      success: true,
      analytics: {
        totalAlerts: total,
        activeUsers,
        totalNotifications: totalAffected[0]?.total || 0,
        byType,
        bySeverity,
        recentAlerts,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  triggerAlert,
  getAlerts,
  getAlertHistory,
  getNearbyAlerts,
  getAlert,
  deactivateAlert,
  getAnalytics,
};
