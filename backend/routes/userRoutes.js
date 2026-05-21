const express = require('express');
const {
  getProfile,
  updateLocation,
  updatePreferences,
  updateProfile,
  getNearbyUsers,
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/me', getProfile);
router.put('/location', updateLocation);
router.put('/preferences', updatePreferences);
router.put('/profile', updateProfile);
router.get('/nearby', authorize('admin'), getNearbyUsers);

module.exports = router;
