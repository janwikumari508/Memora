const Notification = require("../models/Notification");
const NotificationPreference = require("../models/NotificationPreference");

// Get notifications for authenticated user
exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({
      userId: req.user._id,
      dismissed: false
    }).sort({ createdAt: -1 }).limit(50);

    const unreadCount = await Notification.countDocuments({
      userId: req.user._id,
      read: false,
      dismissed: false
    });

    return res.json({
      success: true,
      unreadCount,
      notifications
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error fetching notifications: " + error.message });
  }
};

// Mark single or all notifications as read
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (id === "all") {
      await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });
      return res.json({ success: true, message: "All notifications marked as read" });
    }

    const notification = await Notification.findOne({ _id: id, userId: req.user._id });
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }

    notification.read = true;
    await notification.save();

    return res.json({ success: true, message: "Notification marked as read", notification });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error updating notification: " + error.message });
  }
};

// Dismiss a notification
exports.dismissNotification = async (req, res) => {
  try {
    const { id } = req.params;

    const notification = await Notification.findOne({ _id: id, userId: req.user._id });
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }

    notification.dismissed = true;
    await notification.save();

    return res.json({ success: true, message: "Notification dismissed" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error dismissing notification: " + error.message });
  }
};

// Get / Update Preferences
exports.getPreferences = async (req, res) => {
  try {
    let pref = await NotificationPreference.findOne({ userId: req.user._id });
    if (!pref) {
      pref = await NotificationPreference.create({ userId: req.user._id });
    }
    return res.json({ success: true, preferences: pref });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error fetching preferences: " + error.message });
  }
};

exports.updatePreferences = async (req, res) => {
  try {
    let pref = await NotificationPreference.findOne({ userId: req.user._id });
    if (!pref) {
      pref = new NotificationPreference({ userId: req.user._id });
    }

    [
      "taskReminders",
      "taskAssignments",
      "meetingInvitations",
      "meetingReminders",
      "projectDeadlines",
      "reminderLeadMinutes"
    ].forEach(f => {
      if (req.body[f] !== undefined) pref[f] = req.body[f];
    });

    await pref.save();

    return res.json({ success: true, message: "Preferences updated", preferences: pref });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error updating preferences: " + error.message });
  }
};
