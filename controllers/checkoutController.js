const crypto = require("crypto");
const {
  CheckoutConfig,
  Country,
  Address,
  State,
  City,
  User,
  Product,
} = require("../model");
const { buildCartSnapshot, resolveCartOwner } = require("./cartController");
const { placeOrderRecord } = require("./orderController");

function sanitizeCheckoutConfig(configRecord) {
  if (!configRecord) return null;
  const raw = configRecord.toJSON ? configRecord.toJSON() : configRecord;
  return {
    config_id: raw.config_id,
    checkout_title: raw.checkout_title,
    currency_code: raw.currency_code,
    currency_symbol: raw.currency_symbol,
    free_shipping_threshold: Number(raw.free_shipping_threshold || 0),
    standard_shipping_fee: Number(raw.standard_shipping_fee || 0),
    payment_methods: Array.isArray(raw.payment_methods)
      ? raw.payment_methods.filter((m) => m && m.is_active !== false)
      : [],
    address_types: Array.isArray(raw.address_types)
      ? raw.address_types.filter((t) => t && t.is_active !== false)
      : [],
    secure_payment_note: raw.secure_payment_note,
    is_active: Boolean(raw.is_active),
    updated_at: raw.updated_at,
  };
}

// GET /api/checkout/config
const getCheckoutConfig = async (req, res) => {
  try {
    const config = await CheckoutConfig.findOne({
      where: { is_active: true },
      order: [
        ["updated_at", "DESC"],
        ["config_id", "ASC"],
      ],
    });

    if (!config) {
      return res.status(404).json({
        success: false,
        message: "Active checkout configuration not found in database",
      });
    }

    return res.status(200).json({
      success: true,
      data: sanitizeCheckoutConfig(config),
    });
  } catch (error) {
    console.error("Error fetching checkout config:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// PUT /api/checkout/config
const updateCheckoutConfig = async (req, res) => {
  try {
    const {
      checkout_title,
      currency_code,
      currency_symbol,
      free_shipping_threshold,
      standard_shipping_fee,
      payment_methods,
      address_types,
      secure_payment_note,
      is_active,
    } = req.body;

    let config = await CheckoutConfig.findOne({
      where: { is_active: true },
      order: [
        ["updated_at", "DESC"],
        ["config_id", "ASC"],
      ],
    });

    const payload = {};
    if (checkout_title !== undefined) payload.checkout_title = String(checkout_title).trim();
    if (currency_code !== undefined) payload.currency_code = String(currency_code).trim().toUpperCase();
    if (currency_symbol !== undefined) payload.currency_symbol = String(currency_symbol).trim();
    if (free_shipping_threshold !== undefined) {
      const n = Number(free_shipping_threshold);
      if (!Number.isFinite(n) || n < 0) {
        return res.status(400).json({ success: false, message: "Invalid free_shipping_threshold" });
      }
      payload.free_shipping_threshold = n;
    }
    if (standard_shipping_fee !== undefined) {
      const n = Number(standard_shipping_fee);
      if (!Number.isFinite(n) || n < 0) {
        return res.status(400).json({ success: false, message: "Invalid standard_shipping_fee" });
      }
      payload.standard_shipping_fee = n;
    }
    if (payment_methods !== undefined) {
      if (!Array.isArray(payment_methods)) {
        return res.status(400).json({ success: false, message: "payment_methods must be an array" });
      }
      payload.payment_methods = payment_methods;
    }
    if (address_types !== undefined) {
      if (!Array.isArray(address_types)) {
        return res.status(400).json({ success: false, message: "address_types must be an array" });
      }
      payload.address_types = address_types;
    }
    if (secure_payment_note !== undefined) {
      payload.secure_payment_note = String(secure_payment_note).trim();
    }
    if (is_active !== undefined) payload.is_active = Boolean(is_active);

    if (!config) {
      config = await CheckoutConfig.create(payload);
    } else {
      await config.update(payload);
    }

    return res.status(200).json({
      success: true,
      message: "Checkout configuration saved successfully",
      data: sanitizeCheckoutConfig(config),
    });
  } catch (error) {
    console.error("Error updating checkout config:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/checkout/bootstrap
const getCheckoutBootstrap = async (req, res) => {
  try {
    const owner = resolveCartOwner(req);
    const resolvedUserId = req.user?.user_id || req.query?.user_id || null;

    const [configRecord, countries, cartSnapshot, userRecord, userAddresses] = await Promise.all([
      CheckoutConfig.findOne({
        where: { is_active: true },
        order: [
          ["updated_at", "DESC"],
          ["config_id", "ASC"],
        ],
      }),
      Country.findAll({
        where: { is_active: true },
        attributes: ["country_id", "country_name", "country_code", "phone_code"],
        order: [["country_name", "ASC"]],
      }),
      buildCartSnapshot(owner),
      resolvedUserId
        ? User.findByPk(resolvedUserId, {
            attributes: [
              "user_id",
              "full_name",
              "email",
              "phone",
              "role",
              "is_email_verified",
            ],
          })
        : Promise.resolve(null),
      resolvedUserId
        ? Address.findAll({
            where: { user_id: resolvedUserId },
            include: [
              { model: Country, as: "country", attributes: ["country_id", "country_name"] },
              { model: State, as: "state", attributes: ["state_id", "state_name"] },
              { model: City, as: "city", attributes: ["city_id", "city_name"] },
            ],
            order: [
              ["is_default", "DESC"],
              ["created_at", "DESC"],
            ],
          })
        : Promise.resolve([]),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        config: sanitizeCheckoutConfig(configRecord),
        countries,
        cart: {
          cart_id: cartSnapshot.cart_id,
          summary: cartSnapshot.summary,
          items: cartSnapshot.data,
        },
        addresses: userAddresses,
        user: userRecord,
      },
    });
  } catch (error) {
    console.error("Error fetching checkout bootstrap:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

function parseNominatimPlace(place, fallbackLat, fallbackLng) {
  const addr = place?.address || {};
  const city =
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.state_district ||
    addr.county ||
    "";
  const locality =
    addr.suburb ||
    addr.neighbourhood ||
    addr.quarter ||
    addr.residential ||
    addr.hamlet ||
    "";
  const street = [
    addr.house_number,
    addr.building,
    addr.road || addr.pedestrian || addr.street,
    locality,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    latitude: Number(place?.lat ?? fallbackLat),
    longitude: Number(place?.lon ?? fallbackLng),
    formattedLocation: place?.display_name || "",
    street: street || locality || addr.city_block || "",
    locality,
    city,
    state: addr.state || addr.region || "",
    country: addr.country || "",
    pincode: String(addr.postcode || "").replace(/\D/g, "").slice(0, 6),
  };
}

// GET /api/checkout/reverse-geocode?lat=...&lng=...
const reverseGeocode = async (req, res) => {
  const lat = Number(req.query?.lat);
  const lng = Number(req.query?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({
      success: false,
      message: "Valid numeric lat and lng query parameters are required",
    });
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&addressdetails=1&zoom=18`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "TheWeavenest/1.0 (https://theweavenest.in)",
        Accept: "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`Geocoder responded with ${response.status}`);
    }
    const payload = await response.json();
    return res.status(200).json({
      success: true,
      data: parseNominatimPlace(payload, lat, lng),
    });
  } catch (error) {
    console.warn("Reverse geocode fallback:", error.message);
    return res.status(200).json({
      success: true,
      data: {
        latitude: lat,
        longitude: lng,
        formattedLocation: `GPS Pin (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        street: "",
        locality: "",
        city: "",
        state: "",
        country: "",
        pincode: "",
        geocoderOffline: true,
      },
    });
  }
};

// GET /api/checkout/search-location?q=...
const searchLocation = async (req, res) => {
  const q = String(req.query?.q || "").trim();
  if (q.length < 2) {
    return res.status(200).json({ success: true, data: [] });
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
      q
    )}&addressdetails=1&limit=6`;
    const response = await fetch(url, {
      headers: {
        "User-Agent": "TheWeavenest/1.0 (https://theweavenest.in)",
        Accept: "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(`Search geocoder responded with ${response.status}`);
    }
    const rows = await response.json();
    const mapped = Array.isArray(rows)
      ? rows.map((row) => parseNominatimPlace(row, row.lat, row.lon))
      : [];
    return res.status(200).json({ success: true, data: mapped });
  } catch (error) {
    console.warn("Location search fallback:", error.message);
    return res.status(200).json({ success: true, data: [] });
  }
};

// POST /api/checkout/razorpay/create-order
const createRazorpayOrder = async (req, res) => {
  try {
    const razorKey = process.env.RAZOR_KEY || process.env.RAZORPAY_KEY_ID;
    const razorSecret = process.env.RAZOR_SECRET || process.env.RAZORPAY_KEY_SECRET;
    if (!razorKey || !razorSecret) {
      return res.status(500).json({
        success: false,
        message: "Razorpay credentials are not configured on the server.",
      });
    }

    const { items = [], payment_method = "Razorpay", discount_amount = 0 } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Cart items are required to initiate payment.",
      });
    }

    let subtotal = 0;
    for (const item of items) {
      const product = await Product.findByPk(item.product_id);
      if (!product || !product.is_active) {
        return res.status(400).json({
          success: false,
          message: `Product with ID ${item.product_id} is not available.`,
        });
      }
      if (product.stock_quantity < 1) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for '${product.product_name}'.`,
        });
      }
      subtotal += Number(product.discount_price ?? product.price);
    }

    const checkoutCfg = await CheckoutConfig.findOne({
      where: { is_active: true },
      order: [
        ["updated_at", "DESC"],
        ["config_id", "ASC"],
      ],
    });
    const freeThreshold = checkoutCfg ? Number(checkoutCfg.free_shipping_threshold || 0) : 0;
    const standardFee = checkoutCfg ? Number(checkoutCfg.standard_shipping_fee || 0) : 0;
    const shippingCharge = checkoutCfg ? (subtotal >= freeThreshold ? 0 : standardFee) : 0;
    const totalAmount = Math.max(0, subtotal + shippingCharge - Number(discount_amount || 0));
    const amountPaise = Math.round(totalAmount * 100);

    if (amountPaise < 100) {
      return res.status(400).json({
        success: false,
        message: "Order total must be at least ₹1 for online payment.",
      });
    }

    const authHeader = Buffer.from(`${razorKey}:${razorSecret}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: checkoutCfg?.currency_code || "INR",
        receipt: `wn_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
        notes: {
          payment_method: String(payment_method || "Razorpay").slice(0, 64),
        },
      }),
    });

    const rzpJson = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok || !rzpJson.id) {
      return res.status(502).json({
        success: false,
        message:
          rzpJson?.error?.description ||
          rzpJson?.error?.reason ||
          "Could not create Razorpay payment order.",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        key_id: razorKey,
        razorpay_order_id: rzpJson.id,
        amount: rzpJson.amount,
        currency: rzpJson.currency || "INR",
        subtotal: Number(subtotal.toFixed(2)),
        shipping_charge: Number(shippingCharge.toFixed(2)),
        total_amount: Number(totalAmount.toFixed(2)),
      },
    });
  } catch (error) {
    console.error("Razorpay order creation error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not initialize payment gateway.",
      error: error.message,
    });
  }
};

