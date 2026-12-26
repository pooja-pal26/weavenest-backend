const crypto = require("crypto");
const Razorpay = require("razorpay");
const {
  CheckoutConfig,
  Country,
  Address,
  State,
  City,
  User,
  Product,
  Payment,
  Order,
} = require("../model");
const { buildCartSnapshot, resolveCartOwner } = require("./cartController");
const { placeOrderRecord } = require("./orderController");
const { validateAndComputeCoupon } = require("../utils/couponHelper");
const { getRazorpayCredentials } = require("../config/env");
const {
  sendPaymentSuccessEmail,
  sendPaymentFailureEmail,
  sendAdminOrderPaymentEmail,
} = require("../services/emailService");

function sanitizeCheckoutConfig(configRecord) {
  if (!configRecord) return null;
  const raw = configRecord.toJSON ? configRecord.toJSON() : configRecord;
  return {
    config_id: raw.config_id,
    checkout_title: raw.checkout_title,
    currency_code: raw.currency_code,
    currency_symbol: raw.currency_symbol,
    free_shipping_threshold: 0,
    standard_shipping_fee: 0,
    payment_methods: Array.isArray(raw.payment_methods)
      ? raw.payment_methods.filter(
          (m) =>
            m &&
            m.is_active !== false &&
            !/^cod$|cash\s*on\s*delivery/i.test(
              `${m.id || ""} ${m.code || ""} ${m.label || ""}`.trim()
            )
        )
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
      payload.payment_methods = payment_methods.filter(
        (m) =>
          m &&
          !/^cod$|cash\s*on\s*delivery/i.test(
            `${m.id || ""} ${m.code || ""} ${m.label || ""}`.trim()
          )
      );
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
  const reqId = `rzp_create_${Date.now()}`;
  try {
    const { keyId: razorKey, keySecret: razorSecret, mode: rzpMode } = getRazorpayCredentials();
    console.log(`[Checkout Debug][${reqId}] Step 1: Env & Credentials`, {
      nodeEnv: process.env.NODE_ENV || "development",
      mode: rzpMode,
      keyId: razorKey || "(missing)",
      hasSecret: Boolean(razorSecret),
      userId: req.user?.user_id || null,
    });
    if (!razorKey || !razorSecret) {
      console.warn(`[Checkout Debug][${reqId}] Aborted: Missing Razorpay credentials`);
      return res.status(500).json({
        success: false,
        message: "Razorpay credentials are not configured on the server.",
      });
    }

    const { items = [], payment_method = "Razorpay", discount_amount = 0, coupon_code = "" } = req.body || {};
    console.log(`[Checkout Debug][${reqId}] Step 2: Request Payload`, {
      itemCount: Array.isArray(items) ? items.length : 0,
      payment_method,
      coupon_code: coupon_code || null,
      discount_amount,
    });
    if (!Array.isArray(items) || items.length === 0) {
      console.warn(`[Checkout Debug][${reqId}] Aborted: Empty cart items`);
      return res.status(400).json({
        success: false,
        message: "Cart items are required to initiate payment.",
      });
    }

    let subtotal = 0;
    for (const item of items) {
      const product = await Product.findByPk(item.product_id);
      if (!product || !product.is_active) {
        console.warn(`[Checkout Debug][${reqId}] Aborted: Unavailable product`, { product_id: item.product_id });
        return res.status(400).json({
          success: false,
          message: `Product with ID ${item.product_id} is not available.`,
        });
      }
      if (product.stock_quantity < 1) {
        console.warn(`[Checkout Debug][${reqId}] Aborted: Out of stock`, { product_id: item.product_id });
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for '${product.product_name}'.`,
        });
      }
      subtotal += Number(product.discount_price ?? product.price);
    }
    console.log(`[Checkout Debug][${reqId}] Step 3: DB Product Subtotal`, { subtotal });

    let resolvedDiscount = Number(discount_amount || 0);
    if (coupon_code) {
      const couponCheck = validateAndComputeCoupon(coupon_code, subtotal);
      if (!couponCheck.valid) {
        console.warn(`[Checkout Debug][${reqId}] Aborted: Invalid coupon`, { coupon_code, reason: couponCheck.message });
        return res.status(400).json({
          success: false,
          message: couponCheck.message,
        });
      }
      resolvedDiscount = couponCheck.discountAmount;
      console.log(`[Checkout Debug][${reqId}] Step 4: Coupon Applied`, { coupon_code, resolvedDiscount });
    }

    const checkoutCfg = await CheckoutConfig.findOne({
      where: { is_active: true },
      order: [
        ["updated_at", "DESC"],
        ["config_id", "ASC"],
      ],
    });
    const shippingCharge = 0;
    const totalAmount = Math.max(0, subtotal - resolvedDiscount);
    const amountPaise = Math.round(totalAmount * 100);
    console.log(`[Checkout Debug][${reqId}] Step 5: Calculated Totals`, {
      subtotal,
      shippingCharge,
      resolvedDiscount,
      totalAmount,
      amountPaise,
    });

    if (amountPaise < 100) {
      console.warn(`[Checkout Debug][${reqId}] Aborted: Amount below 100 paise`, { amountPaise });
      return res.status(400).json({
        success: false,
        message: "Order total must be at least ₹1 for online payment.",
      });
    }

    const rzpClient = new Razorpay({
      key_id: razorKey,
      key_secret: razorSecret,
    });

    let rzpOrder;
    try {
      console.log(`[Checkout Debug][${reqId}] Step 6: Calling Razorpay orders.create`, {
        amountPaise,
        currency: checkoutCfg?.currency_code || "INR",
        keyId: razorKey,
      });
      rzpOrder = await rzpClient.orders.create({
        amount: amountPaise,
        currency: checkoutCfg?.currency_code || "INR",
        receipt: `wn_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
        payment_capture: 1,
        notes: {
          payment_method: String(payment_method || "Razorpay").slice(0, 64),
          user_id: req.user?.user_id ? String(req.user.user_id) : "",
        },
      });
      console.log(`[Checkout Debug][${reqId}] Step 7: Razorpay Order Created`, {
        razorpay_order_id: rzpOrder?.id,
        amount: rzpOrder?.amount,
        currency: rzpOrder?.currency,
      });
    } catch (rzpErr) {
      const statusCode = Number(rzpErr?.statusCode || rzpErr?.status || 500);
      const mappedStatus = statusCode === 401 ? 401 : statusCode === 400 ? 400 : 500;
      console.error(`[Checkout Debug][${reqId}] Step 6 FAILED: Razorpay API Error`, {
        statusCode,
        mappedStatus,
        code: rzpErr?.error?.code,
        description: rzpErr?.error?.description,
        reason: rzpErr?.error?.reason,
        message: rzpErr?.message,
      });
      return res.status(mappedStatus).json({
        success: false,
        message:
          rzpErr?.error?.description ||
          rzpErr?.error?.reason ||
          rzpErr?.message ||
          "Could not create Razorpay payment order.",
      });
    }

    if (!rzpOrder || !rzpOrder.id) {
      return res.status(500).json({
        success: false,
        message: "Could not create Razorpay payment order.",
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        key_id: razorKey,
        razorpay_order_id: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency || "INR",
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

async function fetchAndEnsureCapturedRazorpayPayment({
  razorKey,
  razorSecret,
  paymentId,
  expectedOrderId,
}) {
  const fallback = {
    gateway: "razorpay",
    razorpay_order_id: expectedOrderId,
    razorpay_payment_id: paymentId,
    status: "verified_signature",
    paid_at: new Date(),
  };

  if (!razorKey || !razorSecret) return fallback;

  const authHeader = Buffer.from(`${razorKey}:${razorSecret}`).toString("base64");
  const getRes = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      method: "GET",
      headers: { Authorization: `Basic ${authHeader}` },
    }
  ).catch((err) => {
    console.warn("Razorpay payment fetch warning:", err?.message || err);
    return null;
  });

  if (!getRes || !getRes.ok) {
    if (getRes) {
      console.warn("Razorpay payment fetch non-OK status:", getRes.status);
    }
    return fallback;
  }

  let rzpPayment = await getRes.json().catch(() => null);
  if (!rzpPayment || !rzpPayment.id) {
    return fallback;
  }

  if (rzpPayment.order_id && String(rzpPayment.order_id) !== String(expectedOrderId)) {
    const err = new Error("Razorpay payment order ID mismatch.");
    err.status = 400;
    throw err;
  }

  if (String(rzpPayment.status || "").toLowerCase() === "failed") {
    const err = new Error(rzpPayment.error_description || "Razorpay reports this payment as failed.");
    err.status = 400;
    throw err;
  }

  // Ensure authorized payments are captured server-side
  if (String(rzpPayment.status || "").toLowerCase() === "authorized" && rzpPayment.amount) {
    const capRes = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: rzpPayment.amount,
          currency: rzpPayment.currency || "INR",
        }),
      }
    ).catch(() => null);
    if (capRes && capRes.ok) {
      const capturedJson = await capRes.json().catch(() => null);
      if (capturedJson && capturedJson.id) {
        rzpPayment = capturedJson;
      }
    } else if (capRes) {
      console.warn("Razorpay payment capture non-OK status:", capRes.status);
    }
  }

  const acquirer = rzpPayment.acquirer_data || {};
  const acquirerRrn =
    acquirer.rrn ||
    acquirer.upi_transaction_id ||
    acquirer.bank_transaction_id ||
    acquirer.auth_code ||
    null;

  return {
    gateway: "razorpay",
    razorpay_order_id: rzpPayment.order_id || expectedOrderId,
    razorpay_payment_id: rzpPayment.id || paymentId,
    gateway_method: rzpPayment.method || null,
    amount:
      rzpPayment.amount != null ? Number((Number(rzpPayment.amount) / 100).toFixed(2)) : undefined,
    amount_paise: rzpPayment.amount != null ? Number(rzpPayment.amount) : undefined,
    currency: rzpPayment.currency || "INR",
    status: rzpPayment.status || "captured",
    vpa: rzpPayment.vpa || null,
    bank: rzpPayment.bank || null,
    wallet: rzpPayment.wallet || null,
    card_network: rzpPayment.card?.network || null,
    card_last4: rzpPayment.card?.last4 || null,
    acquirer_rrn: acquirerRrn ? String(acquirerRrn) : null,
    payer_email: rzpPayment.email || null,
    payer_contact: rzpPayment.contact || null,
    gateway_fee:
      rzpPayment.fee != null ? Number((Number(rzpPayment.fee) / 100).toFixed(2)) : null,
    gateway_tax:
      rzpPayment.tax != null ? Number((Number(rzpPayment.tax) / 100).toFixed(2)) : null,
    paid_at: rzpPayment.created_at ? new Date(Number(rzpPayment.created_at) * 1000) : new Date(),
    gateway_response: rzpPayment,
  };
}

