const { HomeSlider } = require("../model");

const VALID_MEDIA_TYPES = new Set(["image", "video"]);

/**
 * Validates and normalizes incoming HomeSlider fields for create and update operations.
 */
function buildSliderPayload(body = {}, { isUpdate = false, existing = null } = {}) {
  const { title, description, mediaType, mediaUrl, thumbnailUrl, order, isActive } = body;

  if (!isUpdate) {
    if (typeof title !== "string" || !title.trim()) {
      return { error: "title is required" };
    }
    if (typeof mediaUrl !== "string" || !mediaUrl.trim()) {
      return { error: "mediaUrl is required" };
    }
  }

  if (title !== undefined && (typeof title !== "string" || !title.trim())) {
    return { error: "title must be a non-empty string" };
  }

  if (mediaUrl !== undefined && (typeof mediaUrl !== "string" || !mediaUrl.trim())) {
    return { error: "mediaUrl must be a non-empty string" };
  }

  const resolvedMediaType =
    mediaType !== undefined ? String(mediaType).trim().toLowerCase() : existing?.mediaType || "image";

  if (!VALID_MEDIA_TYPES.has(resolvedMediaType)) {
    return { error: "mediaType must be either 'image' or 'video'" };
  }

  let resolvedOrder = existing ? existing.order : 0;
  if (order !== undefined) {
    const parsedOrder = Number(order);
    if (!Number.isInteger(parsedOrder) || parsedOrder < 0) {
      return { error: "order must be a non-negative integer" };
    }
    resolvedOrder = parsedOrder;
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
      title: title !== undefined ? title.trim() : existing.title,
      description:
        description !== undefined
          ? description === null
            ? null
            : String(description).trim()
          : existing?.description ?? null,
      mediaType: resolvedMediaType,
      mediaUrl: mediaUrl !== undefined ? mediaUrl.trim() : existing.mediaUrl,
      thumbnailUrl:
        thumbnailUrl !== undefined
          ? thumbnailUrl === null || String(thumbnailUrl).trim() === ""
            ? null
            : String(thumbnailUrl).trim()
          : existing?.thumbnailUrl ?? null,
      order: resolvedOrder,
      isActive: resolvedActive,
    },
  };
}

// GET /api/home-sliders (supports ?isActive=true|false, ?mediaType=image|video, ?limit=&offset=)
const getAllHomeSliders = async (req, res) => {
  try {
    const { isActive, is_active, mediaType, limit, offset } = req.query;
    const whereClause = {};

    const activeFilter = isActive !== undefined ? isActive : is_active;
    if (activeFilter !== undefined) {
      whereClause.isActive = activeFilter === "true";
    }

    if (mediaType !== undefined) {
      const normalizedType = String(mediaType).trim().toLowerCase();
      if (!VALID_MEDIA_TYPES.has(normalizedType)) {
        return res.status(400).json({
          success: false,
          message: "mediaType filter must be 'image' or 'video'",
        });
      }
      whereClause.mediaType = normalizedType;
    }

    const queryOptions = {
      where: whereClause,
      order: [
        ["order", "ASC"],
        ["id", "ASC"],
      ],
    };

    if (limit !== undefined) {
      const parsedLimit = Number(limit);
      if (Number.isInteger(parsedLimit) && parsedLimit > 0) {
        queryOptions.limit = parsedLimit;
      }
    }

    if (offset !== undefined) {
      const parsedOffset = Number(offset);
      if (Number.isInteger(parsedOffset) && parsedOffset >= 0) {
        queryOptions.offset = parsedOffset;
      }
    }

    const sliders = await HomeSlider.findAll(queryOptions);

    return res.status(200).json({
      success: true,
      count: sliders.length,
      data: sliders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/home-sliders/:id
const getHomeSliderById = async (req, res) => {
  try {
    const { id } = req.params;
    const slider = await HomeSlider.findByPk(id);
    if (!slider) {
      return res.status(404).json({
        success: false,
        message: "Home slider not found",
      });
    }
    return res.status(200).json({
      success: true,
      data: slider,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// POST /api/home-sliders
const createHomeSlider = async (req, res) => {
  try {
    const { error, payload } = buildSliderPayload(req.body, { isUpdate: false });
    if (error) {
      return res.status(400).json({
        success: false,
        message: error,
      });
    }

    const newSlider = await HomeSlider.create(payload);

    return res.status(201).json({
      success: true,
      message: "Home slider created successfully",
      data: newSlider,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// PUT /api/home-sliders/:id
const updateHomeSlider = async (req, res) => {
  try {
    const { id } = req.params;
    const slider = await HomeSlider.findByPk(id);
    if (!slider) {
      return res.status(404).json({
        success: false,
        message: "Home slider not found",
      });
    }

    const { error, payload } = buildSliderPayload(req.body, {
      isUpdate: true,
      existing: slider,
    });
    if (error) {
      return res.status(400).json({
        success: false,
        message: error,
      });
    }

    await slider.update(payload);

    return res.status(200).json({
      success: true,
      message: "Home slider updated successfully",
      data: slider,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE /api/home-sliders/:id
const deleteHomeSlider = async (req, res) => {
  try {
    const { id } = req.params;
    const slider = await HomeSlider.findByPk(id);
    if (!slider) {
      return res.status(404).json({
        success: false,
        message: "Home slider not found",
      });
    }

    await slider.destroy();

    return res.status(200).json({
      success: true,
      message: "Home slider deleted successfully",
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
  getAllHomeSliders,
  getHomeSliderById,
  createHomeSlider,
  updateHomeSlider,
  deleteHomeSlider,
};
