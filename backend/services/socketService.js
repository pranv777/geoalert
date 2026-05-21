const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Subscription = require('../models/Subscription');
const logger = require('../config/logger');

const socketHandler = (io) => {
  // Auth middleware for socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
      if (!token) return next(new Error('Authentication required'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (!user || !user.isActive) return next(new Error('Invalid user'));

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.user;
    logger.info(`Socket connected: ${user.email} (${socket.id})`);

    // Save socketId to user document
    await User.findByIdAndUpdate(user._id, { socketId: socket.id, lastSeen: new Date() });

    // Join user's personal room
    socket.join(`user_${user._id}`);

    // Join rooms for existing subscriptions
    const subscriptions = await Subscription.find({ userId: user._id, isActive: true });
    for (const sub of subscriptions) {
      socket.join(`alert_type_${sub.type}`);
    }

    // Admins join admin room
    if (user.role === 'admin') {
      socket.join('admin_room');
    }

    // Emit connection confirmation
    socket.emit('connected', {
      userId: user._id,
      message: 'Connected to GeoAlert real-time service',
      subscriptions: subscriptions.map(s => s.type),
    });

    // Handle location update from client
    socket.on('update_location', async (data) => {
      try {
        const { longitude, latitude, address } = data;
        if (longitude == null || latitude == null) return;

        await User.findByIdAndUpdate(user._id, {
          location: {
            type: 'Point',
            coordinates: [parseFloat(longitude), parseFloat(latitude)],
            address: address || '',
          },
          lastSeen: new Date(),
        });

        socket.emit('location_updated', { longitude, latitude });
        logger.debug(`Location updated for ${user.email}: [${longitude}, ${latitude}]`);
      } catch (err) {
        logger.error(`Location update error: ${err.message}`);
      }
    });

    // Handle subscription join
    socket.on('join_alert_type', (type) => {
      socket.join(`alert_type_${type}`);
      logger.debug(`${user.email} joined alert room: ${type}`);
    });

    // Handle subscription leave
    socket.on('leave_alert_type', (type) => {
      socket.leave(`alert_type_${type}`);
      logger.debug(`${user.email} left alert room: ${type}`);
    });

    // Handle ping (keep-alive)
    socket.on('ping', () => {
      socket.emit('pong', { timestamp: Date.now() });
    });

    // Handle disconnect
    socket.on('disconnect', async (reason) => {
      logger.info(`Socket disconnected: ${user.email} - ${reason}`);
      await User.findByIdAndUpdate(user._id, { socketId: null, lastSeen: new Date() });
    });

    // Emit online user count to admins
    const onlineCount = await User.countDocuments({ socketId: { $ne: null } });
    io.to('admin_room').emit('online_users_count', { count: onlineCount });
  });
};

module.exports = socketHandler;
