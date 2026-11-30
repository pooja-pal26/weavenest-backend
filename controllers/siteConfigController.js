const { SiteConfig } = require("../model");

function parseBoolean(value, fallback) {
  if (value === undefined) return { value: fallback };
  if (typeof value === "boolean") return { value };
  if (value === "true" || value === "false") return { value: value === "true" };
  return { error: "boolean field expected" };
}

function buildSiteConfigPayload(body = {}, { isUpdate = false, existing = null } = {}) {
  const {
    announcementText,
    announcementActive,
    headerLogoUrl,
    headerLogoAlt,
    navDropdowns,
    navLinks,
    searchPlaceholder,
    heritageQuote,
    heritageImageUrl,
    heritageImageAlt,
    heritageActive,
    faqs,
    privacyContent,
    termsContent,
    contactInfo,
    isActive,
  } = body;

  if (!isUpdate) {
    if (typeof headerLogoUrl !== "string" || !headerLogoUrl.trim()) {
      return { error: "headerLogoUrl is required" };
    }
    if (typeof heritageImageUrl !== "string" || !heritageImageUrl.trim()) {
      return { error: "heritageImageUrl is required" };
    }
  }

  if (headerLogoUrl !== undefined && (typeof headerLogoUrl !== "string" || !headerLogoUrl.trim())) {
    return { error: "headerLogoUrl must be a non-empty string" };
  }
  if (heritageImageUrl !== undefined && (typeof heritageImageUrl !== "string" || !heritageImageUrl.trim())) {
    return { error: "heritageImageUrl must be a non-empty string" };
  }
  if (navDropdowns !== undefined && !Array.isArray(navDropdowns)) {
    return { error: "navDropdowns must be an array" };
  }
  if (navLinks !== undefined && !Array.isArray(navLinks)) {
    return { error: "navLinks must be an array" };
  }

  const annBool = parseBoolean(announcementActive, existing ? existing.announcementActive : true);
  if (annBool.error) return { error: "announcementActive must be a boolean" };

  const herBool = parseBoolean(heritageActive, existing ? existing.heritageActive : true);
  if (herBool.error) return { error: "heritageActive must be a boolean" };

  const actBool = parseBoolean(isActive, existing ? existing.isActive : true);
  if (actBool.error) return { error: "isActive must be a boolean" };

  return {
    payload: {
      announcementText:
        announcementText !== undefined
          ? String(announcementText).trim()
          : existing?.announcementText ?? "Timeless weaves • Thoughtfully chosen",
      announcementActive: annBool.value,
      headerLogoUrl: headerLogoUrl !== undefined ? headerLogoUrl.trim() : existing.headerLogoUrl,
      headerLogoAlt:
        headerLogoAlt !== undefined
          ? String(headerLogoAlt).trim()
          : existing?.headerLogoAlt ?? "WeaveNest — The tradition of threads",
      navDropdowns: navDropdowns !== undefined ? navDropdowns : existing?.navDropdowns ?? [],
      navLinks: navLinks !== undefined ? navLinks : existing?.navLinks ?? [],
      searchPlaceholder:
        searchPlaceholder !== undefined
          ? String(searchPlaceholder).trim()
          : existing?.searchPlaceholder ?? "Search Banarasi silk, cotton sarees, suit sets...",
      heritageQuote:
        heritageQuote !== undefined
          ? String(heritageQuote).trim()
          : existing?.heritageQuote ?? "A little heritage in every thread.",
      heritageImageUrl:
        heritageImageUrl !== undefined ? heritageImageUrl.trim() : existing.heritageImageUrl,
      heritageImageAlt:
        heritageImageAlt !== undefined
          ? String(heritageImageAlt).trim()
          : existing?.heritageImageAlt ?? "Rich crimson and gold Banarasi brocade silk fabric folds",
      heritageActive: herBool.value,
      faqs: Array.isArray(faqs) ? faqs : existing?.faqs ?? [],
      privacyContent: Array.isArray(privacyContent) ? privacyContent : existing?.privacyContent ?? [],
      termsContent: Array.isArray(termsContent) ? termsContent : existing?.termsContent ?? [],
      contactInfo:
        contactInfo && typeof contactInfo === "object" && !Array.isArray(contactInfo)
          ? contactInfo
          : existing?.contactInfo ?? {},
      isActive: actBool.value,
    },
  };
}

// GET /api/site-config
const getAllSiteConfigs = async (req, res) => {
  try {
    const { isActive } = req.query;
    const whereClause = {};
    if (isActive !== undefined) {
      whereClause.isActive = isActive === "true";
    }
    const configs = await SiteConfig.findAll({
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

// GET /api/site-config/active
const getActiveSiteConfig = async (req, res) => {
  try {
    const config = await SiteConfig.findOne({
      where: { isActive: true },
      order: [["updatedAt", "DESC"], ["id", "ASC"]],
    });
    if (!config) {
      return res.status(404).json({
        success: false,
        message: "Active site configuration not found",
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

// GET /api/site-config/:id
const getSiteConfigById = async (req, res) => {
  try {
    const config = await SiteConfig.findByPk(req.params.id);
    if (!config) {
      return res.status(404).json({ success: false, message: "Site configuration not found" });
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

// POST /api/site-config
const createSiteConfig = async (req, res) => {
  try {
    const { error, payload } = buildSiteConfigPayload(req.body, { isUpdate: false });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }
    const created = await SiteConfig.create(payload);
    return res.status(201).json({
      success: true,
      message: "Site configuration created successfully",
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

// PUT /api/site-config/:id
const updateSiteConfig = async (req, res) => {
  try {
    const config = await SiteConfig.findByPk(req.params.id);
    if (!config) {
      return res.status(404).json({ success: false, message: "Site configuration not found" });
    }
    const { error, payload } = buildSiteConfigPayload(req.body, {
      isUpdate: true,
      existing: config,
    });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }
    await config.update(payload);
    return res.status(200).json({
      success: true,
      message: "Site configuration updated successfully",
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

// DELETE /api/site-config/:id
const deleteSiteConfig = async (req, res) => {
  try {
    const config = await SiteConfig.findByPk(req.params.id);
    if (!config) {
      return res.status(404).json({ success: false, message: "Site configuration not found" });
    }
    await config.destroy();
    return res.status(200).json({
      success: true,
      message: "Site configuration deleted successfully",
      data: { id: req.params.id },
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
  getAllSiteConfigs,
  getActiveSiteConfig,
  getSiteConfigById,
  createSiteConfig,
  updateSiteConfig,
  deleteSiteConfig,
};
