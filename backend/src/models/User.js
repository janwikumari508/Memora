const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    password: {
      type: String,
      // Optional for Google OAuth users
      select: false
    },
    googleId: {
      type: String,
      sparse: true,
      index: true
    },
    avatar: {
      type: String,
      default: ""
    },
    course: {
      type: String,
      default: "B.Tech Computer Science"
    },
    year: {
      type: String,
      default: "3rd Year"
    },
    college: {
      type: String,
      default: "Institute of Technology"
    },
    role: {
      type: String,
      default: "Lead Student Researcher"
    },
    activeWorkspace: {
      type: String,
      enum: ["personal", "collaborative"],
      default: "personal"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("User", userSchema);
