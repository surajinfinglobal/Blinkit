const PRICING_CONFIG = Object.freeze({
  handlingFee: 15,
  deliveryFee: 30,
  freeDeliveryAt: 300,
});

const COUPONS = {
  FRESHSAVER: { type: "freedelivery", min: 0 },
  SAVE10: { type: "percent", value: 10, max: 60, min: 199 },
  FLAT50: { type: "flat", value: 50, min: 399 },
};

function calculateOrderPricing(subtotal, rawCouponCode = "") {
  const couponCode =
    typeof rawCouponCode === "string" ? rawCouponCode.trim().toUpperCase() : "";
  const coupon = Object.prototype.hasOwnProperty.call(COUPONS, couponCode)
    ? COUPONS[couponCode]
    : null;

  if (couponCode && !coupon) {
    return { error: "Invalid coupon code" };
  }

  if (coupon && subtotal < coupon.min) {
    return { error: "Coupon is not valid for this order total" };
  }

  const baseDeliveryFee =
    subtotal >= PRICING_CONFIG.freeDeliveryAt ? 0 : PRICING_CONFIG.deliveryFee;
  const deliveryFee =
    coupon?.type === "freedelivery" ? 0 : baseDeliveryFee;
  let discount = 0;

  if (coupon?.type === "percent") {
    discount = Math.min(
      Math.floor((subtotal * coupon.value) / 100),
      coupon.max
    );
  } else if (coupon?.type === "flat") {
    discount = coupon.value;
  }

  return {
    deliveryFee,
    discount,
    savedAmount: discount + (PRICING_CONFIG.deliveryFee - deliveryFee),
    grandTotal: Math.max(
      0,
      subtotal + PRICING_CONFIG.handlingFee + deliveryFee - discount
    ),
    couponCode,
    couponApplied: Boolean(coupon),
    handlingFee: PRICING_CONFIG.handlingFee,
  };
}

function getOrderPricingConfig() {
  return { ...PRICING_CONFIG };
}
// chnages on order calculting 

module.exports = { calculateOrderPricing, getOrderPricingConfig };
