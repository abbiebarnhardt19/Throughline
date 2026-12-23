const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { requireAuth} = require('../middleware/auth');
const router = express.Router();

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '1d' });

// create an account
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, providerEmail, role } = req.body;

    const user = await User.create({ name, email, password, role});

    // link to a provider
    if (providerEmail && providerEmail.trim() !== '') {
      const target = await User.findOne({
        email: providerEmail.trim().toLowerCase(),
        role: 'provider',
        active: true
      }).select('_id');

      if (target) {
        user.provider = target._id;
        await user.save();
      }
    }

    res.status(201).json({
      success: true,
      token: signToken(user._id),
      user
    });
  } catch (err) { next(err); }
});

/* POST /api/auth/login — sign into account*/
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // must explicitly request the password — select:false hides it
    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }


    res.json({ token: signToken(user._id), name: user.name });
  } catch (err) { next(err); }
});


/* GET /api/auth/me */
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    res.status(200).json({ success: true, user });
  } catch (err) { next(err); }
}); 

module.exports = router;