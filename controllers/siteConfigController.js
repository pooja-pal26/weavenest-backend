const { sequelize, SiteConfig } = require("../model");

const DEFAULT_FEATURED_CREATIONS = [
  {
    id: "banarasi",
    label: "Banarasi",
    imageUrl: "/uploads/products/product-crimson-shikargah-banarasi.webp",
    filter: {
      fabric: "Banarasi",
      title: "Banarasi Weaves",
      subtitle: "Handcrafted Varanasi brocades",
    },
  },
  {
    id: "ikat",
    label: "Ikat",
    imageUrl: "/uploads/products/product-jamuni-patola-banarasi.webp",
    filter: {
      fabric: "Ikat",
      title: "Ikat Weaves",
      subtitle: "Handloom resist-dyed patterns",
    },
  },
  {
    id: "silk-sarees",
    label: "Silk Sarees",
    imageUrl: "/uploads/products/product-kanjivaram-teal-saree.webp",
    filter: {
      category: "Silk Sarees",
      title: "Silk Sarees",
      subtitle: "Luminous heirloom weaves",
    },
  },
  {
    id: "cotton-sarees",
    label: "Cotton Sarees",
    imageUrl: "/uploads/products/product-soft-cotton-saree.webp",
    filter: {
      category: "Cotton",
      title: "Cotton Sarees",
      subtitle: "Breathable handloom cotton weaves",
    },
  },
];

const DEFAULT_SHOP_BY_PRICE = [
  {
    id: "under-5k",
    label: "Under ₹5k",
    imageUrl: "/uploads/products/product-soft-cotton-saree.webp",
    filter: {
      category: "All",
      price: "0-5000",
      title: "Under ₹5,000",
      subtitle: "Everyday weaves and thoughtful gifts",
    },
  },
  {
    id: "5k-10k",
    label: "₹5k - ₹10k",
    imageUrl: "/uploads/products/product-organza-ivory-saree.webp",
    filter: {
      category: "All",
      price: "5000-10000",
      title: "₹5,000 – ₹10,000",
      subtitle: "Effortless festive and occasion silhouettes",
    },
  },
  {
    id: "10k-20k",
    label: "₹10k - ₹20k",
    imageUrl: "/uploads/products/product-cotton-pink-saree.webp",
    filter: {
      category: "All",
      price: "10000-20000",
      title: "₹10,000 – ₹20,000",
      subtitle: "Handwoven zari and silk ensembles",
    },
  },
  {
    id: "20k-30k",
    label: "₹20k - ₹30k",
    imageUrl: "/uploads/products/product-maroon-floral-banarasi.webp",
    filter: {
      category: "All",
      price: "20000-30000",
      title: "₹20,000 – ₹30,000",
      subtitle: "Signature bridal and celebration drapes",
    },
  },
  {
    id: "30k-50k",
    label: "₹30k - ₹50k",
    imageUrl: "/uploads/products/product-royal-blue-banarasi-saree.webp",
    filter: {
      category: "All",
      price: "30000-50000",
      title: "₹30,000 – ₹50,000",
      subtitle: "Heirloom Banarasi & Kanjivaram weaves",
    },
  },
  {
    id: "50k-1l",
    label: "₹50k - 1L",
    imageUrl: "/uploads/products/product-red-gold-rangkat-banarasi.webp",
    filter: {
      category: "All",
      price: "50000-100000",
      title: "₹50,000 – ₹1,00,000",
      subtitle: "Collector-grade bridal masterworks",
    },
  },
];

const DEFAULT_TESTIMONIALS = [
  {
    id: "t-1",
    quote:
      "The WeaveNest has become my trusted source for heirloom sarees. Wearing my crimson Banarasi drape during Durga Puja garnered endless compliments—the zari work and fluid silk feel truly timeless.",
    author: "Ananya",
  },
  {
    id: "t-2",
    quote:
      "Ordering through WeaveNest's Sandook at Your Doorstep made wedding shopping effortless for my entire family. Every piece felt handpicked with care, heritage, and remarkable attention to detail.",
    author: "Meera",
  },
  {
    id: "t-3",
    quote:
      "From the rich texture of the mulberry silk to the thoughtful packaging, my saree arrived ready to become a family keepsake. The craftsmanship speaks for itself.",
    author: "Priya",
  },
  {
    id: "t-4",
    quote:
      "I gifted a Nizamabad black pottery set alongside a handwoven cotton saree for a housewarming, and everyone asked where they were from. Truly authentic Indian craft.",
    author: "Kavita",
  },
  {
    id: "t-5",
    quote:
      "The Chikankari suit set and silk drapes have an understated elegance that stands out at every celebration. Light to carry yet regal in every fold.",
    author: "Roshni",
  },
];

let showcaseColumnsEnsured = false;
async function ensureShowcaseColumns() {
  if (showcaseColumnsEnsured) return;
  try {
    await sequelize.query(`
      ALTER TABLE site_configs
      ADD COLUMN IF NOT EXISTS "featuredCreations" JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS "shopByPrice" JSONB NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS "testimonials" JSONB NOT NULL DEFAULT '[]'::jsonb;
    `);
    showcaseColumnsEnsured = true;
  } catch (err) {
    console.warn("ensureShowcaseColumns warning:", err.message);
  }
}

function hydrateShowcaseSections(record) {
  if (!record) return record;
  const raw = record.toJSON ? record.toJSON() : { ...record };
  return {
    ...raw,
    featuredCreations:
      Array.isArray(raw.featuredCreations) && raw.featuredCreations.length > 0
        ? raw.featuredCreations
        : DEFAULT_FEATURED_CREATIONS,
    shopByPrice:
      Array.isArray(raw.shopByPrice) && raw.shopByPrice.length > 0
        ? raw.shopByPrice
        : DEFAULT_SHOP_BY_PRICE,
    testimonials:
      Array.isArray(raw.testimonials) && raw.testimonials.length > 0
        ? raw.testimonials
        : DEFAULT_TESTIMONIALS,
  };
}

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
    featuredCreations,
    shopByPrice,
    testimonials,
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
      featuredCreations: Array.isArray(featuredCreations)
        ? featuredCreations
        : existing?.featuredCreations ?? DEFAULT_FEATURED_CREATIONS,
      shopByPrice: Array.isArray(shopByPrice)
        ? shopByPrice
        : existing?.shopByPrice ?? DEFAULT_SHOP_BY_PRICE,
      testimonials: Array.isArray(testimonials)
        ? testimonials
        : existing?.testimonials ?? DEFAULT_TESTIMONIALS,
      isActive: actBool.value,
    },
  };
}

// GET /api/site-config
const getAllSiteConfigs = async (req, res) => {
  try {
    await ensureShowcaseColumns();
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
      data: configs.map(hydrateShowcaseSections),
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
    await ensureShowcaseColumns();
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
      data: hydrateShowcaseSections(config),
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
    await ensureShowcaseColumns();
    const config = await SiteConfig.findByPk(req.params.id);
    if (!config) {
      return res.status(404).json({ success: false, message: "Site configuration not found" });
    }
    return res.status(200).json({ success: true, data: hydrateShowcaseSections(config) });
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
    await ensureShowcaseColumns();
    const { error, payload } = buildSiteConfigPayload(req.body, { isUpdate: false });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }
    const created = await SiteConfig.create(payload);
    return res.status(201).json({
      success: true,
      message: "Site configuration created successfully",
      data: hydrateShowcaseSections(created),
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
    await ensureShowcaseColumns();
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
      data: hydrateShowcaseSections(config),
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
