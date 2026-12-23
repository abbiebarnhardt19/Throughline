const jwt = require('jsonwebtoken');
const User = require('../models/User');
const mongoose = require('mongoose');

/* Verifies the token and attaches the user to the request */
const requireAuth = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const decoded = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user)        return res.status(401).json({ error: 'Profile no longer exists' });

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// check if they have the right role
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};

//require own account (for deleting, adding logs)
const requireSelf = (paramName = 'id') => (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }

    const targetId = req.params[paramName];

    if (req.user._id.toString() === targetId) return next();

    return res.status(404).json({ success: false, error: 'User not found' });
  } catch (err) {
    next(err);
  }
};

// Self or their provider
const requireSelfOrMyProvider = (paramName = 'id') => async (req, res, next) => {
  try {
    const targetId = req.params[paramName];

    if (!mongoose.Types.ObjectId.isValid(targetId)) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    if (req.user._id.toString() === targetId) return next();

    if (req.user.role === 'provider') {
      const isMyPatient = await User.exists({
        _id: targetId,
        provider: req.user._id,
        role: 'patient'
      });
      if (isMyPatient) return next();
    }

    return res.status(404).json({ success: false, error: 'User not found' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  requireAuth,
  requireRole,
  requireSelf,
  requireSelfOrMyProvider
};