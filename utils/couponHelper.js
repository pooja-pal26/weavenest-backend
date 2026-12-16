const COUPONS = {
  WELCOME10: {
    code: "WELCOME10",
    type: "percent",
    value: 10,
    maxDiscount: 1500,
    minSubtotal: 1499,
    description: "10% off (up to ₹1,500) on orders ₹1,499+",
  },
  FESTIVE15: {
    code: "FESTIVE15",
    type: "percent",
    value: 15,
    maxDiscount: 2500,
    minSubtotal: 3999,
    description: "15% off (up to ₹2,500) on orders ₹3,999+",
  },
  WEAVE500: {
    code: "WEAVE500",
    type: "flat",
    value: 500,
    maxDiscount: 500,
    minSubtotal: 2999,
    description: "Flat ₹500 off on orders ₹2,999+",
  },
  HERITAGE20: {
    code: "HERITAGE20",
    type: "percent",
    value: 20,
    maxDiscount: 3500,
    minSubtotal: 5999,
    description: "20% off (up to ₹3,500) on orders ₹5,999+",
  },
};

function validateAndComputeCoupon(rawCode, subtotalAmount) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) {
    return { valid: false, message: "Please enter a coupon code." };
  }

  const coupon = COUPONS[code];
  if (!coupon) {
    return { valid: false, message: `Coupon "${code}" is invalid or expired.` };
  }

  const subtotal = Math.max(0, Number(subtotalAmount || 0));
  if (subtotal < coupon.minSubtotal) {
    return {
      valid: false,
      message: `Minimum order of ₹${coupon.minSubtotal.toLocaleString("en-IN")} required for ${coupon.code}.`,
    };
  }

  let discount = 0;
  if (coupon.type === "percent") {
    discount = Math.round((subtotal * coupon.value) / 100);
    if (coupon.maxDiscount > 0) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else {
    discount = coupon.value;
  }

  discount = Math.min(subtotal, Math.max(0, Number(discount.toFixed(2))));

  return {
    valid: true,
    code: coupon.code,
    discountAmount: discount,
    description: coupon.description,
    message: `Coupon ${coupon.code} applied! You save ₹${discount.toLocaleString("en-IN")}.`,
  };
}

module.exports = {
  COUPONS,
  validateAndComputeCoupon,
};