// POST /api/checkout/razorpay/verify-and-place-order
const verifyRazorpayPaymentAndPlaceOrder = async (req, res) => {
  try {
    const razorSecret = process.env.RAZOR_SECRET || process.env.RAZORPAY_KEY_SECRET;
    if (!razorSecret) {
      return res.status(500).json({
        success: false,
        message: "Razorpay secret key is not configured on the server.",
      });
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      ...orderPayload
    } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Missing Razorpay payment verification details.",
      });
    }

    const expectedSig = crypto
      .createHmac("sha256", razorSecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const expectedBuf = Buffer.from(expectedSig, "utf8");
    const actualBuf = Buffer.from(String(razorpay_signature), "utf8");
    const isValidSig =
      expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!isValidSig) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed. Invalid Razorpay signature.",
      });
    }

    const completedOrder = await placeOrderRecord({
      ...orderPayload,
      payment_status: "paid",
      razorpay_order_id: String(razorpay_order_id),
      razorpay_payment_id: String(razorpay_payment_id),
      razorpay_signature: String(razorpay_signature),
      tracking_note: `Payment verified via Razorpay (ID: ${razorpay_payment_id}).`,
    });

    return res.status(201).json({
      success: true,
      message: "Payment verified and order placed successfully",
      data: completedOrder,
    });
  } catch (error) {
    console.error("Razorpay payment verification error:", error);
    const status = error.status || 500;
    return res.status(status).json({
      success: false,
      message: status === 400 ? error.message : "Could not verify payment and place order.",
      error: error.message,
    });
  }
};

module.exports = {
  getCheckoutConfig,
  updateCheckoutConfig,
  getCheckoutBootstrap,
  reverseGeocode,
  searchLocation,
  createRazorpayOrder,
  verifyRazorpayPaymentAndPlaceOrder,
};
