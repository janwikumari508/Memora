const express = require("express");
const router = express.Router();
const migrationController = require("../controllers/migrationController");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

router.post("/tasks", migrationController.migrateTasks);

module.exports = router;
