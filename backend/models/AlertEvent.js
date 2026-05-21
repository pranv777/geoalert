const mongoose = require('mongoose');

const alertEventSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['weather', 'traffic', 'emergency', 'system'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
      },
      address: String,
    },
    radius: {
      type: Number,
      required: true,
      default: 5000, // meters
    },
    affectedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    affectedCount: {
      type: Number,
      default: 0,
    },
    source: {
      type: String,
      enum: ['manual', 'openweather', 'system', 'admin'],
      default: 'manual',
    },
    externalData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Geospatial index
alertEventSchema.index({ location: '2dsphere' });
alertEventSchema.index({ type: 1, createdAt: -1 });
alertEventSchema.index({ isActive: 1, expiresAt: 1 });

module.exports = mongoose.model('AlertEvent', alertEventSchema);
