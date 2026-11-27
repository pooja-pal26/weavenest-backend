const { Banner } = require("../model");

// GET all banners (supports ?is_active=true/false)
const getAllBanners = async (req, res) => {
    try {
        const { is_active } = req.query;
        const whereClause = {};
        if (is_active !== undefined) whereClause.is_active = is_active === "true";

        const banners = await Banner.findAll({
            where: whereClause,
            order: [["display_order", "ASC"], ["created_at", "DESC"]],
        });

        return res.status(200).json({ success: true, count: banners.length, data: banners });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET banner by ID
const getBannerById = async (req, res) => {
    try {
        const { id } = req.params;
        const banner = await Banner.findByPk(id);
        if (!banner) return res.status(404).json({ success: false, message: "Banner not found" });
        return res.status(200).json({ success: true, data: banner });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create banner
const createBanner = async (req, res) => {
    try {
        const { banner_title, banner_image_url, redirect_url, display_order, start_date, end_date, is_active } = req.body;

        if (!banner_title || !banner_image_url) {
            return res.status(400).json({ success: false, message: "banner_title and banner_image_url are required" });
        }

        const newBanner = await Banner.create({
            banner_title: banner_title.trim(),
            banner_image_url: banner_image_url.trim(),
            redirect_url: redirect_url ? redirect_url.trim() : null,
            display_order: display_order || 0,
            start_date: start_date || null,
            end_date: end_date || null,
            is_active: is_active ?? true,
        });

        return res.status(201).json({ success: true, message: "Banner created successfully", data: newBanner });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update banner
const updateBanner = async (req, res) => {
    try {
        const { id } = req.params;
        const banner = await Banner.findByPk(id);
        if (!banner) return res.status(404).json({ success: false, message: "Banner not found" });

        const { banner_title, banner_image_url, redirect_url, display_order, start_date, end_date, is_active } = req.body;

        await banner.update({
            banner_title: banner_title !== undefined ? banner_title.trim() : banner.banner_title,
            banner_image_url: banner_image_url !== undefined ? banner_image_url.trim() : banner.banner_image_url,
            redirect_url: redirect_url !== undefined ? redirect_url : banner.redirect_url,
            display_order: display_order !== undefined ? display_order : banner.display_order,
            start_date: start_date !== undefined ? start_date : banner.start_date,
            end_date: end_date !== undefined ? end_date : banner.end_date,
            is_active: is_active !== undefined ? is_active : banner.is_active,
        });

        return res.status(200).json({ success: true, message: "Banner updated successfully", data: banner });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE banner
const deleteBanner = async (req, res) => {
    try {
        const { id } = req.params;
        const banner = await Banner.findByPk(id);
        if (!banner) return res.status(404).json({ success: false, message: "Banner not found" });

        await banner.destroy();
        return res.status(200).json({ success: true, message: "Banner deleted successfully", data: { banner_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all banners
const deleteAllBanners = async (req, res) => {
    try {
        const count = await Banner.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All banners deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllBanners,
    getBannerById,
    createBanner,
    updateBanner,
    deleteBanner,
    deleteAllBanners,
};
