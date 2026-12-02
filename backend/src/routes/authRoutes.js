const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");

router.get("/config", authController.getConfig);
router.post("/google", authController.googleLogin);
router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/me", authenticate, authController.getMe);
router.put("/profile", authenticate, authController.updateProfile);

module.exports = router;
