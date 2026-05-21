const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['weather', 'traffic', 'emergency', 'all'],
      required: true,
    },
    radius: {
      type: Number,
      required: true,
      min: [100, 'Radius must be at least 100 meters'],
      max: [100000, 'Radius cannot exceed 100km'],
      default: 5000, // 5km default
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
    frequency: {
      type: String,
      enum: ['realtime', 'hourly', 'daily'],
      default: 'realtime',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastNotified: {
      type: Date,
      default: null,
    },
    name: {
      type: String,
      default: 'My Alert Zone',
    },
  },
  {
    timestamps: true,
  }
);

// Geospatial index
subscriptionSchema.index({ location: '2dsphere' });
subscriptionSchema.index({ userId: 1, type: 1 });

module.exports = mongoose.model('Subscription', subscriptionSchema);
