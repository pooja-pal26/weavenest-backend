const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const {
  sequelize,
  User,
  Address,
  Order,
  OrderItem,
  Product,
  ProductImage,
  Wishlist,
  SavedUpi,
  SavedCard,
} = require("../model");

function sanitizeUser(user) {
  const data = user?.toJSON ? user.toJSON() : { ...user };
  delete data.password_hash;
  delete data.email_verification_code;
  delete data.email_verification_expires;
  return data;
}

function detectUpiProvider(cleanUpi, explicitProvider) {
  if (explicitProvider && String(explicitProvider).trim()) {
    return String(explicitProvider).trim().slice(0, 60);
  }
  const handle = cleanUpi.split("@")[1] || "";
  if (handle.startsWith("ok")) return "Google Pay UPI";
  if (["ybl", "ibl", "axl"].includes(handle)) return "PhonePe UPI";
  if (handle.startsWith("pt") || handle === "paytm") return "Paytm UPI";
  return "BHIM / Bank UPI";
}

function detectCardNetwork(digits) {
  if (digits.startsWith("4")) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^(60|65|81|82|508)/.test(digits)) return "RuPay";
  return "Card";
}

function classifyOrderStatus(rawStatus) {
  const s = String(rawStatus || "").trim().toLowerCase();
  if (s.includes("deliver")) return "delivered";
  if (s.includes("cancel")) return "cancelled";
  if (s.includes("return") || s.includes("refund")) return "returned";
  return "on_the_way";
}

function formatSavedUpi(record) {
  const raw = record?.toJSON ? record.toJSON() : record;
  return {
    id: String(raw.upi_entry_id),
    upi_entry_id: raw.upi_entry_id,
    upiId: raw.upi_id,
    provider: raw.provider,
    isDefault: Boolean(raw.is_default),
    createdAt: raw.created_at,
  };
}

function formatSavedCard(record) {
  const raw = record?.toJSON ? record.toJSON() : record;
  return {
    id: String(raw.card_id),
    card_id: raw.card_id,
    last4: raw.last4,
    maskedNumber: raw.masked_number,
    network: raw.network,
    bankName: raw.bank_name,
    holderName: raw.holder_name,
    expiry: raw.expiry,
    isDefault: Boolean(raw.is_default),
    createdAt: raw.created_at,
  };
}

