const express = require('express');
const mongoose = require('mongoose');
const User= require('../models/User');
const Symptom = require('../models/SymptomLog');
const Medication = require('../models/MedLog');
const { requireAuth, requireSelfOrMyProvider, requireRole } = require('../middleware/auth');

const router = express.Router();

// create a symptom log, private, only user
router.post('/', requireAuth, requireRole('patient'), async (req, res, next) => {
  try {
    const { user, _id, createdAt, updatedAt, ...safeBody } = req.body;

    const symptom = await Symptom.create({
      ...safeBody,
      patient: req.user._id 
    });

    res.status(201).json({ success: true, data: symptom });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// list one patient's symptom logs, private, patient or  provider
router.get('/user/:userId', requireAuth, requireSelfOrMyProvider('userId'), async (req, res, next) => {
  try {
    const { name, severity, minSeverity, from, to } = req.query;

    const filter = { patient: req.params.userId };

    //filter by symptom name
    if (name) {
      const safe = name.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.name = new RegExp(safe, 'i');
    }

    // filter for severity
    if (severity !== undefined) {
      filter.severity = Number(severity);
    } else if (minSeverity !== undefined) {
      filter.severity = { $gte: Number(minSeverity) };
    }

    //filter for date
    if (from || to) {
      filter.onsetDate = {};
      if (from) filter.onsetDate.$gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        filter.onsetDate.$lte = end;
      }
    }

    const symptoms = await Symptom.find(filter).sort({ onsetDate: -1 });

    res.status(200).json({
      success: true,
      count: symptoms.length,
      data: symptoms
    });
  } catch (err) {
    next(err);
  }
});

// get one symptom log with its medications
router.get('/:symptomId', requireAuth, async (req, res, next) => {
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

    const medications = await Medication.find({ symptom: symptom._id }).sort({ createdAt: 1 });

    res.status(200).json({
      success: true,
      data: { ...symptom.toObject(), medications }
    });
  } catch (err) {
    next(err);
  }
});

// update a symptom log, private, owner only
router.put('/:symptomId', requireAuth, async (req, res, next) => {
  try {
    const { symptomId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(symptomId)) {
      return res.status(404).json({ success: false, error: 'Symptom not found' });
    }

    // find the symptom
    const symptom = await Symptom.findOne({ _id: symptomId, patient: req.user._id });

    if (!symptom) {
      return res.status(404).json({ success: false, error: 'Symptom not found' });
    }

    const { patient, _id, createdAt, updatedAt, ...safeBody } = req.body;

    if (Object.keys(safeBody).length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No updatable fields provided'
      });
    }

    Object.assign(symptom, safeBody);
    await symptom.save();

    res.status(200).json({ success: true, data: symptom });
  } catch (err) {
    next(err);
  }
});

// delete a symptom log, private, owner only, cascades to medications
router.delete('/:symptomId', requireAuth, async (req, res, next) => {
  try {
    const { symptomId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(symptomId)) {
      return res.status(404).json({ success: false, error: 'Symptom not found' });
    }

    const symptom = await Symptom.findOne({ _id: symptomId, patient: req.user._id });

    if (!symptom) {
      return res.status(404).json({ success: false, error: 'Symptom not found' });
    }

    //delete meds
    const meds = await Medication.deleteMany({ symptom: symptom._id });
    
    //delete symptom
    await symptom.deleteOne();

    res.status(200).json({
      success: true,
      message: `Symptom deleted along with ${meds.deletedCount} medication(s)`,
      data: {}
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;