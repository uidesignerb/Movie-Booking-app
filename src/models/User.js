'use strict';

const mongoose = require('mongoose');

// Lecture 5/6 (Class 45/46): users register with name, email and a bcrypt-hashed password.
// isAdmin separates admin from normal users (Lecture 7/8). Theatre "partners" are normal
// users who own at least one theatre (Lecture 8/9).
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    password: { type: String, required: true, select: false },
    isAdmin: { type: Boolean, required: true, default: false },
    isDemo: { type: Boolean, default: false },
    demoRole: { type: String, enum: ['viewer', 'partner', 'admin', null], default: null },
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function toPublic() {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    isAdmin: this.isAdmin,
    isDemo: this.isDemo,
    demoRole: this.demoRole,
  };
};

module.exports = mongoose.model('users', userSchema);
