import mongoose from 'mongoose';

const retentionDays = Number(process.env.LOG_RETENTION_DAYS || 30);
if (!Number.isSafeInteger(retentionDays) || retentionDays <= 0) {
  throw new Error('LOG_RETENTION_DAYS must be a positive integer');
}

const requestLogSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    // Null when no endpoint matched the request.
    endpoint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Endpoint',
      default: null,
    },
    method: { type: String, required: true },
    path: { type: String, required: true },
    statusCode: { type: Number, required: true },
    durationMs: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

requestLogSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: retentionDays * 24 * 60 * 60 }
);

export default mongoose.model('RequestLog', requestLogSchema);
