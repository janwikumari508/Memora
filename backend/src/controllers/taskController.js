const Task = require("../models/Task");
const WorkspaceMember = require("../models/WorkspaceMember");

// Get Tasks (Personal or Collaborative)
exports.getTasks = async (req, res) => {
  try {
    const { workspaceType, workspaceId, status, priority, type } = req.query;
    const filter = {};

    if (workspaceType === "collaborative") {
      filter.workspaceType = "collaborative";
      if (workspaceId) {
        // Verify user is member of this workspace
        const isMember = await WorkspaceMember.findOne({ workspaceId, userId: req.user._id });
        if (!isMember) {
          return res.status(403).json({ success: false, message: "Access denied to workspace tasks." });
        }
        filter.workspaceId = workspaceId;
      } else {
        // Find all workspaces where user is member
        const memberships = await WorkspaceMember.find({ userId: req.user._id }).select("workspaceId");
        const workspaceIds = memberships.map(m => m.workspaceId);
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

    if (!title || !dueDate) {
      return res.status(400).json({ success: false, message: "Title and dueDate are required." });
    }

    const taskData = {
      ownerId: req.user._id,
      title,
      subject: subject || "General",
      description: description || "",
      priority: priority || "Medium",
      type: type || "Study",
      workspaceType: workspaceType.toLowerCase() === "collaborative" ? "collaborative" : "personal",
      dueDate,
      time: time || "",
      reminderSettings: reminderSettings || { enabled: true, notified: false }
    };

    if (legacyLocalId) {
      taskData.legacyLocalId = legacyLocalId;
    }

    if (taskData.workspaceType === "collaborative") {
      if (workspaceId) {
        const isMember = await WorkspaceMember.findOne({ workspaceId, userId: req.user._id });
        if (!isMember) {
          return res.status(403).json({ success: false, message: "You are not a member of this workspace." });
        }
        taskData.workspaceId = workspaceId;
      }
      if (assignedTo) {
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
    const task = await Task.findById(id);

    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }

    // Authorization check
    if (task.workspaceType === "personal") {
      if (task.ownerId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: "Unauthorized. Cannot modify another user's personal task." });
      }
    } else {
      // Collaborative: Must be member of workspace or assigned or owner
      const isMember = await WorkspaceMember.findOne({ workspaceId: task.workspaceId, userId: req.user._id });
      const isOwnerOrAssignee = task.ownerId.toString() === req.user._id.toString() ||
        (task.assignedTo && task.assignedTo.toString() === req.user._id.toString());

      if (!isMember && !isOwnerOrAssignee) {
        return res.status(403).json({ success: false, message: "Unauthorized. You cannot modify this shared task." });
      }
    }

    const updates = req.body;
    if (updates.completed !== undefined) {
      task.completed = updates.completed;
      task.status = updates.completed ? "completed" : "pending";
      task.completedAt = updates.completed ? new Date() : null;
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
    const task = await Task.findById(id);

    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }

    if (task.workspaceType === "personal") {
      if (task.ownerId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: "Unauthorized to delete this task." });
      }
    } else {
      const isMember = await WorkspaceMember.findOne({ workspaceId: task.workspaceId, userId: req.user._id });
      const isOwner = task.ownerId.toString() === req.user._id.toString();
      if (!isMember && !isOwner) {
        return res.status(403).json({ success: false, message: "Unauthorized to delete this shared task." });
      }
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
    const task = await Task.findById(id);

    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }

    // Toggle
    task.completed = !task.completed;
    task.status = task.completed ? "completed" : "pending";
    task.completedAt = task.completed ? new Date() : null;

    await task.save();

    return res.json({ success: true, message: "Task status toggled", task });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error toggling task: " + error.message });
  }
};
