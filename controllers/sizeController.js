const { Size } = require("../model");

// GET all sizes (supports ?is_active=true/false)
const getAllSizes = async (req, res) => {
    try {
        const { is_active } = req.query;
        const whereClause = {};
        if (is_active !== undefined) whereClause.is_active = is_active === "true";

        const sizes = await Size.findAll({ where: whereClause, order: [["size_name", "ASC"]] });
        return res.status(200).json({ success: true, count: sizes.length, data: sizes });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET size by ID
const getSizeById = async (req, res) => {
    try {
        const { id } = req.params;
        if (!/^[1-9]\d*$/.test(id)) return res.status(400).json({ success: false, message: "Invalid size ID" });

        const size = await Size.findByPk(id);
        if (!size) return res.status(404).json({ success: false, message: "Size not found" });

        return res.status(200).json({ success: true, data: size });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create size
const createSize = async (req, res) => {
    try {
        const { size_name, size_code, description, is_active } = req.body;
        if (!size_name || !size_name.trim()) {
            return res.status(400).json({ success: false, message: "size_name is required" });
        }

        const newSize = await Size.create({
            size_name: size_name.trim(),
            size_code: size_code ? size_code.trim().toUpperCase() : null,
            description: description ? description.trim() : null,
            is_active: is_active ?? true,
        });

        return res.status(201).json({ success: true, message: "Size created successfully", data: newSize });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "Size name already exists" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update size
const updateSize = async (req, res) => {
    try {
        const { id } = req.params;
        if (!/^[1-9]\d*$/.test(id)) return res.status(400).json({ success: false, message: "Invalid size ID" });

        const size = await Size.findByPk(id);
        if (!size) return res.status(404).json({ success: false, message: "Size not found" });

        const { size_name, size_code, description, is_active } = req.body;
        await size.update({
            size_name: size_name !== undefined ? size_name.trim() : size.size_name,
            size_code: size_code !== undefined ? size_code.trim().toUpperCase() : size.size_code,
            description: description !== undefined ? description : size.description,
            is_active: is_active !== undefined ? is_active : size.is_active,
        });

        return res.status(200).json({ success: true, message: "Size updated successfully", data: size });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE size
const deleteSize = async (req, res) => {
    try {
        const { id } = req.params;
        if (!/^[1-9]\d*$/.test(id)) return res.status(400).json({ success: false, message: "Invalid size ID" });

        const size = await Size.findByPk(id);
        if (!size) return res.status(404).json({ success: false, message: "Size not found" });

        await size.destroy();
        return res.status(200).json({ success: true, message: "Size deleted successfully", data: { size_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all sizes
const deleteAllSizes = async (req, res) => {
    try {
        const count = await Size.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All sizes deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllSizes,
    getSizeById,
    createSize,
    updateSize,
    deleteSize,
    deleteAllSizes,
};
