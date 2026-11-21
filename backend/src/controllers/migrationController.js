const Task = require("../models/Task");

// Batch migrate tasks from client localStorage to MongoDB
exports.migrateTasks = async (req, res) => {
  try {
    const { tasks } = req.body;

    if (!Array.isArray(tasks) || tasks.length === 0) {
      return res.status(400).json({ success: false, message: "Tasks array is required for migration." });
    }

    const userId = req.user._id;
    const migratedIds = [];
    const skippedIds = [];

    for (const item of tasks) {
      const localId = item.id || item._id;

      // Duplicate prevention: check if this legacy task was already migrated for this user
      let existing = null;
      if (localId) {
        existing = await Task.findOne({
          ownerId: userId,
          legacyLocalId: String(localId)
        });
      }

      if (existing) {
        skippedIds.push(localId);
        continue;
      }

      // Create new persistent Task in MongoDB
      const newTask = await Task.create({
        ownerId: userId,
        workspaceType: (item.workspace && item.workspace.toLowerCase() === "collaborative") ? "collaborative" : "personal",
        title: item.title || item.name || "Untitled Task",
        subject: item.subject || "General",
        description: item.description || "",
        priority: item.priority || "Medium",
        type: item.type || "Study",
        status: item.completed ? "completed" : "pending",
        completed: Boolean(item.completed),
        completedAt: item.completedAt || (item.completed ? new Date() : null),
        dueDate: item.date || item.dueDate || new Date().toISOString().substring(0, 10),
        time: item.time || "",
        reminderSettings: {
          enabled: true,
          notified: false
        },
        migratedFromLocal: true,
        legacyLocalId: localId ? String(localId) : undefined
      });

      migratedIds.push({ localId, dbId: newTask._id });
    }

    return res.json({
      success: true,
      message: `Migration completed. Migrated: ${migratedIds.length}, Skipped (already exists): ${skippedIds.length}`,
      migratedCount: migratedIds.length,
      skippedCount: skippedIds.length,
      migrated: migratedIds
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Migration error: " + error.message });
  }
};
