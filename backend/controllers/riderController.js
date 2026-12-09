const Rider = require("../models/Rider");

exports.createRider = async (req, res) => {
  const { name, phone, dl, hub, vehicle, shift } = req.body || {};
  const riderName = typeof name === "string" ? name.trim() : "";
  const riderPhone = typeof phone === "string" ? phone.trim() : "";
  const drivingLicense = typeof dl === "string" ? dl.trim() : "";
  const digits = riderPhone.replace(/\D/g, "");

  if (riderName.length < 2) {
    return res.status(400).json({ success: false, message: "Rider ka poora naam likho" });
  }
  if (digits.length < 10) {
    return res.status(400).json({ success: false, message: "Valid 10-digit phone number daalo" });
  }
  if (drivingLicense.length < 6) {
    return res.status(400).json({ success: false, message: "Valid driving license number daalo" });
  }

  try {
    const rider = await Rider.create({
      name: riderName,
      phone: riderPhone,
      dl: drivingLicense,
      hub,
      vehicle,
      shift,
    });
    return res.status(201).json({ success: true, rider });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.phone) {
      return res.status(409).json({ success: false, message: "This phone number is already registered" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: Object.values(error.errors).map((fieldError) => fieldError.message).join(", "),
      });
    }
    console.error("Rider create error:", error);
    return res.status(500).json({ success: false, message: "Rider onboard karne mein error aaya" });
  }
};

exports.getAllRiders = async (req, res) => {
  try {
    const riders = await Rider.find({ isActive: { $ne: false } }).sort({ createdAt: 1 });
    res.status(200).json({
      success: true,
      riders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Riders fetch karne mein error aaya",
      error: error.message,
    });
  }
};