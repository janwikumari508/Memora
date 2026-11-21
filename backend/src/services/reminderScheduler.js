const Task = require("../models/Task");
const Event = require("../models/Event");
const Notification = require("../models/Notification");
const NotificationPreference = require("../models/NotificationPreference");

class ReminderScheduler {
  constructor() {
    this.intervalId = null;
  }

  start(intervalMs = 60000) {
    if (this.intervalId) return;
    console.log("⏰ ReminderScheduler initialized. Checking every 60s.");
    this.processReminders();
    this.intervalId = setInterval(() => this.processReminders(), intervalMs);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  async processReminders() {
    try {
      const now = new Date();
      const todayStr = now.toISOString().substring(0, 10);
      const currentHours = String(now.getHours()).padStart(2, "0");
      const currentMinutes = String(now.getMinutes()).padStart(2, "0");
      const currentTimeStr = `${currentHours}:${currentMinutes}`;

      // 1. Process Task Reminders
      // Find tasks due today or upcoming that are not completed and reminder is enabled & not notified
      const tasksToRemind = await Task.find({
        completed: false,
        dueDate: { $lte: todayStr },
        "reminderSettings.enabled": true,
        "reminderSettings.notified": false
      });

      for (const task of tasksToRemind) {
        // Prevent duplicate notification
        const existingNotif = await Notification.findOne({
          userId: task.ownerId,
          referenceId: task._id.toString(),
          type: "task_reminder"
        });

        if (!existingNotif) {
          await Notification.create({
            userId: task.ownerId,
            title: `Reminder: ${task.title}`,
            message: `Task "${task.title}" is scheduled for ${task.dueDate} ${task.time || ''}.`,
            type: "task_reminder",
            referenceId: task._id.toString(),
            referenceModel: "Task"
          });
        }

        task.reminderSettings.notified = true;
        await task.save();
      }

      // 2. Process Event / Meeting Reminders
      const eventsToRemind = await Event.find({
        status: { $in: ["scheduled", "rescheduled"] },
        date: todayStr,
        "reminderSettings.enabled": true,
        "reminderSettings.notified": false
      });

      for (const event of eventsToRemind) {
        // Notify owner
        const existingOwnerNotif = await Notification.findOne({
          userId: event.ownerId,
          referenceId: event._id.toString(),
          type: "meeting_reminder"
        });

        if (!existingOwnerNotif) {
          await Notification.create({
            userId: event.ownerId,
            title: `Meeting Today: ${event.title}`,
            message: `"${event.title}" starts today at ${event.time}.`,
            type: "meeting_reminder",
            referenceId: event._id.toString(),
            referenceModel: "Event"
          });
        }

        // Notify participants
        for (const p of event.participants) {
          if (p.userId) {
            const existingPartNotif = await Notification.findOne({
              userId: p.userId,
              referenceId: event._id.toString(),
              type: "meeting_reminder"
            });
            if (!existingPartNotif) {
              await Notification.create({
                userId: p.userId,
                title: `Meeting Today: ${event.title}`,
                message: `"${event.title}" starts today at ${event.time}.`,
                type: "meeting_reminder",
                referenceId: event._id.toString(),
                referenceModel: "Event"
              });
            }
          }
        }

        event.reminderSettings.notified = true;
        await event.save();
      }
    } catch (error) {
      console.error("Error running reminder check:", error);
    }
  }
}

module.exports = new ReminderScheduler();
