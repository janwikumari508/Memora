const Task = require("../models/Task");
const Event = require("../models/Event");
const WorkspaceMember = require("../models/WorkspaceMember");

// Unified Calendar API
// Aggregates personal tasks, assigned collaborative tasks, personal events, and team meetings
exports.getUnifiedCalendar = async (req, res) => {
  try {
    const { month, year, filterType } = req.query; // e.g. year=2026, month=10
    const userId = req.user._id;

    // Workspaces user belongs to
    const memberships = await WorkspaceMember.find({ userId }).select("workspaceId");
    const workspaceIds = memberships.map(m => m.workspaceId);

    // 1. Fetch relevant tasks:
    // User's personal tasks OR collaborative tasks assigned to user OR created by user
    const taskQuery = {
      $or: [
        { ownerId: userId, workspaceType: "personal" },
        { assignedTo: userId, workspaceType: "collaborative" },
        { workspaceId: { $in: workspaceIds }, workspaceType: "collaborative" }
      ]
    };

    if (year && month) {
      const monthPadded = String(month).padStart(2, "0");
      const prefix = `${year}-${monthPadded}`;
      taskQuery.dueDate = { $regex: `^${prefix}` };
    }

    const tasks = await Task.find(taskQuery)
      .populate("assignedTo", "name email avatar")
      .populate("ownerId", "name email avatar")
      .lean();

    // 2. Fetch relevant events:
    // Personal events OR meetings in user's workspaces OR where user is participant
    const eventQuery = {
      $or: [
        { ownerId: userId, workspaceType: "personal" },
        { "participants.userId": userId },
        { workspaceId: { $in: workspaceIds }, workspaceType: "collaborative" }
      ]
    };

    if (year && month) {
      const monthPadded = String(month).padStart(2, "0");
      const prefix = `${year}-${monthPadded}`;
      eventQuery.date = { $regex: `^${prefix}` };
    }

    const events = await Event.find(eventQuery)
      .populate("ownerId", "name email avatar")
      .populate("participants.userId", "name email avatar")
      .lean();

    // Normalize unified items
    const calendarItems = [];

    tasks.forEach(t => {
      const isAssignedToMe = t.assignedTo && t.assignedTo._id.toString() === userId.toString();
      calendarItems.push({
        id: t._id,
        itemType: "task",
        title: t.title,
        subject: t.subject || "General",
        date: t.dueDate,
        time: t.time || "",
        priority: t.priority,
        category: t.type,
        completed: t.completed,
        workspaceType: t.workspaceType,
        workspaceId: t.workspaceId,
        isAssignedToMe,
        owner: t.ownerId,
        assignedTo: t.assignedTo,
        status: t.status
      });
    });

    events.forEach(e => {
      calendarItems.push({
        id: e._id,
        itemType: "event",
        title: e.title,
        subject: e.eventType === "meeting" ? "Team Sync" : (e.eventType === "exam" ? "Examination" : "Event"),
        date: e.date,
        time: e.time || "10:00",
        priority: e.eventType === "exam" ? "High" : "Medium",
        category: e.eventType,
        completed: e.status === "completed",
        workspaceType: e.workspaceType,
        workspaceId: e.workspaceId,
        status: e.status,
        agenda: e.agenda,
        notes: e.notes,
        participants: e.participants
      });
    });

    // Apply optional filterType: 'tasks', 'events', 'meetings', 'all'
    let filtered = calendarItems;
    if (filterType && filterType !== "all") {
      filtered = calendarItems.filter(item => {
        if (filterType === "tasks") return item.itemType === "task";
        if (filterType === "events") return item.itemType === "event";
        if (filterType === "meetings") return item.category === "meeting";
        return true;
      });
    }

    // Sort by date and time
    filtered.sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return cmp;
      return (a.time || "").localeCompare(b.time || "");
    });

    return res.json({
      success: true,
      count: filtered.length,
      items: filtered
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error fetching unified calendar: " + error.message });
  }
};
