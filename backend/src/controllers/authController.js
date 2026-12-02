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

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  avatar: user.avatar || "",
  course: user.course || "B.Tech Computer Science",
  year: user.year || "3rd Year",
  college: user.college || "Institute of Technology",
  role: user.role || "Lead Student Researcher",
  activeWorkspace: user.activeWorkspace || "personal"
});

// Public Google OAuth Client ID (not a secret)
exports.getConfig = (req, res) => {
  return res.json({
    success: true,
    googleClientId: process.env.GOOGLE_CLIENT_ID || ""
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
    const normalizedEmail = email.toLowerCase().trim();

    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      user = await User.create({
        email: normalizedEmail,
        name: name || normalizedEmail.split("@")[0],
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
      user: formatUserResponse(user)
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

    const normalizedEmail = String(email).toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ success: false, message: "Please provide a valid email address." });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters." });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({ success: false, message: "User with this email already exists." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      course: (course && String(course).trim()) || "B.Tech Computer Science",
      role: "Lead Student Researcher"
    });

    await ensureDefaultCollabWorkspace(user);

    const token = generateToken(user._id);

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      token,
      user: formatUserResponse(user)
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

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select("+password");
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
      user: formatUserResponse(user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Login error: " + error.message });
  }
};

// Get Current User Profile
exports.getMe = async (req, res) => {
  return res.json({
    success: true,
    user: formatUserResponse(req.user)
  });
};

// Update Profile
exports.updateProfile = async (req, res) => {
  try {
    const { name, course, college, year, role, activeWorkspace } = req.body;
    const user = req.user;

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (!trimmed) {
        return res.status(400).json({ success: false, message: "Name cannot be empty." });
      }
      user.name = trimmed;
    }
    if (course !== undefined && String(course).trim()) user.course = String(course).trim();
    if (college !== undefined && String(college).trim()) user.college = String(college).trim();
    if (year !== undefined && String(year).trim()) user.year = String(year).trim();
    if (role !== undefined && String(role).trim()) user.role = String(role).trim();
    if (activeWorkspace !== undefined) {
      const ws = String(activeWorkspace).toLowerCase().trim();
      if (ws !== "personal" && ws !== "collaborative") {
        return res.status(400).json({ success: false, message: "Invalid activeWorkspace value." });
      }
      user.activeWorkspace = ws;
    }

    await user.save();

    return res.json({
      success: true,
      message: "Profile updated successfully",
      user: formatUserResponse(user)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Update error: " + error.message });
  }
};
