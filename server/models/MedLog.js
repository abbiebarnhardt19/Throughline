const mongoose = require('mongoose');

const medSchema = new mongoose.Schema(
  {
    symptom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Symptom',
      required: [true, 'A medication must referrence a symptom']
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    name: {
      type: String,
      required: [true, 'Medication name is required'],
      trim: true,
      minlength: [2, 'Medication name must be at least 2 characters'],
      maxlength: [120, 'Medication name cannot exceed 120 characters']
    },
    dosage: {
      type: String,
      required: [true, 'Dosageis required'],
      minlength: [2, 'Dosage must be at least 2 characters'],
      maxlength: [120, 'Dosage cannot exceed 120 characters']
    },
    date: {
        type: String,
        required: [true, 'Date is required'],
        trim: true,
        match: [/^\d{4}-\d{2}-\d{2}$/, 'Onset date must be in YYYY-MM-DD format'],
    },
    time: {
        type: String,
        required: [true, 'Time is required'],
        trim: true,
        match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be in HH:mm (24-hour) format']
    },
    effective:{
      type: Boolean
    },
    notes: {
        type: String,
        trim: true,
        maxlength: [500, 'Notes cannot exceed 500 characters']
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true }, 
    toObject: { virtuals: true }
  }
);

module.exports = mongoose.model('Med', medSchema);