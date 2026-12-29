const { sequelize, SandookSlide } = require("../model");

let tableEnsured = false;

async function ensureSandookTable() {
  if (tableEnsured) return;
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS sandook_slides (
      slide_id SERIAL PRIMARY KEY,
      heading VARCHAR(220) NOT NULL,
      subtitle VARCHAR(280) NULL,
      description TEXT NULL,
      image_url TEXT NOT NULL,
      cta_text VARCHAR(100) NULL,
      cta_url TEXT NULL,
      is_published BOOLEAN NOT NULL DEFAULT FALSE,
      display_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
  tableEnsured = true;
}

function validateImageUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return { ok: false, message: "Slide image is required." };
  }
  if (
    trimmed.startsWith("/uploads/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://")
  ) {
    return { ok: true, value: trimmed };
  }
  return { ok: false, message: "Slide image must be uploaded via the uploader or a valid http(s) URL." };
}

function validateCtaUrl(rawUrl) {
  if (rawUrl === undefined || rawUrl === null) return { ok: true, value: null };
  const trimmed = String(rawUrl).trim();
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.startsWith("/")) return { ok: true, value: trimmed };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return { ok: true, value: trimmed };
    }
  } catch {
    // fall through
  }
  return { ok: false, message: "CTA URL must be a relative path (e.g. /our-story) or http(s) URL." };
}

// GET /api/sandook-slides (public, published only)
const getPublishedSlides = async (_req, res) => {
  try {
    await ensureSandookTable();
    const slides = await SandookSlide.findAll({
      where: { is_published: true },
      order: [
        ["display_order", "ASC"],
        ["slide_id", "ASC"],
      ],
    });
    return res.status(200).json({
      success: true,
      count: slides.length,
      data: slides,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// GET /api/sandook-slides/admin/all
const getAdminSlides = async (_req, res) => {
  try {
    await ensureSandookTable();
    const slides = await SandookSlide.findAll({
      order: [
        ["display_order", "ASC"],
        ["slide_id", "ASC"],
      ],
    });
    return res.status(200).json({
      success: true,
      count: slides.length,
      data: slides,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// POST /api/sandook-slides/admin
const createSlide = async (req, res) => {
  try {
    await ensureSandookTable();
    const {
      heading,
      subtitle,
      description,
      image_url,
      cta_text,
      cta_url,
      is_published = false,
      display_order = 0,
    } = req.body;

    if (!heading || !String(heading).trim()) {
      return res.status(400).json({ success: false, message: "Slide heading is required." });
    }

    const imageCheck = validateImageUrl(image_url);
    if (!imageCheck.ok) {
      return res.status(400).json({ success: false, message: imageCheck.message });
    }

    const ctaCheck = validateCtaUrl(cta_url);
    if (!ctaCheck.ok) {
      return res.status(400).json({ success: false, message: ctaCheck.message });
    }

    const created = await SandookSlide.create({
      heading: String(heading).trim(),
      subtitle: subtitle ? String(subtitle).trim() : null,
      description: description ? String(description).trim() : null,
      image_url: imageCheck.value,
      cta_text: cta_text ? String(cta_text).trim() : null,
      cta_url: ctaCheck.value,
      is_published: Boolean(is_published),
      display_order: Number.isFinite(Number(display_order)) ? Number(display_order) : 0,
    });

    return res.status(201).json({
      success: true,
      message: "Sandook slide created successfully.",
      data: created,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PUT /api/sandook-slides/admin/:id
const updateSlide = async (req, res) => {
  try {
    await ensureSandookTable();
    const slide = await SandookSlide.findByPk(req.params.id);
    if (!slide) {
      return res.status(404).json({ success: false, message: "Sandook slide not found." });
    }

    const { heading, subtitle, description, image_url, cta_text, cta_url, is_published, display_order } = req.body;

    if (heading !== undefined) {
      if (!String(heading).trim()) {
        return res.status(400).json({ success: false, message: "Slide heading cannot be empty." });
      }
      slide.heading = String(heading).trim();
    }

    if (image_url !== undefined) {
      const imageCheck = validateImageUrl(image_url);
      if (!imageCheck.ok) {
        return res.status(400).json({ success: false, message: imageCheck.message });
      }
      slide.image_url = imageCheck.value;
    }

    if (cta_url !== undefined) {
      const ctaCheck = validateCtaUrl(cta_url);
      if (!ctaCheck.ok) {
        return res.status(400).json({ success: false, message: ctaCheck.message });
      }
      slide.cta_url = ctaCheck.value;
    }

    if (subtitle !== undefined) slide.subtitle = subtitle ? String(subtitle).trim() : null;
    if (description !== undefined) slide.description = description ? String(description).trim() : null;
    if (cta_text !== undefined) slide.cta_text = cta_text ? String(cta_text).trim() : null;
    if (is_published !== undefined) slide.is_published = Boolean(is_published);
    if (display_order !== undefined && Number.isFinite(Number(display_order))) {
      slide.display_order = Number(display_order);
    }

    slide.updated_at = new Date();
    await slide.save();

    return res.status(200).json({
      success: true,
      message: "Sandook slide updated successfully.",
      data: slide,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PATCH /api/sandook-slides/admin/:id/publish
const toggleSlidePublish = async (req, res) => {
  try {
    await ensureSandookTable();
    const slide = await SandookSlide.findByPk(req.params.id);
    if (!slide) {
      return res.status(404).json({ success: false, message: "Sandook slide not found." });
    }
    const nextState =
      req.body?.is_published !== undefined ? Boolean(req.body.is_published) : !slide.is_published;
    slide.is_published = nextState;
    slide.updated_at = new Date();
    await slide.save();

    return res.status(200).json({
      success: true,
      message: nextState ? "Slide published." : "Slide unpublished.",
      data: slide,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PATCH /api/sandook-slides/admin/reorder
const reorderSlides = async (req, res) => {
  try {
    await ensureSandookTable();
    const { slide_ids } = req.body;
    if (!Array.isArray(slide_ids) || slide_ids.length === 0) {
      return res.status(400).json({ success: false, message: "slide_ids array is required." });
    }

    await sequelize.transaction(async (transaction) => {
      for (let i = 0; i < slide_ids.length; i += 1) {
        await SandookSlide.update(
          { display_order: i + 1, updated_at: new Date() },
          { where: { slide_id: Number(slide_ids[i]) }, transaction }
        );
      }
    });

    const slides = await SandookSlide.findAll({
      order: [
        ["display_order", "ASC"],
        ["slide_id", "ASC"],
      ],
    });

    return res.status(200).json({
      success: true,
      message: "Slide order updated.",
      data: slides,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// DELETE /api/sandook-slides/admin/:id
const deleteSlide = async (req, res) => {
  try {
    await ensureSandookTable();
    const slide = await SandookSlide.findByPk(req.params.id);
    if (!slide) {
      return res.status(404).json({ success: false, message: "Sandook slide not found." });
    }
    await slide.destroy();
    return res.status(200).json({
      success: true,
      message: "Sandook slide deleted.",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

module.exports = {
  getPublishedSlides,
  getAdminSlides,
  createSlide,
  updateSlide,
  toggleSlidePublish,
  reorderSlides,
  deleteSlide,
};
