const { OAuth2Client } = require("google-auth-library");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const Workspace = require("../models/Workspace");
const WorkspaceMember = require("../models/WorkspaceMember");

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: "7d"
  });
};

// Seed default collaborative workspace for new users so collaborative features work seamlessly
const ensureDefaultCollabWorkspace = async (user) => {
  try {
    const existingMembership = await WorkspaceMember.findOne({ userId: user._id });
    if (!existingMembership) {
      const workspace = await Workspace.create({
        name: "Computer Science · Project Alpha",
        tagline: "Autonomous Campus Study Planner & Collaboration Suite",
        institution: user.college || "Institute of Technology",
        ownerId: user._id,
        projects: [
          {
            name: "Campus Study Planner SaaS",
            description: "Deliver modular personal productivity suites with synchronized database backend.",
            progress: 75,
            status: "Active",
            dueDate: new Date(Date.now() + 5 * 86400000).toISOString().substring(0, 10),
            lead: user.name
          },
          {
            name: "API Spec & Synchronization",
            description: "Author comprehensive OpenAPI definitions and local-first data models.",
            progress: 45,
            status: "In Review",
            dueDate: new Date(Date.now() + 10 * 86400000).toISOString().substring(0, 10),
            lead: "Ayush Kumar"
          }
        ],
        resources: [
          {
            title: "System Architecture & Data Flow.pdf",
            size: "2.4 MB",
            uploadedBy: user.name,
            date: new Date().toISOString().substring(0, 10)
          }
        ],
        activity: [
          {
            text: `<strong>${user.name}</strong> joined team workspace <em>Project Alpha</em>`,
            time: "Just now",
            icon: "👥"
          }
        ]
      });

      await WorkspaceMember.create({
        workspaceId: workspace._id,
        userId: user._id,
        role: "owner",
        title: "Lead Student Researcher"
      });
    }
  } catch (err) {
    console.error("Error setting up default workspace:", err);
  }
};

// Google ID-token verification
exports.googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json({ success: false, message: "Google ID token credential is required." });
    }

    // Verify token with Google's official client
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      return res.status(400).json({ success: false, message: "Invalid Google token payload." });
    }

    const { email, name, picture, sub: googleId } = payload;

    let user = await User.findOne({ email });

    if (!user) {
      user = await User.create({
        email,
        name: name || email.split("@")[0],
        googleId,
        avatar: picture || "",
        course: "B.Tech Computer Science",
        college: "Institute of Technology",
        role: "Lead Student Researcher"
      });
    } else {
      let updated = false;
      if (!user.googleId) {
        user.googleId = googleId;
        updated = true;
      }
      if (picture && !user.avatar) {
        user.avatar = picture;
        updated = true;
      }
      if (updated) await user.save();
    }

    await ensureDefaultCollabWorkspace(user);

    const token = generateToken(user._id);

    return res.json({
      success: true,
      message: "Google authentication successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        course: user.course,
        college: user.college,
        role: user.role,
        activeWorkspace: user.activeWorkspace
      }
    });
  } catch (error) {
    console.error("Google auth error:", error);
    return res.status(401).json({
      success: false,
      message: "Google verification failed: " + error.message
    });
  }
};

// Email/Password Signup
exports.register = async (req, res) => {
  try {
    const { name, email, password, course } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Name, email, and password are required." });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, message: "User with this email already exists." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      course: course || "B.Tech Computer Science",
      role: "Lead Student Researcher"
    });

    await ensureDefaultCollabWorkspace(user);

    const token = generateToken(user._id);

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        course: user.course,
        role: user.role,
        activeWorkspace: user.activeWorkspace
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Registration error: " + error.message });
  }
};

// Email/Password Login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required." });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    if (!user.password) {
      return res.status(400).json({
        success: false,
        message: "This account was registered via Google Sign-In. Please sign in with Google."
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    await ensureDefaultCollabWorkspace(user);

    const token = generateToken(user._id);

    return res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        course: user.course,
        role: user.role,
        activeWorkspace: user.activeWorkspace
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Login error: " + error.message });
  }
};

// Get Current User Profile
exports.getMe = async (req, res) => {
  return res.json({
    success: true,
    user: req.user
  });
};

// Update Profile
exports.updateProfile = async (req, res) => {
  try {
    const { name, course, college, year, role, activeWorkspace } = req.body;
    const user = req.user;

    if (name) user.name = name;
    if (course) user.course = course;
    if (college) user.college = college;
    if (year) user.year = year;
    if (role) user.role = role;
    if (activeWorkspace) user.activeWorkspace = activeWorkspace;

    await user.save();

    return res.json({
      success: true,
      message: "Profile updated successfully",
      user
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Update error: " + error.message });
  }
};
