const mongoose = require("mongoose");
const Workspace = require("../models/Workspace");
const WorkspaceMember = require("../models/WorkspaceMember");
const User = require("../models/User");
const Notification = require("../models/Notification");

async function verifyMembership(workspaceId, userId) {
  if (!mongoose.isValidObjectId(workspaceId)) return { error: 400, message: "Invalid workspace ID." };
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) return { error: 404, message: "Workspace not found." };

  const membership = await WorkspaceMember.findOne({ workspaceId, userId });
  const isOwner = workspace.ownerId.toString() === userId.toString();

  if (!membership && !isOwner) {
    return { error: 403, message: "Access denied to this workspace." };
  }

  return { workspace, role: membership ? membership.role : "owner" };
}

// Get Workspaces user belongs to
exports.getUserWorkspaces = async (req, res) => {
  try {
    const memberships = await WorkspaceMember.find({ userId: req.user._id }).populate("workspaceId");
    const workspaces = memberships
      .filter((m) => m.workspaceId)
      .map((m) => ({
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

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Workspace name is required." });
    }

    const workspace = await Workspace.create({
      name: String(name).trim(),
      tagline: (tagline && String(tagline).trim()) || "Collaborative Project Workspace",
      institution: (institution && String(institution).trim()) || "Institute of Technology",
      ownerId: req.user._id,
      projects: [],
      resources: [],
      activity: [
        {
          text: `<strong>${req.user.name}</strong> created workspace <em>${String(name).trim()}</em>`,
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
    const access = await verifyMembership(id, req.user._id);
    if (access.error) {
      return res.status(access.error).json({ success: false, message: access.message });
    }

    const workspace = await Workspace.findById(id).populate("ownerId", "name email avatar");
    const members = await WorkspaceMember.find({ workspaceId: id }).populate("userId", "name email avatar course role");

    return res.json({
      success: true,
      workspace,
      members,
      currentUserRole: access.role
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

    if (!email || !String(email).trim()) {
      return res.status(400).json({ success: false, message: "Member email is required." });
    }

    const access = await verifyMembership(id, req.user._id);
    if (access.error) {
      return res.status(access.error).json({ success: false, message: access.message });
    }

    if (access.role !== "owner" && access.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only workspace owners or admins can add members." });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    let targetUser = await User.findOne({ email: normalizedEmail });
    if (!targetUser) {
      targetUser = await User.create({
        name: normalizedEmail.split("@")[0],
        email: normalizedEmail,
        role: "Student Member",
        course: "B.Tech Computer Science"
      });
    }

    const existing = await WorkspaceMember.findOne({ workspaceId: id, userId: targetUser._id });
    if (existing) {
      return res.status(400).json({ success: false, message: "User is already a member of this workspace." });
    }

    const safeRole = ["admin", "member"].includes(role) ? role : "member";
    const newMember = await WorkspaceMember.create({
      workspaceId: id,
      userId: targetUser._id,
      role: safeRole,
      title: String(title || "Collaborator").trim()
    });

    const workspace = access.workspace;
    workspace.activity.unshift({
      text: `<strong>${targetUser.name}</strong> was added to the workspace`,
      time: "Just now",
      icon: "👥"
    });
    await workspace.save();

    await Notification.create({
      userId: targetUser._id,
      title: "Workspace Invitation",
      message: `${req.user.name} added you to workspace "${workspace.name || "Collaborative Workspace"}"`,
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

    const access = await verifyMembership(id, req.user._id);
    if (access.error) {
      return res.status(access.error).json({ success: false, message: access.message });
    }

    if (access.role !== "owner" && access.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only workspace owners or admins can remove members." });
    }

    if (!mongoose.isValidObjectId(memberId)) {
      return res.status(400).json({ success: false, message: "Invalid member ID." });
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

// Add Project Milestone (Authorized members only)
exports.addProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, progress, status, dueDate, lead } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Project milestone name is required." });
    }

    const access = await verifyMembership(id, req.user._id);
    if (access.error) {
      return res.status(access.error).json({ success: false, message: access.message });
    }

    const workspace = access.workspace;
    const numericProgress = Math.max(0, Math.min(100, Number(progress) || 0));

    workspace.projects.push({
      id: "p_" + Date.now().toString(36),
      name: String(name).trim(),
      description: (description && String(description).trim()) || "",
      progress: numericProgress,
      status: status || "Active",
      dueDate: dueDate || "",
      lead: lead || req.user.name
    });

    workspace.activity.unshift({
      text: `<strong>${req.user.name}</strong> created project milestone: <em>${String(name).trim()}</em>`,
      time: "Just now",
      icon: "📁"
    });

    await workspace.save();

    return res.status(201).json({ success: true, message: "Project milestone added", projects: workspace.projects });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error adding project: " + error.message });
  }
};

// Update Project Milestone
exports.updateProject = async (req, res) => {
  try {
    const { id, projectId } = req.params;
    const access = await verifyMembership(id, req.user._id);
    if (access.error) {
      return res.status(access.error).json({ success: false, message: access.message });
    }

    const workspace = access.workspace;
    const project = workspace.projects.find((p) => p.id === projectId || String(p._id) === projectId);
    if (!project) {
      return res.status(404).json({ success: false, message: "Project milestone not found." });
    }

    const { name, description, progress, status, dueDate, lead } = req.body;
    if (name !== undefined && String(name).trim()) project.name = String(name).trim();
    if (description !== undefined) project.description = String(description).trim();
    if (progress !== undefined) {
      project.progress = Math.max(0, Math.min(100, Number(progress) || 0));
      if (project.progress === 100 && status === undefined) project.status = "Completed";
    }
    if (status !== undefined) project.status = status;
    if (dueDate !== undefined) project.dueDate = dueDate;
    if (lead !== undefined) project.lead = lead;

    await workspace.save();
    return res.json({ success: true, message: "Project milestone updated", projects: workspace.projects });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error updating project: " + error.message });
  }
};

// Delete Project Milestone
exports.deleteProject = async (req, res) => {
  try {
    const { id, projectId } = req.params;
    const access = await verifyMembership(id, req.user._id);
    if (access.error) {
      return res.status(access.error).json({ success: false, message: access.message });
    }

    const workspace = access.workspace;
    const initialLen = workspace.projects.length;
    workspace.projects = workspace.projects.filter((p) => p.id !== projectId && String(p._id) !== projectId);
    if (workspace.projects.length === initialLen) {
      return res.status(404).json({ success: false, message: "Project milestone not found." });
    }

    await workspace.save();
    return res.json({ success: true, message: "Project milestone deleted", projects: workspace.projects });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error deleting project: " + error.message });
  }
};

// Add Shared Resource
exports.addResource = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, size, url } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: "Resource title is required." });
    }

    const access = await verifyMembership(id, req.user._id);
    if (access.error) {
      return res.status(access.error).json({ success: false, message: access.message });
    }

    const workspace = access.workspace;
    workspace.resources.unshift({
      id: "res_" + Date.now().toString(36),
      title: String(title).trim(),
      size: size || "Link / Doc",
      uploadedBy: req.user.name,
      date: new Date().toISOString().substring(0, 10),
      url: url ? String(url).trim() : ""
    });

    workspace.activity.unshift({
      text: `<strong>${req.user.name}</strong> shared resource: <em>${String(title).trim()}</em>`,
      time: "Just now",
      icon: "📄"
    });

    await workspace.save();
    return res.status(201).json({ success: true, message: "Resource added", resources: workspace.resources });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error adding resource: " + error.message });
  }
};

// Delete Shared Resource
exports.deleteResource = async (req, res) => {
  try {
    const { id, resourceId } = req.params;
    const access = await verifyMembership(id, req.user._id);
    if (access.error) {
      return res.status(access.error).json({ success: false, message: access.message });
    }

    const workspace = access.workspace;
    const initialLen = workspace.resources.length;
    workspace.resources = workspace.resources.filter((r) => r.id !== resourceId && String(r._id) !== resourceId);
    if (workspace.resources.length === initialLen) {
      return res.status(404).json({ success: false, message: "Resource not found." });
    }

    await workspace.save();
    return res.json({ success: true, message: "Resource removed", resources: workspace.resources });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error deleting resource: " + error.message });
  }
};
