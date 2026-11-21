const WorkspaceMember = require("../models/WorkspaceMember");
const Workspace = require("../models/Workspace");

const checkWorkspaceAccess = async (req, res, next) => {
  try {
    const workspaceId = req.params.workspaceId || req.body.workspaceId || req.query.workspaceId;

    if (!workspaceId) {
      return res.status(400).json({ success: false, message: "Workspace ID is required." });
    }

    const membership = await WorkspaceMember.findOne({
      workspaceId,
      userId: req.user._id
    });

    if (!membership) {
      // Check if user is workspace owner directly
      const workspace = await Workspace.findById(workspaceId);
      if (workspace && workspace.ownerId.toString() === req.user._id.toString()) {
        req.workspaceRole = "owner";
        req.workspace = workspace;
        return next();
      }
      return res.status(403).json({ success: false, message: "Access denied. You are not a member of this workspace." });
    }

    req.workspaceRole = membership.role;
    next();
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error verifying workspace permissions.", error: error.message });
  }
};

module.exports = { checkWorkspaceAccess };
