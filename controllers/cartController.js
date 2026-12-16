const crypto = require("crypto");
const { Op } = require("sequelize");
const {
  CartItem,
  Product,
  ProductImage,
  User,
  CheckoutConfig,
} = require("../model");

async function getLiveShippingRules(transaction) {
  const cfg = await CheckoutConfig.findOne({
    where: { is_active: true },
    order: [
      ["updated_at", "DESC"],
      ["config_id", "ASC"],
    ],
    transaction,
  });
  return {
    freeShippingThreshold: cfg ? Number(cfg.free_shipping_threshold || 0) : 0,
    standardShippingFee: cfg ? Number(cfg.standard_shipping_fee || 0) : 0,
  };
}

const productInclude = {
  model: Product,
  as: "product",
  attributes: [
    "product_id",
    "product_name",
    "subtitle",
    "price",
    "discount_price",
    "color",
    "stock_quantity",
    "is_active",
  ],
  include: [
    {
      model: ProductImage,
      as: "images",
      required: false,
      attributes: ["image_url", "is_primary", "display_order"],
    },
  ],
};

function parseCookieValue(cookieHeader, key) {
  if (!cookieHeader) return null;
  const parts = String(cookieHeader).split(";");
  for (const part of parts) {
    const [k, ...rest] = part.trim().split("=");
    if (k === key) {
      return decodeURIComponent(rest.join("=") || "").trim() || null;
    }
  }
  return null;
}

function resolveSessionId(req) {
  const raw =
    req.headers["x-cart-session"] ||
    req.query?.session_id ||
    req.body?.session_id ||
    parseCookieValue(req.headers.cookie, "weavenest_cart_session") ||
    "";
  const cleaned = String(raw).trim();
  return cleaned ? cleaned.slice(0, 120) : null;
}

async function emptySummary(transaction) {
  const { freeShippingThreshold } = await getLiveShippingRules(transaction);
  return {
    total_quantity: 0,
    total_mrp: 0,
    total_discount: 0,
    subtotal: 0,
    shipping: 0,
    total: 0,
    free_shipping_remaining: freeShippingThreshold,
    free_shipping_threshold: freeShippingThreshold,
  };
}

/**
 * Formats a minimal e-commerce cart item with live Product pricing & stock.
 */
function formatCartItemRow(item) {
  const raw = item.toJSON ? item.toJSON() : item;
  const product = raw.product || null;

  const mrp = product ? Number(product.price || 0) : 0;
  const unitPrice = product
    ? Number(product.discount_price ?? product.price ?? 0)
    : 0;
  const discountPercent =
    mrp > unitPrice && mrp > 0 ? Math.round(((mrp - unitPrice) / mrp) * 100) : 0;

  const quantity = 1;
  const itemTotal = Number(unitPrice.toFixed(2));
  const itemMrpTotal = Number(mrp.toFixed(2));

  const images = Array.isArray(product?.images) ? [...product.images] : [];
  images.sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
  const primaryImg = images.find((img) => img.is_primary) || images[0];

  const stockQuantity = Number(product?.stock_quantity ?? 0);

  return {
    cart_item_id: raw.cart_item_id,
    product_id: raw.product_id,
    product_name: product?.product_name || "Handcrafted Weave",
    subtitle: product?.subtitle || product?.color || null,
    image_url: primaryImg?.image_url || null,
    mrp,
    unit_price: unitPrice,
    discount_percent: discountPercent,
    quantity,
    item_mrp_total: itemMrpTotal,
    item_total: itemTotal,
    stock_quantity: stockQuantity,
    in_stock: stockQuantity >= quantity,
  };
}

function toPublicItem(formatted) {
  const { item_mrp_total, ...publicFields } = formatted;
  return publicFields;
}

/**
 * Resolves the cart owner (`userId` for authenticated users or `sessionId` for guests).
 */
function resolveCartOwner(req, { userIdOverride = null, createSessionIfMissing = false } = {}) {
  const rawUserId = userIdOverride || req.user?.user_id || req.query?.user_id || null;
  if (rawUserId !== null && rawUserId !== undefined && String(rawUserId).trim() !== "") {
    const userId = String(rawUserId).trim();
    return {
      userId,
      sessionId: resolveSessionId(req),
      cartId: userId,
      generatedSessionId: null,
      where: { user_id: userId },
    };
  }

  let sessionId = resolveSessionId(req);
  let generatedSessionId = null;
  if (!sessionId && createSessionIfMissing) {
    sessionId = `wn-${crypto.randomUUID()}`;
    generatedSessionId = sessionId;
  }

  return {
    userId: null,
    sessionId,
    cartId: sessionId || null,
    generatedSessionId,
    where: sessionId ? { session_id: sessionId, user_id: { [Op.is]: null } } : null,
  };
}

