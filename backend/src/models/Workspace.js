const mongoose = require("mongoose");

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    tagline: {
      type: String,
      default: "Autonomous Campus Study Planner & Collaboration Suite"
    },
    institution: {
      type: String,
      default: "Institute of Technology"
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    projects: [
      {
        id: { type: String, default: () => "p_" + Date.now().toString(36) },
        name: { type: String, required: true },
        description: { type: String, default: "" },
        progress: { type: Number, default: 0, min: 0, max: 100 },
        status: { type: String, default: "Active" },
        dueDate: { type: String, default: "" },
        lead: { type: String, default: "" }
      }
    ],
    resources: [
      {
        id: { type: String, default: () => "res_" + Date.now().toString(36) },
        title: { type: String, required: true },
        size: { type: String, default: "1.0 MB" },
        uploadedBy: { type: String, default: "" },
        date: { type: String, default: "" },
        url: { type: String, default: "" }
      }
    ],
    activity: [
      {
        text: { type: String, required: true },
        time: { type: String, default: "Just now" },
        icon: { type: String, default: "✓" },
        createdAt: { type: Date, default: Date.now }
      }
    ]
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Workspace", workspaceSchema);
