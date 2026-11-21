const express = require("express");
const router = express.Router();
const calendarController = require("../controllers/calendarController");
const { authenticate } = require("../middleware/auth");

router.use(authenticate);

router.get("/", calendarController.getUnifiedCalendar);

module.exports = router;
