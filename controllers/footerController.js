const { FooterConfig } = require("../model");

function buildFooterPayload(body = {}, { isUpdate = false, existing = null } = {}) {
  const {
    logoUrl,
    logoAlt,
    tagline,
    linkColumns,
    newsletterHeading,
    newsletterPlaceholder,
    newsletterSuccessText,
    shippingNote,
    socialLinks,
    copyrightText,
    legalLinks,
    isActive,
  } = body;

  if (!isUpdate) {
    if (typeof logoUrl !== "string" || !logoUrl.trim()) {
      return { error: "logoUrl is required" };
    }
    if (typeof tagline !== "string" || !tagline.trim()) {
      return { error: "tagline is required" };
    }
  }

  if (logoUrl !== undefined && (typeof logoUrl !== "string" || !logoUrl.trim())) {
    return { error: "logoUrl must be a non-empty string" };
  }
  if (tagline !== undefined && (typeof tagline !== "string" || !tagline.trim())) {
    return { error: "tagline must be a non-empty string" };
  }
  if (linkColumns !== undefined && !Array.isArray(linkColumns)) {
    return { error: "linkColumns must be an array" };
  }
  if (socialLinks !== undefined && !Array.isArray(socialLinks)) {
    return { error: "socialLinks must be an array" };
  }
  if (legalLinks !== undefined && !Array.isArray(legalLinks)) {
    return { error: "legalLinks must be an array" };
  }

  let resolvedActive = existing ? existing.isActive : true;
  if (isActive !== undefined) {
    if (typeof isActive === "boolean") {
      resolvedActive = isActive;
    } else if (isActive === "true" || isActive === "false") {
      resolvedActive = isActive === "true";
    } else {
      return { error: "isActive must be a boolean" };
    }
  }

  return {
    payload: {
      logoUrl: logoUrl !== undefined ? logoUrl.trim() : existing.logoUrl,
      logoAlt:
        logoAlt !== undefined
          ? String(logoAlt).trim()
          : existing?.logoAlt ?? "WeaveNest — The tradition of threads",
      tagline: tagline !== undefined ? tagline.trim() : existing.tagline,
      linkColumns: linkColumns !== undefined ? linkColumns : existing?.linkColumns ?? [],
      newsletterHeading:
        newsletterHeading !== undefined
          ? String(newsletterHeading).trim()
          : existing?.newsletterHeading ?? "Join our family",
      newsletterPlaceholder:
        newsletterPlaceholder !== undefined
          ? String(newsletterPlaceholder).trim()
          : existing?.newsletterPlaceholder ?? "Enter your email address",
      newsletterSuccessText:
        newsletterSuccessText !== undefined
          ? String(newsletterSuccessText).trim()
          : existing?.newsletterSuccessText ?? "Thank you for joining us",
      shippingNote:
        shippingNote !== undefined
          ? String(shippingNote).trim()
          : existing?.shippingNote ?? "Free shipping on orders over ₹1,999",
      socialLinks: socialLinks !== undefined ? socialLinks : existing?.socialLinks ?? [],
      copyrightText:
        copyrightText !== undefined
          ? String(copyrightText).trim()
          : existing?.copyrightText ?? "© 2026 The Weavenest. All rights reserved.",
      legalLinks: legalLinks !== undefined ? legalLinks : existing?.legalLinks ?? [],
      isActive: resolvedActive,
    },
  };
}

// GET /api/footer (supports ?isActive=true|false)
const getAllFooterConfigs = async (req, res) => {
  try {
    const { isActive, is_active } = req.query;
    const whereClause = {};
    const activeFilter = isActive !== undefined ? isActive : is_active;
    if (activeFilter !== undefined) {
      whereClause.isActive = activeFilter === "true";
    }

    const configs = await FooterConfig.findAll({
      where: whereClause,
      order: [["id", "ASC"]],
    });

    return res.status(200).json({
      success: true,
      count: configs.length,
      data: configs,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/footer/active
const getActiveFooterConfig = async (req, res) => {
  try {
    const config = await FooterConfig.findOne({
      where: { isActive: true },
      order: [["updatedAt", "DESC"], ["id", "ASC"]],
    });

    if (!config) {
      return res.status(404).json({
        success: false,
        message: "Active footer configuration not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: config,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/footer/:id
const getFooterConfigById = async (req, res) => {
  try {
    const { id } = req.params;
    const config = await FooterConfig.findByPk(id);
    if (!config) {
      return res.status(404).json({ success: false, message: "Footer configuration not found" });
    }
    return res.status(200).json({ success: true, data: config });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// POST /api/footer
const createFooterConfig = async (req, res) => {
  try {
    const { error, payload } = buildFooterPayload(req.body, { isUpdate: false });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const created = await FooterConfig.create(payload);
    return res.status(201).json({
      success: true,
      message: "Footer configuration created successfully",
      data: created,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// PUT /api/footer/:id
const updateFooterConfig = async (req, res) => {
  try {
    const { id } = req.params;
    const config = await FooterConfig.findByPk(id);
    if (!config) {
      return res.status(404).json({ success: false, message: "Footer configuration not found" });
    }

    const { error, payload } = buildFooterPayload(req.body, {
      isUpdate: true,
      existing: config,
    });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    await config.update(payload);
    return res.status(200).json({
      success: true,
      message: "Footer configuration updated successfully",
      data: config,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE /api/footer/:id
const deleteFooterConfig = async (req, res) => {
  try {
    const { id } = req.params;
    const config = await FooterConfig.findByPk(id);
    if (!config) {
      return res.status(404).json({ success: false, message: "Footer configuration not found" });
    }

    await config.destroy();
    return res.status(200).json({
      success: true,
      message: "Footer configuration deleted successfully",
      data: { id },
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
  getAllFooterConfigs,
  getActiveFooterConfig,
  getFooterConfigById,
  createFooterConfig,
  updateFooterConfig,
  deleteFooterConfig,
};
