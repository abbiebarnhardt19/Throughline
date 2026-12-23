const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Symptom = require('../models/SymptomLog');
const Medication = require('../models/MedLog');

const { requireAuth, requireRole, requireSelf, requireSelfOrMyProvider } = require('../middleware/auth');

const router = express.Router();

// providers get all their patients
router.get('/my-patients', requireAuth, requireRole('provider'), async (req, res, next) => {
  try {
    const { active, search } = req.query;

    // filter to that provider
    const filter = {
      provider: req.user._id,
      role: 'patient'
    };

    if (search) {
      const safeSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: new RegExp(safeSearch, 'i') },
        { email: new RegExp(safeSearch, 'i') }
      ];
    }

    const patients = await User.find(filter)
      .select('name email joinDate')
      .sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: patients.length,
      data: patients
    });
  } catch (err) {
    next(err);
  }
});

// update profile
router.put('/me', requireAuth, async (req, res, next) => {
  try {
    const { name, email, password, providerEmail } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    let changed = false;

    // --- name ---
    if (name !== undefined) {
      user.name = name;
      changed = true;
    }

    // --- email ---
    if (email !== undefined) {
      user.email = email;
      changed = true;
    }

    // --- password ---
    if (password !== undefined) {
      user.password = password;
      changed = true;
    }

    // --- provider ---
    if (providerEmail !== undefined) {
      if (user.role === 'provider') {
        return res.status(400).json({
          success: false,
          error: 'Providers cannot be assigned a provider'
        });
      }

      // null or empty string unassigns
      if (providerEmail === null || providerEmail.trim() === '') {
        user.provider = undefined;
        changed = true;
      } else {

        //  find provider by email
        const target = await User.findOne({
          email: providerEmail.trim().toLowerCase(),
          role: 'provider',
        }).select('name email');

        // no provider found
        if (!target) {
          return res.status(404).json({
            success: false,
            error: `No active provider found with email "${providerEmail}"`
          });
        }

        //update provider
        user.provider = target._id;
        changed = true;
      }
    }

    if (!changed) {
      return res.status(400).json({
        success: false,
        error: 'No updatable fields provided. Allowed: name, email, password, providerEmail'
      });
    }

    await user.save(); 

    // show the provider's name and email in response instead of id
    await user.populate('provider', 'name email');

    res.status(200).json({
      success: true,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        provider: user.provider,
        joinDate: user.joinDate,
      }
    });
  } catch (err) {
    next(err);
  }
});

//get user by id
router.get('/:id', requireAuth, requireSelfOrMyProvider('id'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id)
      .select('name email role joinDate active createdAt');

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    res.status(200).json({
      success: true,
      data: user
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireSelf('id'), async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    //if provider, check if they still have patients
    if (user.role === 'provider') {
      const assigned = await User.countDocuments({ provider: user._id, role: 'patient' });
      if (assigned > 0) {
        return res.status(400).json({
          success: false,
          error: `Cannot delete account: ${assigned} patient(s) are still assigned to you.`
        });
      }
    }

    // get all symptoms
    const symptomIds = await Symptom.find({ user: user._id }).distinct('_id');

    //delete med logs for those symptoms
    const medications = await Medication.deleteMany({ symptom: { $in: symptomIds } });

    //delete symptoms
    const symptoms = await Symptom.deleteMany({ user: user._id });

    //delete user
    await user.deleteOne();

    res.status(200).json({
      success: true,
      message: `Account "${user.name}" deleted`,
      data: {
        symptomsDeleted: symptoms.deletedCount,
        medicationsDeleted: medications.deletedCount
      }
    });
  } catch (err) {
    next(err);
  }
});


module.exports = router;