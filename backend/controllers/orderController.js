
const Order = require("../models/Order");
const Cart = require("../models/Cart");
const { randomBytes } = require("node:crypto");
const {
  calculateOrderPricing,
  getOrderPricingConfig,
} = require("../services/orderPricing");

exports.getPricingConfig = (req, res) => {
  return res.status(200).json({
    success: true,
    pricing: getOrderPricingConfig(),
  });
};

exports.placeOrder = async (req, res) => {
  try {
    const {
      address,
      paymentMethod,
      coupon,
    } = req.body;

    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        message: "Your cart is empty",
      });
    }

    const addressId = typeof address?.id === "string" ? address.id.trim() : "";
    const addressLabel = typeof address?.label === "string" ? address.label.trim() : "";
    const addressLine = typeof address?.line === "string" ? address.line.trim() : "";
    const addressPincode = String(address?.pincode ?? "").trim();

    if (
      !addressId ||
      !addressLabel ||
      !addressLine ||
      !/^\d{6}$/.test(addressPincode)
    ) {
      return res.status(400).json({
        message: "Delivery address must include an id, label, line, and valid 6-digit pincode",
      });
    }

    if (!["COD", "Online"].includes(paymentMethod)) {
      return res.status(400).json({
        message: "Invalid payment method",
      });
    }

    const invalidItem = cart.items.some(
      (item) =>
        !item ||
        typeof item.productId !== "string" ||
        !item.productId.trim() ||
        typeof item.name !== "string" ||
        !item.name.trim() ||
        typeof item.unit !== "string" ||
        !item.unit.trim() ||
        !Number.isFinite(item.price) ||
        item.price < 0 ||
        !Number.isInteger(item.qty) ||
        item.qty < 1
    );

    if (invalidItem) {
      return res.status(400).json({
        message: "Your cart contains an invalid item",
      });
    }

    const normalizedItems = cart.items.map((item) => ({
      productId: item.productId.trim(),
      name: item.name.trim(),
      unit: item.unit.trim(),
      price: item.price,
      quantity: item.qty,
      image: item.image || "",
    }));

    const itemTotal = normalizedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    if (!Number.isFinite(itemTotal)) {
      return res.status(400).json({
        message: "Your cart total is invalid",
      });
    }

    const couponCode =
      typeof coupon?.code === "string" ? coupon.code : "";
    const pricing = calculateOrderPricing(itemTotal, couponCode);
    if (pricing.error) {
      return res.status(400).json({ message: pricing.error });
    }

    const {
      handlingFee,
      deliveryFee,
      discount,
      savedAmount,
      grandTotal,
      couponCode: appliedCouponCode,
      couponApplied,
    } = pricing;

    const order = await Order.create({
      userId: req.user._id,
      orderId: `ORD-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`,
      items: normalizedItems,
      deliveryAddress: {
        id: addressId,
        label: addressLabel,
        line: addressLine,
        pincode: addressPincode,
        lat: address.lat,
        lng: address.lng,
      },
      paymentMethod,
      paymentStatus: "pending",
      billDetails: {
        itemTotal,
        handlingFee,
        deliveryFee,
        discount,
        savedAmount,
        grandTotal,
      },
      coupon: {
        code: couponApplied ? appliedCouponCode : "",
        applied: couponApplied,
      },
    });

    await Cart.updateOne(
      { userId: req.user._id },
      { $set: { items: [] } }
    );

    const io = req.app.get("io");
    if (io) {
      const populated = await Order.findById(order._id)
        .populate("userId", "fullName phone email")
        .populate("assignedRider", "name phone status vehicle hub");
      io.to("admin:orders").emit("admin:new_order", { order: populated || order });
    }

    return res.status(201).json({
      success: true,
      message: "Order placed successfully",
      order,
    });
  } catch (error) {
    console.error("Place order error:", error);

    return res.status(500).json({
      message: "Order place nahi ho saka",
    });
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .populate("assignedRider", "name phone status vehicle hub");

    return res.status(200).json({
      success: true,
      orders,
    });
  } catch (error) {
    console.error("Get user orders error:", error);
    return res.status(500).json({
      success: false,
      message: "Aapke orders fetch nahi ho sake",
    });
  }
};

exports.cancelorder = async (req, res)=>{
  try {
     const { orderId } = req.params;
    let order = await Order.findOne({ orderId });

    if (!order) {
      order = await Order.findById(orderId).catch(() => null);
    }
    
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Sirf ongoing orders cancel ho sakte hain
    if (!['received', 'packing'].includes(order.orderStatus)) {
      return res.status(400).json({ 
        success: false,
        message: 'Order cancel nahi ho sakta — already out for delivery' 
      });
    }
    if (order.userId && req.user && order.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Aap is order ko cancel nahi kar sakte" });
    }
    order.orderStatus = 'cancelled';
    order.cancelledAt = new Date();
     if (order.paymentMethod !== 'COD') {
      order.refundStatus = 'processing';
      order.refundAmount = order.billDetails.grandTotal;
    }
     await order.save();

    const populated = await Order.findById(order._id)
      .populate("userId", "fullName phone email")
      .populate("assignedRider", "name phone status vehicle hub");
    const io = req.app.get("io");
    if (io) {
      io.to("admin:orders").emit("admin:order_updated", {
        order: populated || order,
        action: "cancelled",
      });
      io.to(`user:${order.userId}`).emit("order_status_updated", {
        order: populated || order,
      });
    }

    res.json({
       success: true,
      message: "Order cancelled successfully",
      refund: order.paymentMethod !== 'COD' 
        ? { amount: order.billDetails.grandTotal, status: 'processing' }
        : null,
    });
  } catch (err) {
    console.error("Cancel order error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};