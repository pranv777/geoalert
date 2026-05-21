const Subscription = require('../models/Subscription');
const logger = require('../config/logger');

// @desc    Create a subscription
// @route   POST /api/subscriptions
// @access  Private
const createSubscription = async (req, res, next) => {
  try {
    const { type, radius, longitude, latitude, address, frequency, name } = req.body;

    if (!longitude || !latitude) {
      return res.status(400).json({ error: 'Location coordinates are required.' });
    }

    // Check for duplicate active subscription
    const existing = await Subscription.findOne({
      userId: req.user._id,
      type,
      isActive: true,
    });

    if (existing) {
      return res.status(409).json({
        error: `You already have an active subscription for ${type} alerts in this area.`,
        subscription: existing,
      });
    }

    const subscription = await Subscription.create({
      userId: req.user._id,
      type,
      radius: parseInt(radius) || 5000,
      location: {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)],
        address: address || '',
      },
      frequency: frequency || 'realtime',
      name: name || `${type} alerts`,
    });

    // Join socket room for this alert type
    const io = req.app.get('io');
    if (req.user.socketId) {
      io.sockets.sockets.get(req.user.socketId)?.join(`alert_type_${type}`);
    }

    logger.info(`User ${req.user.email} subscribed to ${type} alerts`);

    res.status(201).json({ success: true, subscription });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's subscriptions
// @route   GET /api/subscriptions
// @access  Private
const getSubscriptions = async (req, res, next) => {
  try {
    const subscriptions = await Subscription.find({
      userId: req.user._id,
      isActive: true,
    }).sort({ createdAt: -1 });

    res.json({ success: true, count: subscriptions.length, subscriptions });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single subscription
// @route   GET /api/subscriptions/:id
// @access  Private
const getSubscription = async (req, res, next) => {
  try {
    const subscription = await Subscription.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    res.json({ success: true, subscription });
  } catch (error) {
    next(error);
  }
};

// @desc    Update subscription
// @route   PUT /api/subscriptions/:id
// @access  Private
const updateSubscription = async (req, res, next) => {
  try {
    const { radius, frequency, name, longitude, latitude, address } = req.body;

    const subscription = await Subscription.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    if (radius) subscription.radius = parseInt(radius);
    if (frequency) subscription.frequency = frequency;
    if (name) subscription.name = name;
    if (longitude && latitude) {
      subscription.location = {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)],
        address: address || subscription.location.address,
      };
    }

    await subscription.save();

    res.json({ success: true, subscription });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete subscription
// @route   DELETE /api/subscriptions/:id
// @access  Private
const deleteSubscription = async (req, res, next) => {
  try {
    const subscription = await Subscription.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { isActive: false },
      { new: true }
    );

    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    // Leave socket room
    const io = req.app.get('io');
    if (req.user.socketId) {
      io.sockets.sockets.get(req.user.socketId)?.leave(`alert_type_${subscription.type}`);
    }

    logger.info(`User ${req.user.email} unsubscribed from ${subscription.type} alerts`);

    res.json({ success: true, message: 'Subscription removed.' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createSubscription,
  getSubscriptions,
  getSubscription,
  updateSubscription,
  deleteSubscription,
};
