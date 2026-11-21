const mongoose = require("mongoose");

const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true
    },
    taskReminders: {
      type: Boolean,
      default: true
    },
    taskAssignments: {
      type: Boolean,
      default: true
    },
    meetingInvitations: {
      type: Boolean,
      default: true
    },
    meetingReminders: {
      type: Boolean,
      default: true
    },
    projectDeadlines: {
      type: Boolean,
      default: true
    },
    reminderLeadMinutes: {
      type: Number,
      default: 30 // Lead time in minutes
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("NotificationPreference", notificationPreferenceSchema);