// POST /api/checkout/razorpay/verify-and-place-order
const verifyRazorpayPaymentAndPlaceOrder = async (req, res) => {
  const verifyId = `rzp_verify_${Date.now()}`;
  try {
    const { keyId: razorKey, keySecret: razorSecret, mode: rzpMode } = getRazorpayCredentials();
    console.log(`[Checkout Debug][${verifyId}] Step 1: Verify Init`, {
      nodeEnv: process.env.NODE_ENV || "development",
      mode: rzpMode,
      keyId: razorKey || "(missing)",
      hasSecret: Boolean(razorSecret),
    });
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
    console.log(`[Checkout Debug][${verifyId}] Step 2: Verify Payload`, {
      razorpay_order_id: razorpay_order_id || null,
      razorpay_payment_id: razorpay_payment_id || null,
      hasSignature: Boolean(razorpay_signature),
      userId: orderPayload?.user_id || req.user?.user_id || null,
    });

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      console.warn(`[Checkout Debug][${verifyId}] Aborted: Missing verification details`);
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
    console.log(`[Checkout Debug][${verifyId}] Step 3: HMAC Signature Check`, { isValidSig });

    if (!isValidSig) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed. Invalid Razorpay signature.",
      });
    }

    const paymentMeta = await fetchAndEnsureCapturedRazorpayPayment({
      razorKey,
      razorSecret,
      paymentId: String(razorpay_payment_id),
      expectedOrderId: String(razorpay_order_id),
    });
    console.log(`[Checkout Debug][${verifyId}] Step 4: Razorpay Payment Fetched/Captured`, {
      status: paymentMeta?.status,
      gateway_method: paymentMeta?.gateway_method,
      amount: paymentMeta?.amount,
    });

    const summaryDetails = {
      gateway: paymentMeta.gateway,
      razorpay_order_id: String(razorpay_order_id),
      razorpay_payment_id: String(razorpay_payment_id),
      gateway_method: paymentMeta.gateway_method || null,
      status: paymentMeta.status || "captured",
      amount: paymentMeta.amount ?? null,
      currency: paymentMeta.currency || "INR",
      vpa: paymentMeta.vpa || null,
      bank: paymentMeta.bank || null,
      wallet: paymentMeta.wallet || null,
      card_network: paymentMeta.card_network || null,
      card_last4: paymentMeta.card_last4 || null,
      acquirer_rrn: paymentMeta.acquirer_rrn || null,
      payer_email: paymentMeta.payer_email || null,
      payer_contact: paymentMeta.payer_contact || null,
      gateway_fee: paymentMeta.gateway_fee ?? null,
      gateway_tax: paymentMeta.gateway_tax ?? null,
      paid_at: paymentMeta.paid_at ? new Date(paymentMeta.paid_at).toISOString() : new Date().toISOString(),
    };

    const rrnText = paymentMeta.acquirer_rrn ? `, Ref: ${paymentMeta.acquirer_rrn}` : "";
    const methodText = paymentMeta.gateway_method ? ` via ${String(paymentMeta.gateway_method).toUpperCase()}` : "";

    const completedOrder = await placeOrderRecord({
      ...orderPayload,
      payment_status: "paid",
      razorpay_order_id: String(razorpay_order_id),
      razorpay_payment_id: String(razorpay_payment_id),
      razorpay_signature: String(razorpay_signature),
      paid_at: paymentMeta.paid_at || new Date(),
      payment_details: summaryDetails,
      payment_record: {
        ...paymentMeta,
        razorpay_signature: String(razorpay_signature),
      },
      tracking_note: `Payment verified via Razorpay${methodText} (ID: ${razorpay_payment_id}${rrnText}).`,
    });

    User.findByPk(completedOrder?.user_id, { attributes: ["email", "full_name"] })
      .then((u) => {
        const toEmail = u?.email || paymentMeta?.payer_email || null;
        if (toEmail) {
          sendPaymentSuccessEmail({
            to: toEmail,
            name: u?.full_name || "Customer",
            orderNumber: completedOrder?.order_number,
            amount: completedOrder?.total_amount,
            paymentId: razorpay_payment_id,
            method: paymentMeta?.gateway_method || "Razorpay",
          }).catch(() => {});
        }
        sendAdminOrderPaymentEmail({
          eventType: "payment_success",
          order: completedOrder,
          user: u || { email: paymentMeta?.payer_email || "" },
          payment: {
            amount: completedOrder?.total_amount,
            razorpay_payment_id,
            razorpay_order_id,
          },
        }).catch(() => {});
      })
      .catch(() => {});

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

