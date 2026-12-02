const mongoose = require("mongoose");
const Event = require("../models/Event");
const Workspace = require("../models/Workspace");
const WorkspaceMember = require("../models/WorkspaceMember");
const Notification = require("../models/Notification");

async function canAccessEvent(event, userId) {
  if (event.ownerId.toString() === userId.toString()) return true;
  if (event.workspaceType === "collaborative") {
    const isParticipant = event.participants.some(
      (p) => p.userId && p.userId.toString() === userId.toString()
    );
    if (isParticipant) return true;
    if (event.workspaceId) {
      const isMember = await WorkspaceMember.findOne({ workspaceId: event.workspaceId, userId });
      if (isMember) return true;
      const workspace = await Workspace.findById(event.workspaceId);
      if (workspace && workspace.ownerId.toString() === userId.toString()) return true;
    }
  }
  return false;
}

// Get Events
exports.getEvents = async (req, res) => {
  try {
    const { workspaceType, workspaceId, eventType, date } = req.query;
    const filter = {};

    if (workspaceType === "collaborative") {
      filter.workspaceType = "collaborative";
      if (workspaceId) {
        if (!mongoose.isValidObjectId(workspaceId)) {
          return res.status(400).json({ success: false, message: "Invalid workspaceId." });
        }
        const isMember = await WorkspaceMember.findOne({ workspaceId, userId: req.user._id });
        const workspace = !isMember ? await Workspace.findById(workspaceId) : null;
        if (!isMember && (!workspace || workspace.ownerId.toString() !== req.user._id.toString())) {
          return res.status(403).json({ success: false, message: "Access denied to workspace events." });
        }
        filter.workspaceId = workspaceId;
      } else {
        const memberships = await WorkspaceMember.find({ userId: req.user._id }).select("workspaceId");
        const workspaceIds = memberships.map((m) => m.workspaceId);
        filter.$or = [
          { workspaceId: { $in: workspaceIds } },
          { "participants.userId": req.user._id },
          { ownerId: req.user._id }
        ];
      }
    } else {
      filter.ownerId = req.user._id;
      filter.workspaceType = "personal";
    }

    if (eventType) filter.eventType = eventType;
    if (date) filter.date = date;

    const events = await Event.find(filter)
      .populate("ownerId", "name email avatar")
      .populate("participants.userId", "name email avatar")
      .sort({ date: 1, time: 1 });

    return res.json({ success: true, count: events.length, events });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error fetching events: " + error.message });
  }
};

// Create Event / Meeting
exports.createEvent = async (req, res) => {
  try {
    const {
      title,
      eventType = "meeting",
      date,
      time = "10:00",
      agenda = "",
      notes = "",
      workspaceType = "personal",
      workspaceId,
      participants = []
    } = req.body;

    if (!title || !String(title).trim() || !date) {
      return res.status(400).json({ success: false, message: "Title and date are required." });
    }

    const normalizedWs = String(workspaceType).toLowerCase() === "collaborative" ? "collaborative" : "personal";
    let validWorkspaceId = null;

    if (normalizedWs === "collaborative" && workspaceId) {
      if (!mongoose.isValidObjectId(workspaceId)) {
        return res.status(400).json({ success: false, message: "Invalid workspaceId." });
      }
      const isMember = await WorkspaceMember.findOne({ workspaceId, userId: req.user._id });
      const workspace = await Workspace.findById(workspaceId);
      if (!isMember && (!workspace || workspace.ownerId.toString() !== req.user._id.toString())) {
        return res.status(403).json({ success: false, message: "You are not a member of this workspace." });
      }
      validWorkspaceId = workspaceId;

      if (workspace) {
        workspace.activity.unshift({
          text: `<strong>${req.user.name}</strong> scheduled meeting: <em>${String(title).trim()}</em>`,
          time: "Just now",
          icon: "🗓️"
        });
        await workspace.save();
      }
    }

    const event = await Event.create({
      ownerId: req.user._id,
      title: String(title).trim(),
      eventType: ["meeting", "event", "exam", "reminder"].includes(eventType) ? eventType : "meeting",
      date: String(date).trim(),
      time: String(time || "10:00").trim(),
      agenda: String(agenda || "").trim(),
      notes: String(notes || "").trim(),
      workspaceType: normalizedWs,
      workspaceId: validWorkspaceId,
      participants: (Array.isArray(participants) ? participants : []).map((p) => ({
        userId: p.userId && mongoose.isValidObjectId(p.userId) ? p.userId : null,
        name: p.name || "",
        email: p.email || "",
        status: "invited"
      }))
    });

    // Notify participants
    if (Array.isArray(participants) && participants.length > 0) {
      for (const p of participants) {
        if (p.userId && mongoose.isValidObjectId(p.userId) && p.userId.toString() !== req.user._id.toString()) {
          await Notification.create({
            userId: p.userId,
            title: `Meeting Invitation: ${event.title}`,
            message: `${req.user.name} invited you to "${event.title}" on ${event.date} at ${event.time}.`,
            type: "meeting_invitation",
            referenceId: event._id.toString(),
            referenceModel: "Event"
          });
        }
      }
    }

    return res.status(201).json({ success: true, message: "Event scheduled successfully", event });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error creating event: " + error.message });
  }
};

// Update Event (Reschedule / Notes / Status)
exports.updateEvent = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid event ID." });
    }

    const event = await Event.findById(id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });

    const allowed = await canAccessEvent(event, req.user._id);
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Unauthorized to modify this event." });
    }

    const updates = req.body;
    const isReschedule = updates.date && updates.date !== event.date;

    ["title", "date", "time", "agenda", "notes", "status", "eventType"].forEach((field) => {
      if (updates[field] !== undefined) event[field] = updates[field];
    });

    if (isReschedule && event.status !== "cancelled") {
      event.status = "rescheduled";
    }

    await event.save();

    if (isReschedule || updates.status === "cancelled") {
      const type = updates.status === "cancelled" ? "meeting_cancelled" : "meeting_rescheduled";
      const actionText = updates.status === "cancelled"
        ? "has been cancelled"
        : `has been rescheduled to ${event.date} at ${event.time}`;

      for (const p of event.participants) {
        if (p.userId && p.userId.toString() !== req.user._id.toString()) {
          await Notification.create({
            userId: p.userId,
            title: `Meeting Update: ${event.title}`,
            message: `Meeting "${event.title}" ${actionText}.`,
            type,
            referenceId: event._id.toString(),
            referenceModel: "Event"
          });
        }
      }
    }

    return res.json({ success: true, message: "Event updated successfully", event });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error updating event: " + error.message });
  }
};

// Delete Event
exports.deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid event ID." });
    }

    const event = await Event.findById(id);
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });

    const allowed = await canAccessEvent(event, req.user._id);
    if (!allowed) {
      return res.status(403).json({ success: false, message: "Unauthorized to delete this event." });
    }

    await Event.findByIdAndDelete(id);

    return res.json({ success: true, message: "Event deleted successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error deleting event: " + error.message });
  }
};
