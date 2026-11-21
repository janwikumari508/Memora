const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    workspaceType: {
      type: String,
      enum: ["personal", "collaborative"],
      default: "personal",
      index: true
    },
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      sparse: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    eventType: {
      type: String,
      enum: ["meeting", "event", "exam", "reminder"],
      default: "meeting",
      index: true
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true
    },
    time: {
      type: String, // HH:mm
      default: "10:00"
    },
    agenda: {
      type: String,
      default: ""
    },
    notes: {
      type: String,
      default: ""
    },
    status: {
      type: String,
      enum: ["scheduled", "rescheduled", "cancelled", "completed"],
      default: "scheduled"
    },
    participants: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        name: { type: String, default: "" },
        email: { type: String, default: "" },
        status: {
          type: String,
          enum: ["invited", "accepted", "declined", "tentative"],
          default: "invited"
        }
      }
    ],
    reminderSettings: {
      enabled: { type: Boolean, default: true },
      remindAt: { type: Date, default: null },
      notified: { type: Boolean, default: false }
    }
  },
  {
    timestamps: true
  }
);

eventSchema.index({ ownerId: 1, date: 1 });
eventSchema.index({ "participants.userId": 1, date: 1 });
eventSchema.index({ workspaceId: 1, date: 1 });

module.exports = mongoose.model("Event", eventSchema);
