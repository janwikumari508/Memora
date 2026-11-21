const express = require("express");
const router = express.Router();
const workspaceController = require("../controllers/workspaceController");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

router.get("/", workspaceController.getUserWorkspaces);
router.post("/", workspaceController.createWorkspace);
router.get("/:id", workspaceController.getWorkspaceDetails);
router.post("/:id/members", workspaceController.addMember);
router.delete("/:id/members/:memberId", workspaceController.removeMember);
router.post("/:id/projects", workspaceController.addProject);

module.exports = router;
