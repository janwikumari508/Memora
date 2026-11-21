const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true
    },
    message: {
      type: String,
      required: true
    },
    type: {
      type: String,
      enum: [
        "task_reminder",
        "task_assignment",
        "meeting_invitation",
        "meeting_reminder",
        "meeting_rescheduled",
        "meeting_cancelled",
        "project_deadline",
        "system"
      ],
      required: true,
      index: true
    },
    referenceId: {
      type: String, // ID of the task, event, or workspace
      default: ""
    },
    referenceModel: {
      type: String,
      enum: ["Task", "Event", "Workspace", "User", ""],
      default: ""
    },
    read: {
      type: Boolean,
      default: false,
      index: true
    },
    dismissed: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
