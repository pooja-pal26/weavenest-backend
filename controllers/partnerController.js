const { sequelize, Partner } = require("../model");

let tableEnsured = false;

async function ensurePartnersTable() {
  if (tableEnsured) return;
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS partners (
      partner_id SERIAL PRIMARY KEY,
      name VARCHAR(180) NOT NULL,
      association_type VARCHAR(40) NOT NULL DEFAULT 'Partner',
      logo_url TEXT NULL,
      description TEXT NULL,
      website_url TEXT NULL,
      is_published BOOLEAN NOT NULL DEFAULT FALSE,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
  tableEnsured = true;
}

const VALID_TYPES = new Set(["Client", "Partner", "Collaborator"]);

function validateWebsiteUrl(rawUrl) {
  if (rawUrl === undefined || rawUrl === null) return { ok: true, value: null };
  const trimmed = String(rawUrl).trim();
  if (!trimmed) return { ok: true, value: null };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, message: "Website URL must start with http:// or https://." };
    }
    return { ok: true, value: trimmed };
  } catch {
    return { ok: false, message: "Please provide a valid website URL (e.g. https://example.com)." };
  }
}

function validateLogoUrl(rawLogo) {
  if (rawLogo === undefined || rawLogo === null) return { ok: true, value: null };
  const trimmed = String(rawLogo).trim();
  if (!trimmed) return { ok: true, value: null };
  const isAllowedPath =
    trimmed.startsWith("/uploads/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://");
  if (!isAllowedPath) {
    return { ok: false, message: "Logo must be uploaded via the media uploader or a valid http(s) URL." };
  }
  return { ok: true, value: trimmed };
}

// GET /api/partners (public, published only)
const getPublishedPartners = async (_req, res) => {
  try {
    await ensurePartnersTable();
    const partners = await Partner.findAll({
      where: { is_published: true },
      order: [
        ["display_order", "ASC"],
        ["partner_id", "ASC"],
      ],
    });
    return res.status(200).json({
      success: true,
      count: partners.length,
      data: partners,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// GET /api/partners/admin/all
const getAdminPartners = async (_req, res) => {
  try {
    await ensurePartnersTable();
    const partners = await Partner.findAll({
      order: [
        ["display_order", "ASC"],
        ["partner_id", "ASC"],
      ],
    });
    return res.status(200).json({
      success: true,
      count: partners.length,
      data: partners,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// POST /api/partners/admin
const createPartner = async (req, res) => {
  try {
    await ensurePartnersTable();
    const {
      name,
      association_type = "Partner",
      logo_url,
      description,
      website_url,
      is_published = false,
      display_order = 0,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: "Client or partner name is required." });
    }

    const normalizedType = VALID_TYPES.has(String(association_type).trim())
      ? String(association_type).trim()
      : null;
    if (!normalizedType) {
      return res.status(400).json({
        success: false,
        message: "Association type must be Client, Partner, or Collaborator.",
      });
    }

    const websiteCheck = validateWebsiteUrl(website_url);
    if (!websiteCheck.ok) {
      return res.status(400).json({ success: false, message: websiteCheck.message });
    }

    const logoCheck = validateLogoUrl(logo_url);
    if (!logoCheck.ok) {
      return res.status(400).json({ success: false, message: logoCheck.message });
    }

    const created = await Partner.create({
      name: String(name).trim(),
      association_type: normalizedType,
      logo_url: logoCheck.value,
      description: description ? String(description).trim() : null,
      website_url: websiteCheck.value,
      is_published: Boolean(is_published),
      display_order: Number.isFinite(Number(display_order)) ? Number(display_order) : 0,
    });

    return res.status(201).json({
      success: true,
      message: "Client/partner created successfully.",
      data: created,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PUT /api/partners/admin/:id
const updatePartner = async (req, res) => {
  try {
    await ensurePartnersTable();
    const partner = await Partner.findByPk(req.params.id);
    if (!partner) {
      return res.status(404).json({ success: false, message: "Client/partner not found." });
    }

    const { name, association_type, logo_url, description, website_url, is_published, display_order } = req.body;

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ success: false, message: "Client or partner name cannot be empty." });
      }
      partner.name = String(name).trim();
    }

    if (association_type !== undefined) {
      const normalizedType = String(association_type).trim();
      if (!VALID_TYPES.has(normalizedType)) {
        return res.status(400).json({
          success: false,
          message: "Association type must be Client, Partner, or Collaborator.",
        });
      }
      partner.association_type = normalizedType;
    }

    if (logo_url !== undefined) {
      const logoCheck = validateLogoUrl(logo_url);
      if (!logoCheck.ok) {
        return res.status(400).json({ success: false, message: logoCheck.message });
      }
      partner.logo_url = logoCheck.value;
    }

    if (website_url !== undefined) {
      const websiteCheck = validateWebsiteUrl(website_url);
      if (!websiteCheck.ok) {
        return res.status(400).json({ success: false, message: websiteCheck.message });
      }
      partner.website_url = websiteCheck.value;
    }

    if (description !== undefined) {
      partner.description = description ? String(description).trim() : null;
    }

    if (is_published !== undefined) {
      partner.is_published = Boolean(is_published);
    }

    if (display_order !== undefined && Number.isFinite(Number(display_order))) {
      partner.display_order = Number(display_order);
    }

    partner.updated_at = new Date();
    await partner.save();

    return res.status(200).json({
      success: true,
      message: "Client/partner updated successfully.",
      data: partner,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PATCH /api/partners/admin/:id/publish
const togglePartnerPublish = async (req, res) => {
  try {
    await ensurePartnersTable();
    const partner = await Partner.findByPk(req.params.id);
    if (!partner) {
      return res.status(404).json({ success: false, message: "Client/partner not found." });
    }
    const nextState =
      req.body?.is_published !== undefined ? Boolean(req.body.is_published) : !partner.is_published;
    partner.is_published = nextState;
    partner.updated_at = new Date();
    await partner.save();

    return res.status(200).json({
      success: true,
      message: nextState ? "Entry published." : "Entry unpublished.",
      data: partner,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PATCH /api/partners/admin/reorder
const reorderPartners = async (req, res) => {
  try {
    await ensurePartnersTable();
    const { partner_ids } = req.body;
    if (!Array.isArray(partner_ids) || partner_ids.length === 0) {
      return res.status(400).json({ success: false, message: "partner_ids array is required." });
    }

    await sequelize.transaction(async (transaction) => {
      for (let i = 0; i < partner_ids.length; i += 1) {
        await Partner.update(
          { display_order: i + 1, updated_at: new Date() },
          { where: { partner_id: Number(partner_ids[i]) }, transaction }
        );
      }
    });

    const partners = await Partner.findAll({
      order: [
        ["display_order", "ASC"],
        ["partner_id", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      message: "Display order updated.",
      data: partners,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// DELETE /api/partners/admin/:id
const deletePartner = async (req, res) => {
  try {
    await ensurePartnersTable();
    const partner = await Partner.findByPk(req.params.id);
    if (!partner) {
      return res.status(404).json({ success: false, message: "Client/partner not found." });
    }
    await partner.destroy();
    return res.status(200).json({
      success: true,
      message: "Client/partner deleted.",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

module.exports = {
  getPublishedPartners,
  getAdminPartners,
  createPartner,
  updatePartner,
  togglePartnerPublish,
  reorderPartners,
  deletePartner,
};
