const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Symptom = require('../models/SymptomLog');
const Medication = require('../models/MedLog');
const { requireAuth, requireRole, requireSelfOrMyProvider } = require('../middleware/auth');

const router = express.Router();


// create a medication log, patients only
router.post('/', requireAuth, requireRole('patient'), async (req, res, next) => {
  try {
    const { symptom: symptomId } = req.body;

    if (!symptomId) {
      return res.status(400).json({
        success: false,
        error: 'A symptom id is required to log a medication'
      });
    }

    if (!mongoose.Types.ObjectId.isValid(symptomId)) {
      return res.status(404).json({ success: false, error: 'Symptom not found' });
    }

    // symmptom log must belong to the medication log author
    const parent = await Symptom.findOne({ _id: symptomId, patient: req.user._id });

    if (!parent) {
      return res.status(404).json({ success: false, error: 'Symptom not found' });
    }

    const { user, _id, createdAt, updatedAt, ...safeBody } = req.body;

    const medication = await Medication.create({
      ...safeBody,
      symptom: parent._id,
      user: req.user._id
    });

    res.status(201).json({ success: true, data: medication });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// list one patient's med logs,  private, self provider
// filters: ?name= &from= &to=
router.get('/user/:userId', requireAuth, requireSelfOrMyProvider('userId'), async (req, res, next) => {
  try {
    const { name, from, to } = req.query;

    const filter = { user: req.params.userId };

    // filter by medication name
    if (name) {
      const safe = name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.name = new RegExp(safe, 'i');
    }

    // filter for date taken
    if (from || to) {
      filter.takenAt = {};
      if (from) filter.takenAt.$gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        filter.takenAt.$lte = end;
      }
    }

    const medications = await Medication.find(filter)
      .populate('symptom', 'name severity onsetDate')
      .sort({ takenAt: -1 });

    res.status(200).json({
      success: true,
      count: medications.length,
      data: medications
    });
  } catch (err) {
    next(err);
  }
});


// list the med logs for one symptom, private, patient or provider
router.get('/symptom/:symptomId', requireAuth, async (req, res, next) => {
  try {
    const { symptomId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(symptomId)) {
      return res.status(404).json({ success: false, error: 'Symptom not found' });
    }

    const symptom = await Symptom.findById(symptomId);

    if (!symptom) {
      return res.status(404).json({ success: false, error: 'Symptom not found' });
    }

    // the patient who logged it
    const isOwner = symptom.patient.toString() === req.user._id.toString();

    // or the provider that patient is assigned to
    let allowed = isOwner;

    if (!isOwner && req.user.role === 'provider') {
      allowed = await User.exists({
        _id: symptom.patient,
        provider: req.user._id,
        role: 'patient'
      });
    }

    if (!allowed) {
      return res.status(404).json({ success: false, error: 'Symptom not found' });
    }

    const medications = await Medication.find({ symptom: symptom._id }).sort({ takenAt: 1 });

    res.status(200).json({
      success: true,
      count: medications.length,
      data: medications
    });
  } catch (err) {
    next(err);
  }
});

// get one med log, private, patient or patient's provider

router.get('/:medId', requireAuth, async (req, res, next) => {
  try {
    const { medId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(medId)) {
      return res.status(404).json({ success: false, error: 'Medication not found' });
    }

    const medication = await Medication.findById(medId)
      .populate('symptom', 'name severity onsetDate');

    if (!medication) {
      return res.status(404).json({ success: false, error: 'Medication not found' });
    }

    // the patient who logged it
    const isOwner = medication.patient.toString() === req.user._id.toString();

    // or the provider that patient is assigned to
    let allowed = isOwner;

    if (!isOwner && req.user.role === 'provider') {
      allowed = await User.exists({
        _id: medication.patient,
        provider: req.user._id,
        role: 'patient'
      });
    }

    if (!allowed) {
      return res.status(404).json({ success: false, error: 'Medication not found' });
    }

    res.status(200).json({ success: true, data: medication });
  } catch (err) {
    next(err);
  }
});

// update a med log, private, patient only
router.put('/:medId', requireAuth, async (req, res, next) => {
  try {
    const { medId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(medId)) {
      return res.status(404).json({ success: false, error: 'Medication not found' });
    }

    const medication = await Medication.findOne({ _id: medId, user: req.user._id });

    if (!medication) {
      return res.status(404).json({ success: false, error: 'Medication not found' });
    }

    const { user, symptom, _id, createdAt, updatedAt, ...safeBody } = req.body;

    if (Object.keys(safeBody).length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No updatable fields provided'
      });
    }

    Object.assign(medication, safeBody);
    await medication.save();

    res.status(200).json({ success: true, data: medication });
  } catch (err) {
    next(err);
  }
});

// delete a med log, private, patient only
router.delete('/:medId', requireAuth, async (req, res, next) => {
  try {
    const { medId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(medId)) {
      return res.status(404).json({ success: false, error: 'Medication not found' });
    }

    const medication = await Medication.findOne({ _id: medId, user: req.user._id });

    if (!medication) {
      return res.status(404).json({ success: false, error: 'Medication not found' });
    }

    await medication.deleteOne();

    res.status(200).json({
      success: true,
      message: `Medication "${medication.name}" deleted`,
      data: {}
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;