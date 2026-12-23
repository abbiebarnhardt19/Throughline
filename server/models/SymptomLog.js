const mongoose = require('mongoose');

const symptomSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A symptom must referrence a patient']
    },
    name: {
      type: String,
      required: [true, 'Symptom name is required'],
      trim: true,
      minlength: [2, 'Symptom name must be at least 2 characters'],
      maxlength: [120, 'Symptom name cannot exceed 120 characters']
    },
    severity: {
      type: Number,
      required: [true, 'Severity is required'],
      min: [1, 'Symptom must have severity between 1 and 10'],
      max: [10, 'Symptom must have severity between 1 and 10']
    },
    onsetDate: {
        type: String,
        required: [true, 'Onset date is required'],
        trim: true,
        match: [/^\d{4}-\d{2}-\d{2}$/, 'Onset date must be in YYYY-MM-DD format'],
    },
    onsetTime: {
        type: String,
        required: [true, 'Onset time is required'],
        trim: true,
        match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Onset time must be in HH:mm (24-hour) format']
    },
    symptomEndDate: {
        type: String,
        trim: true,
        match: [/^\d{4}-\d{2}-\d{2}$/, 'Symptom end date must be in YYYY-MM-DD format'],
    },
    symtomEndTime: {
        type: String,
        trim: true,
        match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'Symptom end time must be in HH:mm (24-hour) format']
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

module.exports = mongoose.model('Symptom', symptomSchema);