// GET /api/account/overview
const getAccountOverview = async (req, res) => {
  try {
    const userId = req.user.user_id;

    const [user, addresses, orders, wishlistCount, savedUpis, savedCards] = await Promise.all([
      User.findByPk(userId, {
        attributes: {
          exclude: ["password_hash", "email_verification_code", "email_verification_expires"],
        },
      }),
      Address.findAll({
        where: { user_id: userId },
        order: [
          ["is_default", "DESC"],
          ["address_id", "ASC"],
        ],
      }),
      Order.findAll({
        where: { user_id: userId },
        include: [
          {
            model: OrderItem,
            as: "items",
            include: [
              {
                model: Product,
                as: "product",
                attributes: ["product_id", "product_name", "sku", "color", "fabric"],
                include: [
                  {
                    model: ProductImage,
                    as: "images",
                    where: { is_primary: true },
                    required: false,
                    attributes: ["image_url"],
                  },
                ],
              },
            ],
          },
        ],
        order: [["created_at", "DESC"]],
      }),
      Wishlist.count({ where: { user_id: userId } }),
      SavedUpi.findAll({
        where: { user_id: userId },
        order: [
          ["is_default", "DESC"],
          ["created_at", "DESC"],
        ],
      }),
      SavedCard.findAll({
        where: { user_id: userId },
        order: [
          ["is_default", "DESC"],
          ["created_at", "DESC"],
        ],
      }),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.status(200).json({
      success: true,
      data: {
        user: sanitizeUser(user),
        addresses,
        orders,
        savedUpis: savedUpis.map(formatSavedUpi),
        savedCards: savedCards.map(formatSavedCard),
        summary: {
          ordersCount: orders.length,
          addressesCount: addresses.length,
          wishlistCount,
          savedUpisCount: savedUpis.length,
          savedCardsCount: savedCards.length,
        },
      },
    });
  } catch (error) {
    console.error("Account overview error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// PUT /api/account/profile
const updateAccountProfile = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.user_id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const { full_name, name, phone, password, confirm_password } = req.body;
    const updates = {};

    const resolvedName = full_name !== undefined ? full_name : name;
    if (resolvedName !== undefined) {
      const cleanName = String(resolvedName).trim();
      if (!cleanName) {
        return res.status(400).json({ success: false, message: "Full name cannot be empty" });
      }
      updates.full_name = cleanName;
    }

    if (phone !== undefined) {
      const cleanPhone = String(phone || "").trim();
      if (cleanPhone && cleanPhone.replace(/\D/g, "").length < 10) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid 10-digit mobile number",
        });
      }
      updates.phone = cleanPhone || null;
    }

    if (password !== undefined && String(password).length > 0) {
      if (String(password).length < 6) {
        return res.status(400).json({
          success: false,
          message: "Password must be at least 6 characters",
        });
      }
      if (confirm_password !== undefined && String(confirm_password) !== String(password)) {
        return res.status(400).json({ success: false, message: "Passwords do not match" });
      }
      updates.password_hash = await bcrypt.hash(String(password), 10);
    }

    if (Object.keys(updates).length > 0) {
      await user.update(updates);
    }

    return res.status(200).json({
      success: true,
      message: "Account profile updated successfully",
      data: sanitizeUser(user),
    });
  } catch (error) {
    console.error("Account profile update error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/account/orders?status=&time=&q=
const getAccountOrders = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { status, time, q } = req.query;

    const orders = await Order.findAll({
      where: { user_id: userId },
      include: [
        {
          model: OrderItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
              attributes: ["product_id", "product_name", "sku", "color", "fabric"],
              include: [
                {
                  model: ProductImage,
                  as: "images",
                  where: { is_primary: true },
                  required: false,
                  attributes: ["image_url"],
                },
              ],
            },
          ],
        },
      ],
      order: [["created_at", "DESC"]],
    });

    const statusFilters = status
      ? String(status)
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      : [];
    const timeFilters = time
      ? String(time)
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      : [];
    const searchQuery = String(q || "").trim().toLowerCase();
    const currentYear = new Date().getFullYear();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const nowMs = Date.now();

    const filtered = orders.filter((ord) => {
      if (statusFilters.length > 0) {
        const bucket = classifyOrderStatus(ord.order_status);
        if (!statusFilters.includes(bucket)) return false;
      }

      if (timeFilters.length > 0) {
        const dt = ord.created_at ? new Date(ord.created_at) : null;
        const validDt = dt && !Number.isNaN(dt.getTime());
        const matchesTime = timeFilters.some((tf) => {
          if (!validDt) return tf === "older";
          if (tf === "last_30_days") return nowMs - dt.getTime() <= thirtyDaysMs;
          if (tf === "older") return dt.getFullYear() < currentYear - 1;
          return String(dt.getFullYear()) === tf;
        });
        if (!matchesTime) return false;
      }

      if (searchQuery) {
        const itemText = (ord.items || [])
          .map((it) =>
            [
              it.product?.product_name,
              it.product?.sku,
              it.product?.color,
              it.product?.fabric,
            ]
              .filter(Boolean)
              .join(" ")
          )
          .join(" ");
        const haystack = [ord.order_number, ord.order_status, ord.payment_method, itemText]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(searchQuery)) return false;
      }

      return true;
    });

    return res.status(200).json({
      success: true,
      count: filtered.length,
      data: filtered,
    });
  } catch (error) {
    console.error("Account orders error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/account/upi
const getSavedUpis = async (req, res) => {
  try {
    const records = await SavedUpi.findAll({
      where: { user_id: req.user.user_id },
      order: [
        ["is_default", "DESC"],
        ["created_at", "DESC"],
      ],
    });
    return res.status(200).json({
      success: true,
      count: records.length,
      data: records.map(formatSavedUpi),
    });
  } catch (error) {
    console.error("Get saved UPIs error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// POST /api/account/upi
const createSavedUpi = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const rawUpi = req.body?.upi_id ?? req.body?.upiId;
    const cleanUpi = String(rawUpi || "").trim().toLowerCase();

    if (!/^[a-z0-9._-]{2,}@[a-z0-9]{2,}$/i.test(cleanUpi)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid UPI ID (for example, name@oksbi or 9876543210@ybl).",
      });
    }

    const existing = await SavedUpi.findOne({
      where: { user_id: userId, upi_id: cleanUpi },
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "This UPI ID is already saved.",
      });
    }

    const provider = detectUpiProvider(cleanUpi, req.body?.provider);
    const isDefault = Boolean(req.body?.is_default ?? req.body?.isDefault);

    if (isDefault) {
      await SavedUpi.update({ is_default: false }, { where: { user_id: userId } });
    }

    const created = await SavedUpi.create({
      user_id: userId,
      upi_id: cleanUpi,
      provider,
      is_default: isDefault,
    });

    return res.status(201).json({
      success: true,
      message: "UPI ID saved successfully",
      data: formatSavedUpi(created),
    });
  } catch (error) {
    console.error("Create saved UPI error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE /api/account/upi/:id
const deleteSavedUpi = async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^[1-9]\d*$/.test(String(id))) {
      return res.status(400).json({ success: false, message: "Invalid UPI ID" });
    }

    const deleted = await SavedUpi.destroy({
      where: { upi_entry_id: id, user_id: req.user.user_id },
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Saved UPI not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Saved UPI removed successfully",
      data: { id: String(id) },
    });
  } catch (error) {
    console.error("Delete saved UPI error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/account/cards
const getSavedCards = async (req, res) => {
  try {
    const records = await SavedCard.findAll({
      where: { user_id: req.user.user_id },
      order: [
        ["is_default", "DESC"],
        ["created_at", "DESC"],
      ],
    });
    return res.status(200).json({
      success: true,
      count: records.length,
      data: records.map(formatSavedCard),
    });
  } catch (error) {
    console.error("Get saved cards error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// POST /api/account/cards
const createSavedCard = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const rawNumber = req.body?.card_number ?? req.body?.cardNumber;
    const digits = String(rawNumber || "").replace(/\D/g, "");
    const rawLast4 = req.body?.last4 ? String(req.body.last4).replace(/\D/g, "") : "";
    const last4 = digits.length >= 12 && digits.length <= 19 ? digits.slice(-4) : rawLast4;

    if (!/^\d{4}$/.test(last4)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 12 to 19 digit card number.",
      });
    }

    const holderName = String(req.body?.holder_name ?? req.body?.holderName ?? "").trim();
    if (!holderName) {
      return res.status(400).json({
        success: false,
        message: "Cardholder name is required.",
      });
    }

    const expiry = String(req.body?.expiry || "").trim();
    if (!/^(0[1-9]|1[0-2])\/(\d{2})$/.test(expiry)) {
      return res.status(400).json({
        success: false,
        message: "Please enter expiry in MM/YY format.",
      });
    }

    const network = req.body?.network
      ? String(req.body.network).trim().slice(0, 30)
      : digits
      ? detectCardNetwork(digits)
      : "Card";
    const bankName =
      String(req.body?.bank_name ?? req.body?.bankName ?? "").trim().slice(0, 80) ||
      `${network} Card`;
    const isDefault = Boolean(req.body?.is_default ?? req.body?.isDefault);

    if (isDefault) {
      await SavedCard.update({ is_default: false }, { where: { user_id: userId } });
    }

    const created = await SavedCard.create({
      user_id: userId,
      last4,
      masked_number: `•••• •••• •••• ${last4}`,
      network,
      bank_name: bankName,
      holder_name: holderName.slice(0, 120),
      expiry,
      is_default: isDefault,
    });

    return res.status(201).json({
      success: true,
      message: "Card saved securely",
      data: formatSavedCard(created),
    });
  } catch (error) {
    console.error("Create saved card error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE /api/account/cards/:id
const deleteSavedCard = async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^[1-9]\d*$/.test(String(id))) {
      return res.status(400).json({ success: false, message: "Invalid card ID" });
    }

    const deleted = await SavedCard.destroy({
      where: { card_id: id, user_id: req.user.user_id },
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Saved card not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Saved card removed successfully",
      data: { id: String(id) },
    });
  } catch (error) {
    console.error("Delete saved card error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/account/orders/:orderNumber
const getAccountOrderByNumber = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const rawParam = String(req.params.orderNumber || "").trim();
    const whereClause = /^[1-9]\d*$/.test(rawParam)
      ? { user_id: userId, [Op.or]: [{ order_id: rawParam }, { order_number: rawParam }] }
      : { user_id: userId, order_number: rawParam };

    const order = await Order.findOne({
      where: whereClause,
      include: [
        {
          model: OrderItem,
          as: "items",
          include: [
            {
              model: Product,
              as: "product",
              attributes: ["product_id", "product_name", "sku", "color", "fabric"],
              include: [
                {
                  model: ProductImage,
                  as: "images",
                  where: { is_primary: true },
                  required: false,
                  attributes: ["image_url"],
                },
              ],
            },
          ],
        },
      ],
    });

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    return res.status(200).json({ success: true, data: order });
  } catch (error) {
    console.error("Get account order error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// PATCH /api/account/orders/:orderNumber/cancel
const cancelAccountOrder = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const userId = req.user.user_id;
    const rawParam = String(req.params.orderNumber || "").trim();
    const whereClause = /^[1-9]\d*$/.test(rawParam)
      ? { user_id: userId, [Op.or]: [{ order_id: rawParam }, { order_number: rawParam }] }
      : { user_id: userId, order_number: rawParam };

    const order = await Order.findOne({
      where: whereClause,
      include: [{ model: OrderItem, as: "items" }],
      transaction,
    });

    if (!order) {
      await transaction.rollback();
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const currentStatus = String(order.order_status || "").trim().toLowerCase();
    if (!["pending", "processing"].includes(currentStatus)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Order in '${order.order_status}' state cannot be cancelled.`,
      });
    }

    for (const item of order.items || []) {
      const product = await Product.findByPk(item.product_id, { transaction });
      if (product) {
        await product.update(
          { stock_quantity: Number(product.stock_quantity || 0) + Number(item.quantity || 1) },
          { transaction }
        );
      }
    }

    const existingHistory = Array.isArray(order.tracking_history) ? order.tracking_history : [];
    const cancelCheckpoint = {
      status: "cancelled",
      title: "Order Cancelled",
      location: "Cancelled by Customer",
      note: "Your order was cancelled as per your request.",
      timestamp: new Date().toISOString(),
    };

    await order.update(
      {
        order_status: "cancelled",
        current_location: "Cancelled by Customer",
        tracking_history: [...existingHistory, cancelCheckpoint],
      },
      { transaction }
    );
    await transaction.commit();

    const { sendOrderStatusUpdateEmail } = require("../services/emailService");
    User.findByPk(userId, { attributes: ["email", "full_name"] })
      .then((u) => {
        if (u?.email) {
          return sendOrderStatusUpdateEmail({
            to: u.email,
            name: u.full_name,
            orderNumber: order.order_number,
            status: "cancelled",
            location: "Cancelled by Customer",
            note: cancelCheckpoint.note,
          });
        }
        return null;
      })
      .catch(() => {});

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      data: order,
    });
  } catch (error) {
    await transaction.rollback();
    console.error("Cancel account order error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

module.exports = {
  getAccountOverview,
  updateAccountProfile,
  getAccountOrders,
  getAccountOrderByNumber,
  cancelAccountOrder,
  getSavedUpis,
  createSavedUpi,
  deleteSavedUpi,
  getSavedCards,
  createSavedCard,
  deleteSavedCard,
};
