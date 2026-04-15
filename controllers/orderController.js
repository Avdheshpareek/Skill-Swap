const Order = require('../models/Order');
const Skill = require('../models/Skill');

const buildProviderSummary = (items, skillsById = new Map()) => {
  const providers = new Map();

  items.forEach((item) => {
    const skill = skillsById.get(String(item.skillId));
    const providerId = item.providerId?.toString() || skill?.userId?._id?.toString() || String(item.skillId);
    const providerName = item.providerName || skill?.userId?.name || 'Unknown user';
    const providerEmail = item.providerContactEmail || skill?.contactEmail || '';
    const providerPhone = item.providerContactPhone || skill?.contactPhone || '';

    if (!providers.has(providerId)) {
      providers.set(providerId, {
        name: providerName,
        email: providerEmail,
        phone: providerPhone
      });
    }
  });

  const providerList = [...providers.values()];

  return {
    providerContactName: providerList.map((provider) => provider.name).filter(Boolean).join(', ') || 'Unknown user',
    providerContactEmail: providerList.map((provider) => provider.email).filter(Boolean).join(', ') || 'Not shared',
    providerContactPhone: providerList.map((provider) => provider.phone).filter(Boolean).join(', ')
  };
};

/**
 * POST /api/orders
 */
exports.createOrder = async (req, res) => {
  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({ message: 'Only customers can place orders.' });
    }

    const { itemIds, contactName, contactEmail, contactPhone, skillThoughts } = req.body;

    if (!Array.isArray(itemIds) || !itemIds.length) {
      return res.status(400).json({ message: 'Please select at least one skill.' });
    }

    if (!contactName || !contactEmail || !skillThoughts) {
      return res.status(400).json({ message: 'Contact name, email and request details are required.' });
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(contactEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }

    const uniqueItemIds = [...new Set(itemIds.map(String))];
    const skills = await Skill.find({ _id: { $in: uniqueItemIds } }).populate('userId', 'name');

    if (skills.length !== uniqueItemIds.length) {
      return res.status(400).json({ message: 'One or more selected skills are no longer available.' });
    }

    const items = skills.map((skill) => ({
      skillId: skill._id,
      title: skill.title,
      price: Number(skill.price || 0),
      providerId: skill.userId?._id,
      providerName: skill.userId?.name || 'Unknown user',
      providerContactEmail: skill.contactEmail || '',
      providerContactPhone: skill.contactPhone || ''
    }));

    const total = items.reduce((sum, item) => sum + item.price, 0);

    const order = await Order.create({
      customerId: req.user._id,
      items,
      contactName: contactName.trim(),
      contactEmail: contactEmail.trim().toLowerCase(),
      contactPhone: (contactPhone || '').trim(),
      skillThoughts: skillThoughts.trim(),
      total,
      status: 'placed'
    });

    res.status(201).json({
      message: `Your order is placed, ${order.contactName}.`,
      order
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to place order.', error: error.message });
  }
};

/**
 * GET /api/orders/my
 */
exports.getMyOrders = async (req, res) => {
  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({ message: 'Only customers can view placed orders.' });
    }

    const orders = await Order.find({ customerId: req.user._id }).sort({ createdAt: -1 });
    const skillIds = orders.flatMap((order) => order.items.map((item) => item.skillId));
    const skills = await Skill.find({ _id: { $in: skillIds } }).populate('userId', 'name');
    const skillsById = new Map(skills.map((skill) => [String(skill._id), skill]));

    const ordersWithProviderContact = orders.map((order) => ({
      ...order.toObject(),
      ...buildProviderSummary(order.items, skillsById)
    }));

    res.json(ordersWithProviderContact);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch orders.', error: error.message });
  }
};

/**
 * GET /api/orders/provider
 */
exports.getProviderOrders = async (req, res) => {
  try {
    if (req.user.role !== 'skill_provider') {
      return res.status(403).json({ message: 'Only skill providers can view received orders.' });
    }

    const orders = await Order.find({ 'items.providerId': req.user._id }).sort({ createdAt: -1 });

    const providerOrders = orders.map((order) => {
      const providerItems = order.items.filter(
        (item) => item.providerId?.toString() === req.user._id.toString()
      );

      return {
        ...order.toObject(),
        items: providerItems,
        providerTotal: providerItems.reduce((sum, item) => sum + Number(item.price || 0), 0)
      };
    });

    res.json(providerOrders);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch received orders.', error: error.message });
  }
};

/**
 * DELETE /api/orders/provider/:id
 */
exports.deleteProviderOrder = async (req, res) => {
  try {
    if (req.user.role !== 'skill_provider') {
      return res.status(403).json({ message: 'Only skill providers can delete received orders.' });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      'items.providerId': req.user._id
    });

    if (!order) {
      return res.status(404).json({ message: 'Received order not found.' });
    }

    const remainingItems = order.items.filter(
      (item) => item.providerId?.toString() !== req.user._id.toString()
    );

    if (!remainingItems.length) {
      await order.deleteOne();
      return res.json({ message: 'Received order deleted successfully.' });
    }

    order.items = remainingItems;
    order.total = remainingItems.reduce((sum, item) => sum + Number(item.price || 0), 0);
    await order.save();

    return res.json({ message: 'Received order deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to delete received order.', error: error.message });
  }
};

/**
 * DELETE /api/orders/:id
 */
exports.deleteOrder = async (req, res) => {
  try {
    if (req.user.role !== 'customer') {
      return res.status(403).json({ message: 'Only customers can delete orders.' });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      customerId: req.user._id
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    await order.deleteOne();

    res.json({ message: 'Order deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete order.', error: error.message });
  }
};
