const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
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
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      sparse: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    subject: {
      type: String,
      default: "General",
      trim: true
    },
    description: {
      type: String,
      default: "",
      trim: true
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High"],
      default: "Medium"
    },
    type: {
      type: String,
      enum: ["Study", "Revision", "Assignment", "Exam"],
      default: "Study"
    },
    status: {
      type: String,
      enum: ["pending", "in_progress", "completed"],
      default: "pending"
    },
    completed: {
      type: Boolean,
      default: false,
      index: true
    },
    completedAt: {
      type: Date,
      default: null
    },
    dueDate: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true
    },
    time: {
      type: String, // HH:mm
      default: ""
    },
    reminderSettings: {
      enabled: { type: Boolean, default: true },
      remindAt: { type: Date, default: null },
      notified: { type: Boolean, default: false }
    },
    migratedFromLocal: {
      type: Boolean,
      default: false
    },
    legacyLocalId: {
      type: String,
      sparse: true,
      index: true
    }
  },
  {
    timestamps: true
  }
);

// Helpful compound indexes
taskSchema.index({ ownerId: 1, workspaceType: 1, dueDate: 1 });
taskSchema.index({ assignedTo: 1, workspaceType: 1, dueDate: 1 });
taskSchema.index({ workspaceId: 1, dueDate: 1 });

module.exports = mongoose.model("Task", taskSchema);
