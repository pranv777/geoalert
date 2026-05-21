/**
 * GeoAlert Seed Script
 * Run: node backend/scripts/seed.js
 * Seeds the DB with: 1 admin, 3 users, sample alerts, subscriptions
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const AlertEvent = require('../models/AlertEvent');
const Subscription = require('../models/Subscription');

const LOCATIONS = [
  { name: 'Bengaluru',  coordinates: [77.5946, 12.9716] },
  { name: 'Mumbai',     coordinates: [72.8777, 19.0760] },
  { name: 'Delhi',      coordinates: [77.2090, 28.6139] },
  { name: 'Chennai',    coordinates: [80.2707, 13.0827] },
  { name: 'Hyderabad',  coordinates: [78.4867, 17.3850] },
];

const SAMPLE_ALERTS = [
  { type: 'weather',   severity: 'high',     title: 'Heavy Rain Warning',         message: 'Heavy rainfall expected. Avoid waterlogged areas.',     location: LOCATIONS[0], radius: 15000 },
  { type: 'traffic',   severity: 'medium',   title: 'Traffic Congestion on NH-44', message: 'Major slowdown near Electronic City. Expect 45 min delay.', location: LOCATIONS[0], radius: 8000 },
  { type: 'emergency', severity: 'critical', title: 'Gas Leak Reported',           message: 'Gas leak at Industrial Area. Residents please evacuate.',  location: LOCATIONS[1], radius: 5000 },
  { type: 'weather',   severity: 'medium',   title: 'Air Quality Alert',           message: 'AQI crossed 200. Use masks outdoors.',                   location: LOCATIONS[2], radius: 25000 },
  { type: 'traffic',   severity: 'low',      title: 'Road Closure – DND Flyway',   message: 'DND flyway closed for maintenance till 6 AM.',           location: LOCATIONS[2], radius: 3000 },
  { type: 'emergency', severity: 'high',     title: 'Flood Warning',               message: 'Low-lying areas near Adyar river may flood. Stay alert.', location: LOCATIONS[3], radius: 20000 },
  { type: 'weather',   severity: 'low',      title: 'Thunderstorm Advisory',       message: 'Isolated thunderstorms possible this evening.',           location: LOCATIONS[4], radius: 12000 },
];

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await Promise.all([
      User.deleteMany({}),
      AlertEvent.deleteMany({}),
      Subscription.deleteMany({}),
    ]);
    console.log('🗑  Cleared existing data');

    // Hash passwords
    const salt = await bcrypt.genSalt(12);
    const hashed = await bcrypt.hash('password123', salt);

    // Create users
    const users = await User.insertMany([
      {
        name: 'Admin User',
        email: 'admin@geoalert.com',
        password: hashed,
        role: 'admin',
        location: { type: 'Point', coordinates: LOCATIONS[0].coordinates, address: LOCATIONS[0].name },
      },
      {
        name: 'Aarav Shah',
        email: 'aarav@example.com',
        password: hashed,
        role: 'user',
        location: { type: 'Point', coordinates: LOCATIONS[0].coordinates, address: LOCATIONS[0].name },
        notificationPreferences: { weather: true, traffic: true, emergency: true, system: true },
      },
      {
        name: 'Priya Nair',
        email: 'priya@example.com',
        password: hashed,
        role: 'user',
        location: { type: 'Point', coordinates: LOCATIONS[1].coordinates, address: LOCATIONS[1].name },
        notificationPreferences: { weather: true, traffic: false, emergency: true, system: true },
      },
      {
        name: 'Rohan Mehta',
        email: 'rohan@example.com',
        password: hashed,
        role: 'user',
        location: { type: 'Point', coordinates: LOCATIONS[2].coordinates, address: LOCATIONS[2].name },
        notificationPreferences: { weather: false, traffic: true, emergency: true, system: false },
      },
    ]);
    console.log(`👥 Created ${users.length} users`);

    // Create 2dsphere indexes
    await User.createIndexes();
    await AlertEvent.createIndexes();
    await Subscription.createIndexes();

    // Create alerts
    const adminUser = users.find(u => u.role === 'admin');
    const alertDocs = SAMPLE_ALERTS.map(a => ({
      type: a.type,
      severity: a.severity,
      title: a.title,
      message: a.message,
      location: { type: 'Point', coordinates: a.location.coordinates, address: a.location.name },
      radius: a.radius,
      affectedCount: Math.floor(Math.random() * 200) + 10,
      source: 'manual',
      triggeredBy: adminUser._id,
      isActive: true,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    }));
    const alerts = await AlertEvent.insertMany(alertDocs);
    console.log(`🔔 Created ${alerts.length} sample alerts`);

    // Create subscriptions for regular users
    const subDocs = [
      { userId: users[1]._id, type: 'weather',   radius: 10000, location: { type: 'Point', coordinates: LOCATIONS[0].coordinates, address: LOCATIONS[0].name }, name: 'Bengaluru Home', frequency: 'realtime' },
      { userId: users[1]._id, type: 'traffic',   radius: 5000,  location: { type: 'Point', coordinates: LOCATIONS[0].coordinates, address: LOCATIONS[0].name }, name: 'Office Route',   frequency: 'realtime' },
      { userId: users[2]._id, type: 'emergency', radius: 8000,  location: { type: 'Point', coordinates: LOCATIONS[1].coordinates, address: LOCATIONS[1].name }, name: 'Mumbai Zone',    frequency: 'realtime' },
      { userId: users[3]._id, type: 'all',       radius: 15000, location: { type: 'Point', coordinates: LOCATIONS[2].coordinates, address: LOCATIONS[2].name }, name: 'Delhi All',      frequency: 'hourly' },
    ];
    const subs = await Subscription.insertMany(subDocs);
    console.log(`📍 Created ${subs.length} subscriptions`);

    console.log('\n🎉 Seed complete!\n');
    console.log('─────────────────────────────────');
    console.log('Login credentials (all use password: password123)');
    console.log('─────────────────────────────────');
    console.log('Admin : admin@geoalert.com');
    console.log('User 1: aarav@example.com');
    console.log('User 2: priya@example.com');
    console.log('User 3: rohan@example.com');
    console.log('─────────────────────────────────\n');

  } catch (err) {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 DB connection closed');
  }
}

seed();
