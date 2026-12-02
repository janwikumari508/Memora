const mongoose = require("mongoose");
const Task = require("../models/Task");
const Workspace = require("../models/Workspace");
const WorkspaceMember = require("../models/WorkspaceMember");

async function canAccessTask(task, userId) {
  if (task.workspaceType === "personal") {
    return task.ownerId.toString() === userId.toString();
  }
  const isOwnerOrAssignee =
    task.ownerId.toString() === userId.toString() ||
    (task.assignedTo && task.assignedTo.toString() === userId.toString());
  if (isOwnerOrAssignee) return true;
  if (task.workspaceId) {
    const isMember = await WorkspaceMember.findOne({ workspaceId: task.workspaceId, userId });
    if (isMember) return true;
    const workspace = await Workspace.findById(task.workspaceId);
    if (workspace && workspace.ownerId.toString() === userId.toString()) return true;
  }
  return false;
}

// Get Tasks (Personal, Collaborative, or All)
exports.getTasks = async (req, res) => {
  try {
    const { workspaceType, workspaceId, status, priority, type } = req.query;
    const filter = {};

    if (workspaceType === "all") {
      const memberships = await WorkspaceMember.find({ userId: req.user._id }).select("workspaceId");
      const workspaceIds = memberships.map((m) => m.workspaceId);
      filter.$or = [
        { ownerId: req.user._id, workspaceType: "personal" },
        { workspaceType: "collaborative", workspaceId: { $in: workspaceIds } },
        { workspaceType: "collaborative", assignedTo: req.user._id },
        { workspaceType: "collaborative", ownerId: req.user._id }
      ];
    } else if (workspaceType === "collaborative") {
      filter.workspaceType = "collaborative";
      if (workspaceId) {
        if (!mongoose.isValidObjectId(workspaceId)) {
          return res.status(400).json({ success: false, message: "Invalid workspaceId." });
        }
        const isMember = await WorkspaceMember.findOne({ workspaceId, userId: req.user._id });
        const workspace = !isMember ? await Workspace.findById(workspaceId) : null;
        if (!isMember && (!workspace || workspace.ownerId.toString() !== req.user._id.toString())) {
          return res.status(403).json({ success: false, message: "Access denied to workspace tasks." });
        }
        filter.workspaceId = workspaceId;
      } else {
        const memberships = await WorkspaceMember.find({ userId: req.user._id }).select("workspaceId");
        const workspaceIds = memberships.map((m) => m.workspaceId);
        filter.$or = [
          { workspaceId: { $in: workspaceIds } },
          { assignedTo: req.user._id },
          { ownerId: req.user._id, workspaceType: "collaborative" }
        ];
      }
    } else {
      // Personal tasks: ONLY owned by this user
      filter.ownerId = req.user._id;
      filter.workspaceType = "personal";
    }

    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (type) filter.type = type;

    const tasks = await Task.find(filter)
      .populate("assignedTo", "name email avatar")
      .populate("ownerId", "name email avatar")
      .sort({ dueDate: 1, createdAt: -1 });

    return res.json({ success: true, count: tasks.length, tasks });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error fetching tasks: " + error.message });
  }
};

// Create Task
exports.createTask = async (req, res) => {
  try {
    const {
      title,
      subject,
      description,
      priority,
      type,
      workspaceType = "personal",
      workspaceId,
      assignedTo,
      dueDate,
      time,
      reminderSettings,
      legacyLocalId
    } = req.body;

    if (!title || !String(title).trim() || !dueDate) {
      return res.status(400).json({ success: false, message: "Title and dueDate are required." });
    }

    const normalizedPriority = ["Low", "Medium", "High"].includes(priority) ? priority : "Medium";
    const normalizedType = ["Study", "Revision", "Assignment", "Exam"].includes(type) ? type : "Study";

    const taskData = {
      ownerId: req.user._id,
      title: String(title).trim(),
      subject: (subject && String(subject).trim()) || "General",
      description: (description && String(description).trim()) || "",
      priority: normalizedPriority,
      type: normalizedType,
      workspaceType: String(workspaceType).toLowerCase() === "collaborative" ? "collaborative" : "personal",
      dueDate: String(dueDate).trim(),
      time: (time && String(time).trim()) || "",
      reminderSettings: reminderSettings || { enabled: true, notified: false }
    };

    if (legacyLocalId) {
      taskData.legacyLocalId = legacyLocalId;
    }

    if (taskData.workspaceType === "collaborative") {
      let resolvedWorkspaceId = workspaceId;
      if (!resolvedWorkspaceId) {
        const defaultMembership = await WorkspaceMember.findOne({ userId: req.user._id }).select("workspaceId");
        if (defaultMembership) {
          resolvedWorkspaceId = defaultMembership.workspaceId;
        }
      }

      if (resolvedWorkspaceId) {
        if (!mongoose.isValidObjectId(resolvedWorkspaceId)) {
          return res.status(400).json({ success: false, message: "Invalid workspaceId." });
        }
        const isMember = await WorkspaceMember.findOne({ workspaceId: resolvedWorkspaceId, userId: req.user._id });
        const workspace = await Workspace.findById(resolvedWorkspaceId);
        if (!isMember && (!workspace || workspace.ownerId.toString() !== req.user._id.toString())) {
          return res.status(403).json({ success: false, message: "You are not a member of this workspace." });
        }
        taskData.workspaceId = resolvedWorkspaceId;

        if (workspace) {
          workspace.activity.unshift({
            text: `<strong>${req.user.name}</strong> added shared task: <em>${taskData.title}</em>`,
            time: "Just now",
            icon: "✓"
          });
          await workspace.save();
        }
      }
      if (assignedTo && mongoose.isValidObjectId(assignedTo)) {
        taskData.assignedTo = assignedTo;
      }
    }

    const task = await Task.create(taskData);

    return res.status(201).json({ success: true, message: "Task created successfully", task });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error creating task: " + error.message });
  }
};

// Update Task
exports.updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid task ID." });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }

    const allowed = await canAccessTask(task, req.user._id);
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Unauthorized. Cannot modify this task." });
    }

    const updates = req.body;
    if (updates.completed !== undefined) {
      task.completed = Boolean(updates.completed);
      task.status = task.completed ? "completed" : "pending";
      task.completedAt = task.completed ? new Date() : null;
    }

    if (updates.workspaceType !== undefined) {
      task.workspaceType = String(updates.workspaceType).toLowerCase() === "collaborative" ? "collaborative" : "personal";
    }

    [
      "title",
      "subject",
      "description",
      "priority",
      "type",
      "dueDate",
      "time",
      "assignedTo",
      "status"
    ].forEach((field) => {
      if (updates[field] !== undefined) {
        task[field] = updates[field];
      }
    });

    await task.save();

    return res.json({ success: true, message: "Task updated successfully", task });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error updating task: " + error.message });
  }
};

// Delete Task
exports.deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid task ID." });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }

    const allowed = await canAccessTask(task, req.user._id);
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Unauthorized to delete this task." });
    }

    await Task.findByIdAndDelete(id);

    return res.json({ success: true, message: "Task deleted successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error deleting task: " + error.message });
  }
};

// Toggle Task Completion
exports.toggleTask = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid task ID." });
    }

    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }

    const allowed = await canAccessTask(task, req.user._id);
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Unauthorized to toggle this task." });
    }

    task.completed = !task.completed;
    task.status = task.completed ? "completed" : "pending";
    task.completedAt = task.completed ? new Date() : null;

    await task.save();

    return res.json({ success: true, message: "Task status toggled", task });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error toggling task: " + error.message });
  }
};
