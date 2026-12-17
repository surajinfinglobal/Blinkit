const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware')
const {sendhelp} = require("../controllers/helpController");

router.post("/help", authMiddleware, sendhelp);

module.exports = router;