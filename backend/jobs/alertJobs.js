const cron = require('node-cron');
const User = require('../models/User');
const AlertEvent = require('../models/AlertEvent');
const Subscription = require('../models/Subscription');
const { fetchWeatherByCoords, shouldTriggerWeatherAlert, formatWeatherAlert } = require('../services/weatherService');
const logger = require('../config/logger');

// Track recently alerted locations to prevent duplicates
const recentWeatherAlerts = new Map(); // key: `${lng},${lat}` -> timestamp

const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour cooldown per location

/**
 * Check weather for active subscriptions and trigger alerts
 */
const checkWeatherAlerts = async (io) => {
  try {
    logger.info('Running weather alert check job...');

    const subscriptions = await Subscription.find({
      type: { $in: ['weather', 'all'] },
      isActive: true,
      frequency: { $in: ['realtime', 'hourly'] },
    }).populate('userId', '_id email socketId notificationPreferences');

    let triggered = 0;

    for (const sub of subscriptions) {
      if (!sub.userId || !sub.location?.coordinates) continue;

      const [lng, lat] = sub.location.coordinates;
      const cacheKey = `${Math.round(lng * 10) / 10},${Math.round(lat * 10) / 10}`;

      // Skip if recently alerted for this location
      const lastAlert = recentWeatherAlerts.get(cacheKey);
      if (lastAlert && Date.now() - lastAlert < ALERT_COOLDOWN_MS) continue;

      const weather = await fetchWeatherByCoords(lng, lat);
      if (!weather) continue;

      if (shouldTriggerWeatherAlert(weather)) {
        const formatted = formatWeatherAlert(weather);
        if (!formatted) continue;

        // Create alert event
        const alert = await AlertEvent.create({
          type: 'weather',
          severity: formatted.severity,
          title: formatted.title,
          message: formatted.message,
          location: {
            type: 'Point',
            coordinates: [lng, lat],
            address: weather.cityName,
          },
          radius: sub.radius,
          affectedUsers: [sub.userId._id],
          affectedCount: 1,
          source: 'openweather',
          externalData: weather.raw,
        });

        // Real-time push
        if (sub.userId.socketId && sub.userId.notificationPreferences?.weather !== false) {
          io.to(sub.userId.socketId).emit('alert', {
            alertId: alert._id,
            type: 'weather',
            severity: formatted.severity,
            title: formatted.title,
            message: formatted.message,
            location: { longitude: lng, latitude: lat, address: weather.cityName },
            timestamp: alert.createdAt,
          });
        }

        recentWeatherAlerts.set(cacheKey, Date.now());
        triggered++;
      }
    }

    logger.info(`Weather check complete. Triggered: ${triggered} alerts`);
  } catch (error) {
    logger.error(`Weather job error: ${error.message}`);
  }
};

/**
 * Expire old alerts
 */
const expireOldAlerts = async () => {
  try {
    const result = await AlertEvent.updateMany(
      { expiresAt: { $lt: new Date() }, isActive: true },
      { isActive: false }
    );
    if (result.modifiedCount > 0) {
      logger.info(`Expired ${result.modifiedCount} old alerts`);
    }
  } catch (error) {
    logger.error(`Expire alerts job error: ${error.message}`);
  }
};

/**
 * Clean up disconnected socket IDs
 */
const cleanupStaleConnections = async () => {
  try {
    const cutoff = new Date(Date.now() - 5 * 60 * 1000); // 5 min ago
    await User.updateMany(
      { lastSeen: { $lt: cutoff }, socketId: { $ne: null } },
      { socketId: null }
    );
  } catch (error) {
    logger.error(`Cleanup job error: ${error.message}`);
  }
};

/**
 * Clean old recentWeatherAlerts map entries
 */
const cleanAlertCache = () => {
  const now = Date.now();
  for (const [key, time] of recentWeatherAlerts.entries()) {
    if (now - time > ALERT_COOLDOWN_MS * 2) {
      recentWeatherAlerts.delete(key);
    }
  }
};

const startCronJobs = (io) => {
  // Weather check every 30 minutes
  cron.schedule('*/30 * * * *', () => checkWeatherAlerts(io));

  // Expire old alerts every hour
  cron.schedule('0 * * * *', expireOldAlerts);

  // Cleanup stale socket connections every 5 minutes
  cron.schedule('*/5 * * * *', cleanupStaleConnections);

  // Clean alert cache every 2 hours
  cron.schedule('0 */2 * * *', cleanAlertCache);

  logger.info('✅ Background cron jobs started');
};

module.exports = { startCronJobs, checkWeatherAlerts };