// POST /api/checkout/razorpay/record-failure
const recordRazorpayPaymentFailure = async (req, res) => {
  try {
    const {
      razorpay_order_id = null,
      razorpay_payment_id = null,
      user_id = null,
      payment_method = null,
      amount = 0,
      currency = "INR",
      error_code = null,
      error_description = null,
      gateway_response = null,
    } = req.body || {};

    const resolvedUserId = user_id || req.user?.user_id || null;
    const saved = await Payment.create({
      order_id: null,
      user_id: resolvedUserId,
      gateway: "razorpay",
      razorpay_order_id: razorpay_order_id ? String(razorpay_order_id) : null,
      razorpay_payment_id: razorpay_payment_id ? String(razorpay_payment_id) : null,
      payment_method: payment_method ? String(payment_method) : null,
      amount: Number(amount || 0),
      amount_paise: Math.round(Number(amount || 0) * 100),
      currency: String(currency || "INR"),
      status: "failed",
      error_code: error_code ? String(error_code).slice(0, 100) : null,
      error_description: error_description ? String(error_description) : null,
      gateway_response: gateway_response || null,
    });

    console.log("[Checkout Debug] Failed payment recorded", {
      payment_id: saved.payment_id,
      razorpay_order_id: saved.razorpay_order_id,
      status: saved.status,
    });

    (resolvedUserId
      ? User.findByPk(resolvedUserId, { attributes: ["email", "full_name"] })
      : Promise.resolve(null)
    )
      .then((u) => {
        if (u?.email) {
          sendPaymentFailureEmail({
            to: u.email,
            name: u.full_name,
            razorpayOrderId: razorpay_order_id,
            amount,
            reason: error_description,
          }).catch(() => {});
        }
        sendAdminOrderPaymentEmail({
          eventType: "payment_failed",
          user: u,
          payment: {
            amount,
            razorpay_order_id,
            razorpay_payment_id,
            error_description,
          },
        }).catch(() => {});
      })
      .catch(() => {});

    return res.status(201).json({
      success: true,
      data: { payment_id: saved.payment_id, status: saved.status },
    });
  } catch (error) {
    console.error("Error recording failed payment:", error);
    return res.status(500).json({
      success: false,
      message: "Could not log failed payment.",
    });
  }
};

