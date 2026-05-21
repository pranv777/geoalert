const User = require('../models/User');
const Subscription = require('../models/Subscription');

// @desc    Get user profile
// @route   GET /api/users/me
// @access  Private
const getProfile = async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({ success: true, user });
};

// @desc    Update user location
// @route   PUT /api/users/location
// @access  Private
const updateLocation = async (req, res, next) => {
  try {
    const { longitude, latitude, address } = req.body;

    if (longitude == null || latitude == null) {
      return res.status(400).json({ error: 'Longitude and latitude are required.' });
    }

    if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
      return res.status(400).json({ error: 'Invalid coordinates.' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        location: {
          type: 'Point',
          coordinates: [parseFloat(longitude), parseFloat(latitude)],
          address: address || '',
        },
      },
      { new: true, runValidators: true }
    );

    // Notify via socket if connected
    const io = req.app.get('io');
    if (user.socketId) {
      io.to(user.socketId).emit('location_updated', {
        coordinates: user.location.coordinates,
      });
    }

    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

// @desc    Update notification preferences
// @route   PUT /api/users/preferences
// @access  Private
const updatePreferences = async (req, res, next) => {
  try {
    const { weather, traffic, emergency, system } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        notificationPreferences: {
          weather: weather ?? true,
          traffic: traffic ?? true,
          emergency: emergency ?? true,
          system: system ?? true,
        },
      },
      { new: true }
    );

    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

// @desc    Update profile
// @route   PUT /api/users/profile
// @access  Private
const updateProfile = async (req, res, next) => {
  try {
    const { name } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name },
      { new: true, runValidators: true }
    );
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

// @desc    Get users near a location (admin)
// @route   GET /api/users/nearby
// @access  Admin
const getNearbyUsers = async (req, res, next) => {
  try {
    const { longitude, latitude, radius = 5000 } = req.query;

    const users = await User.find({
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
    }).select('name email location lastSeen');

    res.json({ success: true, count: users.length, users });
  } catch (error) {
    next(error);
  }
};

module.exports = { getProfile, updateLocation, updatePreferences, updateProfile, getNearbyUsers };
