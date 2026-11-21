const Workspace = require("../models/Workspace");
const WorkspaceMember = require("../models/WorkspaceMember");
const User = require("../models/User");
const Notification = require("../models/Notification");

// Get Workspaces user belongs to
exports.getUserWorkspaces = async (req, res) => {
  try {
    const memberships = await WorkspaceMember.find({ userId: req.user._id }).populate("workspaceId");
    const workspaces = memberships
      .filter(m => m.workspaceId)
      .map(m => ({
        workspace: m.workspaceId,
        role: m.role,
        title: m.title
      }));

    return res.json({ success: true, count: workspaces.length, workspaces });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error fetching workspaces: " + error.message });
  }
};

// Create a new Workspace
exports.createWorkspace = async (req, res) => {
  try {
    const { name, tagline, institution } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: "Workspace name is required." });
    }

    const workspace = await Workspace.create({
      name,
      tagline: tagline || "Collaborative Project Workspace",
      institution: institution || "Institute of Technology",
      ownerId: req.user._id,
      projects: [],
      resources: [],
      activity: [
        {
          text: `<strong>${req.user.name}</strong> created workspace <em>${name}</em>`,
          time: "Just now",
          icon: "🚀"
        }
      ]
    });

    const membership = await WorkspaceMember.create({
      workspaceId: workspace._id,
      userId: req.user._id,
      role: "owner",
      title: "Workspace Lead"
    });

    return res.status(201).json({
      success: true,
      message: "Workspace created successfully",
      workspace,
      membership
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error creating workspace: " + error.message });
  }
};

// Get Workspace Details by ID
exports.getWorkspaceDetails = async (req, res) => {
  try {
    const { id } = req.params;

    // Verify membership
    const membership = await WorkspaceMember.findOne({ workspaceId: id, userId: req.user._id });
    if (!membership) {
      return res.status(403).json({ success: false, message: "Access denied to this workspace." });
    }

    const workspace = await Workspace.findById(id).populate("ownerId", "name email avatar");
    const members = await WorkspaceMember.find({ workspaceId: id }).populate("userId", "name email avatar course role");

    return res.json({
      success: true,
      workspace,
      members,
      currentUserRole: membership.role
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error fetching workspace: " + error.message });
  }
};

// Add Member to Workspace by Email
exports.addMember = async (req, res) => {
  try {
    const { id } = req.params;
    const { email, role = "member", title = "Collaborator" } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: "Member email is required." });
    }

    // Verify requester has permission (owner or admin)
    const requester = await WorkspaceMember.findOne({ workspaceId: id, userId: req.user._id });
    if (!requester || (requester.role !== "owner" && requester.role !== "admin")) {
      return res.status(403).json({ success: false, message: "Only workspace owners or admins can add members." });
    }

    let targetUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (!targetUser) {
      // Auto-create invited placeholder user
      targetUser = await User.create({
        name: email.split("@")[0],
        email: email.toLowerCase().trim(),
        role: "Student Member",
        course: "B.Tech Computer Science"
      });
    }

    // Check if already a member
    const existing = await WorkspaceMember.findOne({ workspaceId: id, userId: targetUser._id });
    if (existing) {
      return res.status(400).json({ success: false, message: "User is already a member of this workspace." });
    }

    const newMember = await WorkspaceMember.create({
      workspaceId: id,
      userId: targetUser._id,
      role,
      title
    });

    const workspace = await Workspace.findById(id);
    if (workspace) {
      workspace.activity.unshift({
        text: `<strong>${targetUser.name}</strong> was added to the workspace`,
        time: "Just now",
        icon: "👥"
      });
      await workspace.save();
    }

    // Create persistent notification for target user
    await Notification.create({
      userId: targetUser._id,
      title: "Workspace Invitation",
      message: `${req.user.name} added you to workspace "${workspace?.name || 'Collaborative Workspace'}"`,
      type: "meeting_invitation",
      referenceId: id,
      referenceModel: "Workspace"
    });

    const populated = await WorkspaceMember.findById(newMember._id).populate("userId", "name email avatar course");

    return res.status(201).json({
      success: true,
      message: "Member added successfully",
      member: populated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error adding member: " + error.message });
  }
};

// Remove Member from Workspace
exports.removeMember = async (req, res) => {
  try {
    const { id, memberId } = req.params;

    const requester = await WorkspaceMember.findOne({ workspaceId: id, userId: req.user._id });
    if (!requester || (requester.role !== "owner" && requester.role !== "admin")) {
      return res.status(403).json({ success: false, message: "Only workspace owners or admins can remove members." });
    }

    const memberToDelete = await WorkspaceMember.findOne({ workspaceId: id, userId: memberId });
    if (!memberToDelete) {
      return res.status(404).json({ success: false, message: "Member not found in workspace." });
    }

    if (memberToDelete.role === "owner") {
      return res.status(400).json({ success: false, message: "Cannot remove the workspace owner." });
    }

    await WorkspaceMember.findByIdAndDelete(memberToDelete._id);

    return res.json({ success: true, message: "Member removed from workspace" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error removing member: " + error.message });
  }
};

// Add / Update Project Milestone
exports.addProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, progress, status, dueDate, lead } = req.body;

    const workspace = await Workspace.findById(id);
    if (!workspace) return res.status(404).json({ success: false, message: "Workspace not found" });

    workspace.projects.push({
      id: "p_" + Date.now().toString(36),
      name,
      description: description || "",
      progress: progress || 0,
      status: status || "Active",
      dueDate: dueDate || "",
      lead: lead || req.user.name
    });

    workspace.activity.unshift({
      text: `<strong>${req.user.name}</strong> created project milestone: <em>${name}</em>`,
      time: "Just now",
      icon: "📁"
    });

    await workspace.save();

    return res.json({ success: true, message: "Project milestone added", projects: workspace.projects });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error adding project: " + error.message });
  }
};