// GET /api/checkout/payments (Admin)
const getAdminPaymentHistory = async (req, res) => {
  try {
    const { status, order_id, page = 1, limit = 100 } = req.query || {};
    const whereClause = {};
    if (status) whereClause.status = String(status).trim();
    if (order_id) whereClause.order_id = order_id;

    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.max(1, Math.min(200, parseInt(limit, 10) || 100));
    const offset = (parsedPage - 1) * parsedLimit;

    const { count, rows } = await Payment.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: Order,
          as: "order",
          required: false,
          attributes: ["order_id", "order_number", "order_status", "payment_status", "total_amount"],
        },
        {
          model: User,
          as: "user",
          required: false,
          attributes: ["user_id", "full_name", "email", "phone"],
        },
      ],
      order: [["created_at", "DESC"]],
      limit: parsedLimit,
      offset,
      distinct: true,
    });

    return res.status(200).json({
      success: true,
      pagination: {
        total_payments: count,
        total_pages: Math.ceil(count / parsedLimit),
        current_page: parsedPage,
      },
      data: rows,
    });
  } catch (error) {
    console.error("Error fetching admin payment history:", error);
    return res.status(500).json({
      success: false,
      message: "Could not load payment history.",
      error: error.message,
    });
  }
};

// POST /api/checkout/validate-coupon
const validateCoupon = async (req, res) => {
  try {
    const { code = "", items = [], subtotal: clientSubtotal = 0 } = req.body || {};
    let subtotal = Number(clientSubtotal || 0);

    if (Array.isArray(items) && items.length > 0) {
      let computed = 0;
      for (const item of items) {
        const pid = Number(item?.product_id ?? item?.id);
        if (Number.isFinite(pid) && pid > 0) {
          const product = await Product.findByPk(pid);
          if (product && product.is_active) {
            const qty = Math.max(1, Number(item?.quantity ?? item?.qty ?? 1));
            computed += Number(product.discount_price ?? product.price) * qty;
          }
        }
      }
      if (computed > 0) subtotal = computed;
    }

    const result = validateAndComputeCoupon(code, subtotal);
    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.message,
        data: result,
      });
    }

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    console.error("Error validating coupon:", error);
    return res.status(500).json({
      success: false,
      message: "Could not validate coupon right now.",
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
  validateCoupon,
  createRazorpayOrder,
  verifyRazorpayPaymentAndPlaceOrder,
  recordRazorpayPaymentFailure,
  getAdminPaymentHistory,
};
