import mongoose from 'mongoose';

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const endpointSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    method: {
      type: String,
      enum: HTTP_METHODS,
      required: [true, 'Method is required'],
      uppercase: true,
    },
    path: {
      type: String,
      required: [true, 'Path is required'],
      trim: true,
      maxlength: [200, 'Path must be at most 200 characters'],
    },
    statusCode: {
      type: Number,
      default: 200,
      min: [100, 'Status code must be between 100 and 599'],
      max: [599, 'Status code must be between 100 and 599'],
    },
    responseBody: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
  },
  // minimize: false keeps an empty object responseBody ({}) as saved.
  { timestamps: true, minimize: false }
);

// One mock per method and path inside a project.
endpointSchema.index({ project: 1, method: 1, path: 1 }, { unique: true });

export default mongoose.model('Endpoint', endpointSchema);
