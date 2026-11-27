const { Occasion } = require("../model");

function buildOccasionPayload(body = {}, { isUpdate = false, existing = null } = {}) {
  const { title, filterKey, subtitle, imageUrl, altText, order, isActive } = body;

  if (!isUpdate) {
    if (typeof title !== "string" || !title.trim()) {
      return { error: "title is required" };
    }
    if (typeof filterKey !== "string" || !filterKey.trim()) {
      return { error: "filterKey is required" };
    }
    if (typeof imageUrl !== "string" || !imageUrl.trim()) {
      return { error: "imageUrl is required" };
    }
  }

  if (title !== undefined && (typeof title !== "string" || !title.trim())) {
    return { error: "title must be a non-empty string" };
  }
  if (filterKey !== undefined && (typeof filterKey !== "string" || !filterKey.trim())) {
    return { error: "filterKey must be a non-empty string" };
  }
  if (imageUrl !== undefined && (typeof imageUrl !== "string" || !imageUrl.trim())) {
    return { error: "imageUrl must be a non-empty string" };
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
      filterKey:
        filterKey !== undefined ? filterKey.trim().toLowerCase() : existing.filterKey,
      subtitle:
        subtitle !== undefined
          ? subtitle === null
            ? null
            : String(subtitle).trim()
          : existing?.subtitle ?? null,
      imageUrl: imageUrl !== undefined ? imageUrl.trim() : existing.imageUrl,
      altText:
        altText !== undefined
          ? altText === null
            ? null
            : String(altText).trim()
          : existing?.altText ?? null,
      order: resolvedOrder,
      isActive: resolvedActive,
    },
  };
}

// GET /api/occasions (supports ?isActive=true|false, ?limit=&offset=)
const getAllOccasions = async (req, res) => {
  try {
    const { isActive, is_active, limit, offset } = req.query;
    const whereClause = {};

    const activeFilter = isActive !== undefined ? isActive : is_active;
    if (activeFilter !== undefined) {
      whereClause.isActive = activeFilter === "true";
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

    const occasions = await Occasion.findAll(queryOptions);

    return res.status(200).json({
      success: true,
      count: occasions.length,
      data: occasions,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/occasions/:id
const getOccasionById = async (req, res) => {
  try {
    const { id } = req.params;
    const occasion = await Occasion.findByPk(id);
    if (!occasion) {
      return res.status(404).json({ success: false, message: "Occasion not found" });
    }
    return res.status(200).json({ success: true, data: occasion });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// POST /api/occasions
const createOccasion = async (req, res) => {
  try {
    const { error, payload } = buildOccasionPayload(req.body, { isUpdate: false });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const existing = await Occasion.findOne({ where: { filterKey: payload.filterKey } });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Occasion with filterKey '${payload.filterKey}' already exists`,
      });
    }

    const created = await Occasion.create(payload);
    return res.status(201).json({
      success: true,
      message: "Occasion created successfully",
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

// PUT /api/occasions/:id
const updateOccasion = async (req, res) => {
  try {
    const { id } = req.params;
    const occasion = await Occasion.findByPk(id);
    if (!occasion) {
      return res.status(404).json({ success: false, message: "Occasion not found" });
    }

    const { error, payload } = buildOccasionPayload(req.body, {
      isUpdate: true,
      existing: occasion,
    });
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    await occasion.update(payload);
    return res.status(200).json({
      success: true,
      message: "Occasion updated successfully",
      data: occasion,
    });
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError") {
      return res.status(409).json({
        success: false,
        message: "An occasion with this filterKey already exists",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE /api/occasions/:id
const deleteOccasion = async (req, res) => {
  try {
    const { id } = req.params;
    const occasion = await Occasion.findByPk(id);
    if (!occasion) {
      return res.status(404).json({ success: false, message: "Occasion not found" });
    }

    await occasion.destroy();
    return res.status(200).json({
      success: true,
      message: "Occasion deleted successfully",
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
  getAllOccasions,
  getOccasionById,
  createOccasion,
  updateOccasion,
  deleteOccasion,
};