function setSessionCookie(res, sessionId) {
  if (!sessionId) return;
  const isProd = String(process.env.NODE_ENV || "").toLowerCase() === "production";
  res.cookie("weavenest_cart_session", sessionId, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

async function buildCartSnapshot(owner, transaction) {
  if (!owner?.where) {
    return { cart_id: null, summary: await emptySummary(transaction), data: [] };
  }

  const [{ freeShippingThreshold, standardShippingFee }, cartItems] = await Promise.all([
    getLiveShippingRules(transaction),
    CartItem.findAll({
      where: owner.where,
      include: [productInclude],
      order: [
        ["added_at", "DESC"],
        ["cart_item_id", "DESC"],
      ],
      transaction,
    }),
  ]);

  let totalQuantity = 0;
  let totalMrp = 0;
  let subtotal = 0;

  const formattedItems = cartItems.map((item) => {
    const formatted = formatCartItemRow(item);
    totalQuantity += formatted.quantity;
    totalMrp += formatted.item_mrp_total;
    subtotal += formatted.item_total;
    return toPublicItem(formatted);
  });

  const roundedMrp = Number(totalMrp.toFixed(2));
  const roundedSubtotal = Number(subtotal.toFixed(2));
  const totalDiscount = Math.max(0, Number((roundedMrp - roundedSubtotal).toFixed(2)));
  const shipping =
    formattedItems.length === 0 || roundedSubtotal >= freeShippingThreshold
      ? 0
      : standardShippingFee;
  const total = Number((roundedSubtotal + shipping).toFixed(2));
  const freeShippingRemaining = Math.max(
    0,
    Number((freeShippingThreshold - roundedSubtotal).toFixed(2))
  );

  return {
    cart_id: owner.cartId,
    summary: {
      total_quantity: totalQuantity,
      total_mrp: roundedMrp,
      total_discount: totalDiscount,
      subtotal: roundedSubtotal,
      shipping,
      total,
      free_shipping_remaining: freeShippingRemaining,
      free_shipping_threshold: freeShippingThreshold,
      standard_shipping_fee: standardShippingFee,
    },
    data: formattedItems,
  };
}

function canAccessCartItem(req, cartItem) {
  if (!cartItem) return false;
  if (String(req.user?.role || "").trim().toLowerCase() === "admin") return true;
  if (req.user?.user_id) {
    return cartItem.user_id !== null && String(cartItem.user_id) === String(req.user.user_id);
  }
  const sessionId = resolveSessionId(req);
  if (sessionId && cartItem.session_id && cartItem.session_id === sessionId) {
    return true;
  }
  if (!req.headers.authorization && !sessionId && cartItem.user_id) {
    return true;
  }
  return false;
}

function ownerFromCartItem(cartItem) {
  if (cartItem.user_id !== null && cartItem.user_id !== undefined) {
    const userId = String(cartItem.user_id);
    return { userId, sessionId: null, cartId: userId, where: { user_id: userId } };
  }
  const sessionId = cartItem.session_id || null;
  return {
    userId: null,
    sessionId,
    cartId: sessionId,
    where: sessionId ? { session_id: sessionId, user_id: { [Op.is]: null } } : null,
  };
}

// GET /api/cart/current
const getCurrentCart = async (req, res) => {
  try {
    const owner = resolveCartOwner(req, { createSessionIfMissing: true });
    setSessionCookie(res, owner.generatedSessionId);

    const snapshot = await buildCartSnapshot(owner);
    return res.status(200).json({
      success: true,
      message: "Cart fetched successfully",
      ...snapshot,
    });
  } catch (error) {
    console.error("Error fetching current cart:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/cart/:userId
const getUserCart = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!/^[1-9]\d*$/.test(userId)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    const userExists = await User.findByPk(userId, { attributes: ["user_id"] });
    if (!userExists) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const owner = resolveCartOwner(req, { userIdOverride: userId });
    const snapshot = await buildCartSnapshot(owner);

    return res.status(200).json({
      success: true,
      message: "Cart fetched successfully",
      ...snapshot,
    });
  } catch (error) {
    console.error("Error fetching user cart:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// POST /api/cart — Save item to cart (locked to single quantity = 1 per product)
const addToCart = async (req, res) => {
  try {
    const { user_id, product_id } = req.body;

    if (!product_id) {
      return res.status(400).json({
        success: false,
        message: "product_id is required",
      });
    }

    const owner = resolveCartOwner(req, {
      userIdOverride: req.user?.user_id || user_id || null,
      createSessionIfMissing: true,
    });
    setSessionCookie(res, owner.generatedSessionId);

    const product = await Product.findByPk(product_id);
    if (!product || !product.is_active) {
      return res.status(404).json({
        success: false,
        message: "Product not found or inactive",
      });
    }

    const availableStock = Number(product.stock_quantity || 0);
    if (availableStock < 1) {
      return res.status(400).json({
        success: false,
        message: "This piece is currently out of stock",
      });
    }

    const existingWhere = {
      ...owner.where,
      product_id: product.product_id,
    };

    let cartItem = await CartItem.findOne({ where: existingWhere });
    const targetQty = 1;

    if (cartItem) {
      if (cartItem.quantity !== targetQty) {
        await cartItem.update({ quantity: targetQty });
      }
    } else {
      cartItem = await CartItem.create({
        user_id: owner.userId || null,
        session_id: owner.userId ? null : owner.sessionId,
        product_id: product.product_id,
        quantity: targetQty,
      });
    }

    const snapshot = await buildCartSnapshot(owner);
    const updatedItem = snapshot.data.find(
      (i) => String(i.cart_item_id) === String(cartItem.cart_item_id)
    );

    return res.status(201).json({
      success: true,
      message: "Item saved to cart successfully",
      session_id: owner.userId ? undefined : owner.sessionId || undefined,
      item: updatedItem || toPublicItem(formatCartItemRow(cartItem)),
      ...snapshot,
    });
  } catch (error) {
    console.error("Error adding to cart:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// PUT /api/cart/:id — Update quantity & return recalculated cart
const updateCartItemQuantity = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity } = req.body;

    const qty = parseInt(quantity, 10);
    if (Number.isNaN(qty) || qty < 0) {
      return res.status(400).json({
        success: false,
        message: "quantity must be a valid number >= 0",
      });
    }

    const cartItem = await CartItem.findByPk(id, { include: [productInclude] });
    if (!cartItem) {
      return res.status(404).json({ success: false, message: "Cart item not found" });
    }

    if (!canAccessCartItem(req, cartItem)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to modify this cart item",
      });
    }

    const owner = ownerFromCartItem(cartItem);

    if (qty === 0) {
      await cartItem.destroy();
      const snapshot = await buildCartSnapshot(owner);
      return res.status(200).json({
        success: true,
        message: "Item removed from cart",
        ...snapshot,
      });
    }

    const availableStock = Number(cartItem.product?.stock_quantity ?? 0);
    if (cartItem.product && availableStock < 1) {
      return res.status(400).json({
        success: false,
        message: "This piece is currently out of stock",
      });
    }

    await cartItem.update({ quantity: 1 });

    const snapshot = await buildCartSnapshot(owner);
    const updatedItem = snapshot.data.find(
      (i) => String(i.cart_item_id) === String(cartItem.cart_item_id)
    );

    return res.status(200).json({
      success: true,
      message: "Cart updated successfully",
      item: updatedItem || toPublicItem(formatCartItemRow(cartItem)),
      ...snapshot,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE /api/cart/:id
const removeCartItem = async (req, res) => {
  try {
    const { id } = req.params;
    const cartItem = await CartItem.findByPk(id);
    if (!cartItem) {
      return res.status(404).json({ success: false, message: "Cart item not found" });
    }

    if (!canAccessCartItem(req, cartItem)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to remove this cart item",
      });
    }

    const owner = ownerFromCartItem(cartItem);
    await cartItem.destroy();

    const snapshot = await buildCartSnapshot(owner);
    return res.status(200).json({
      success: true,
      message: "Item removed from cart",
      ...snapshot,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE /api/cart/current
const clearCurrentCart = async (req, res) => {
  try {
    const owner = resolveCartOwner(req, { createSessionIfMissing: false });
    if (owner.where) {
      await CartItem.destroy({ where: owner.where });
    }
    return res.status(200).json({
      success: true,
      message: "Cart cleared successfully",
      cart_id: owner.cartId,
      summary: await emptySummary(),
      data: [],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE /api/cart/user/:userId
const clearUserCart = async (req, res) => {
  try {
    const { userId } = req.params;
    await CartItem.destroy({ where: { user_id: userId } });

    return res.status(200).json({
      success: true,
      message: "User cart cleared successfully",
      cart_id: String(userId),
      summary: await emptySummary(),
      data: [],
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET all cart items across all users (Admin)
const getAllCartItems = async (req, res) => {
  try {
    const cartItems = await CartItem.findAll({
      include: [productInclude],
      order: [["added_at", "DESC"]],
    });
    return res.status(200).json({
      success: true,
      count: cartItems.length,
      data: cartItems.map((item) => toPublicItem(formatCartItemRow(item))),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET cart item by ID
const getCartItemById = async (req, res) => {
  try {
    const { id } = req.params;
    const cartItem = await CartItem.findByPk(id, { include: [productInclude] });
    if (!cartItem) {
      return res.status(404).json({ success: false, message: "Cart item not found" });
    }
    return res.status(200).json({
      success: true,
      data: toPublicItem(formatCartItemRow(cartItem)),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE all cart items globally
const deleteAllCartItems = async (req, res) => {
  try {
    const count = await CartItem.destroy({ where: {} });
    return res.status(200).json({
      success: true,
      message: "All cart items deleted successfully",
      deleted_count: count,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

module.exports = {
  getAllCartItems,
  getCartItemById,
  getCurrentCart,
  getUserCart,
  addToCart,
  updateCartItemQuantity,
  removeCartItem,
  clearCurrentCart,
  clearUserCart,
  deleteAllCartItems,
  buildCartSnapshot,
  resolveCartOwner,
};
