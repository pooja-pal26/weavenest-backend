const { Color } = require("../model");

// GET all colors (supports ?is_active=true/false)
const getAllColors = async (req, res) => {
    try {
        const { is_active } = req.query;
        const whereClause = {};
        if (is_active !== undefined) whereClause.is_active = is_active === "true";

        const colors = await Color.findAll({ where: whereClause, order: [["color_name", "ASC"]] });
        return res.status(200).json({ success: true, count: colors.length, data: colors });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET color by ID
const getColorById = async (req, res) => {
    try {
        const { id } = req.params;
        if (!/^[1-9]\d*$/.test(id)) return res.status(400).json({ success: false, message: "Invalid color ID" });

        const color = await Color.findByPk(id);
        if (!color) return res.status(404).json({ success: false, message: "Color not found" });

        return res.status(200).json({ success: true, data: color });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create color
const createColor = async (req, res) => {
    try {
        const { color_name, color_code, description, is_active } = req.body;
        if (!color_name || !color_name.trim()) {
            return res.status(400).json({ success: false, message: "color_name is required" });
        }

        const newColor = await Color.create({
            color_name: color_name.trim(),
            color_code: color_code ? color_code.trim() : null,
            description: description ? description.trim() : null,
            is_active: is_active ?? true,
        });

        return res.status(201).json({ success: true, message: "Color created successfully", data: newColor });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "Color name already exists" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update color
const updateColor = async (req, res) => {
    try {
        const { id } = req.params;
        if (!/^[1-9]\d*$/.test(id)) return res.status(400).json({ success: false, message: "Invalid color ID" });

        const color = await Color.findByPk(id);
        if (!color) return res.status(404).json({ success: false, message: "Color not found" });

        const { color_name, color_code, description, is_active } = req.body;
        await color.update({
            color_name: color_name !== undefined ? color_name.trim() : color.color_name,
            color_code: color_code !== undefined ? color_code.trim() : color.color_code,
            description: description !== undefined ? description : color.description,
            is_active: is_active !== undefined ? is_active : color.is_active,
        });

        return res.status(200).json({ success: true, message: "Color updated successfully", data: color });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE color
const deleteColor = async (req, res) => {
    try {
        const { id } = req.params;
        if (!/^[1-9]\d*$/.test(id)) return res.status(400).json({ success: false, message: "Invalid color ID" });

        const color = await Color.findByPk(id);
        if (!color) return res.status(404).json({ success: false, message: "Color not found" });

        await color.destroy();
        return res.status(200).json({ success: true, message: "Color deleted successfully", data: { color_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all colors
const deleteAllColors = async (req, res) => {
    try {
        const count = await Color.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All colors deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllColors,
    getColorById,
    createColor,
    updateColor,
    deleteColor,
    deleteAllColors,
};
