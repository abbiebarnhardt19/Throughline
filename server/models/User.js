const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

// special characters for emails... bleh
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

//data validation/error handling
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'user name is required'],
      trim: true,
      minlength: [2, 'user name must be at least 2 characters'],
      maxlength: [120, 'user name cannot exceed 120 characters']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      unique: true,
      match: [EMAIL_REGEX, 'Please provide a valid email address']
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false  
    },
    role: {
      type: String,
      enum: ['patient', 'provider'],
      default: 'patient'      
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    joinDate: {
      type: Date,
      default: Date.now
    },
  },
  { timestamps: true }
);

// hash the password 
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();   // don't re-hash on profile edits
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// verify a login attempt 
userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

// strip the hash from any reponse
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  }
});

module.exports = mongoose.model('User', userSchema);