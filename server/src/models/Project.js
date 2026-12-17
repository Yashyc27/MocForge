import crypto from 'node:crypto';
import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [2, 'Project name must be at least 2 characters'],
      maxlength: [80, 'Project name must be at most 80 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters'],
      default: '',
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Used in the public mock URL: /mock/<publicKey>/...
    publicKey: {
      type: String,
      required: true,
      unique: true,
    },
  },
  { timestamps: true }
);

projectSchema.index({ owner: 1, name: 1 }, { unique: true });

projectSchema.pre('validate', function setPublicKey(next) {
  if (!this.publicKey) this.publicKey = crypto.randomBytes(8).toString('hex');
  next();
});

export default mongoose.model('Project', projectSchema);
