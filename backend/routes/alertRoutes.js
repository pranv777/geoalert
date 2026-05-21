const express = require('express');
const {
  triggerAlert,
  getAlerts,
  getAlertHistory,
  getNearbyAlerts,
  getAlert,
  deactivateAlert,
  getAnalytics,
} = require('../controllers/alertController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', getAlerts);
router.get('/history', getAlertHistory);
router.get('/nearby', getNearbyAlerts);
router.get('/analytics', authorize('admin'), getAnalytics);
router.get('/:id', getAlert);

router.post('/trigger', authorize('admin'), triggerAlert);
router.delete('/:id', authorize('admin'), deactivateAlert);

module.exports = router;
