const express = require('express');
const {
  createOrder,
  getMyOrders,
  getProviderOrders,
  deleteProviderOrder,
  deleteOrder
} = require('../controllers/orderController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', protect, createOrder);
router.get('/my', protect, getMyOrders);
router.get('/provider', protect, getProviderOrders);
router.delete('/provider/:id', protect, deleteProviderOrder);
router.delete('/:id', protect, deleteOrder);

module.exports = router;
