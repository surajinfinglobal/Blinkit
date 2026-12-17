
const help = require("../models/Help");

exports.sendhelp = async (req, res) => {
    console.log("Received help request from user:", req.user._id);
    try {
        const { orderId, issue } = req.body;

        if (!issue || typeof issue !== "string" || !issue.trim()) {
            return res.status(400).json({
                message: "Issue description is required and must be a non-empty string",
            });
        }

        const newHelpRequest = new help({
            userId: req.user._id,
            orderId,
            issue: issue.trim(),
        });

        await newHelpRequest.save();

        // console.log("Help request saved successfully:", newHelpRequest._id);
        return res.status(201).json({
            success: true,
            message: "Help request raised successfully",
            helpRequestId: newHelpRequest._id,
        });
    } catch (error) {
        console.error("Error raising help request:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while raising the help request",
        });
    }
}