const express = require("express");
const { createRider, getAllRiders } = require("../controllers/riderController");
const { protectAdmin } = require("../middleware/adminAuthMiddleware");

const router = express.Router();

router.get("/", protectAdmin, getAllRiders);
router.post("/", protectAdmin, createRider);

module.exports = router;