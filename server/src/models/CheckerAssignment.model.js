import mongoose from 'mongoose';

const checkerAssignmentSchema = new mongoose.Schema(
  {
    assignmentCode: { type: String, required: true, unique: true },
    checkerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    checkerName: { type: String, required: true },
    tripId: { type: String, required: true },
    busNumber: { type: String, required: true },
    route: { type: String, required: true },
    assignedDate: { type: String, required: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['Scheduled', 'Active', 'Completed', 'Cancelled'],
      default: 'Scheduled',
    },
  },
  { timestamps: true }
);

export const CheckerAssignmentModel =
  mongoose.models.CheckerAssignment ||
  mongoose.model('CheckerAssignment', checkerAssignmentSchema);
