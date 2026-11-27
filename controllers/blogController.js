const { Blog, User } = require("../model");

// GET all blogs (supports ?status=)
const getAllBlogs = async (req, res) => {
    try {
        const { status } = req.query;
        const whereClause = {};
        if (status) whereClause.status = status;

        const blogs = await Blog.findAll({
            where: whereClause,
            include: [{ model: User, as: "author", attributes: ["user_id", "full_name"] }],
            order: [["created_at", "DESC"]],
        });

        return res.status(200).json({ success: true, count: blogs.length, data: blogs });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET blog by ID or Slug
const getBlogByIdOrSlug = async (req, res) => {
    try {
        const { identifier } = req.params;
        const isNumeric = /^[1-9]\d*$/.test(identifier);

        const blog = await Blog.findOne({
            where: isNumeric ? { blog_id: identifier } : { slug: identifier },
            include: [{ model: User, as: "author", attributes: ["user_id", "full_name"] }],
        });

        if (!blog) return res.status(404).json({ success: false, message: "Blog not found" });

        return res.status(200).json({ success: true, data: blog });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create blog
const createBlog = async (req, res) => {
    try {
        const { author_id, title, slug, content, featured_image_url, status, published_at } = req.body;

        if (!title || !slug || !content) {
            return res.status(400).json({ success: false, message: "title, slug, and content are required" });
        }

        const newBlog = await Blog.create({
            author_id: author_id || null,
            title: title.trim(),
            slug: slug.trim().toLowerCase(),
            content,
            featured_image_url: featured_image_url || null,
            status: status || "draft",
            published_at: published_at || (status === "published" ? new Date() : null),
        });

        return res.status(201).json({ success: true, message: "Blog created successfully", data: newBlog });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "Blog slug already exists" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update blog
const updateBlog = async (req, res) => {
    try {
        const { id } = req.params;
        const blog = await Blog.findByPk(id);
        if (!blog) return res.status(404).json({ success: false, message: "Blog not found" });

        const { author_id, title, slug, content, featured_image_url, status, published_at } = req.body;

        await blog.update({
            author_id: author_id !== undefined ? author_id : blog.author_id,
            title: title !== undefined ? title.trim() : blog.title,
            slug: slug !== undefined ? slug.trim().toLowerCase() : blog.slug,
            content: content !== undefined ? content : blog.content,
            featured_image_url: featured_image_url !== undefined ? featured_image_url : blog.featured_image_url,
            status: status !== undefined ? status : blog.status,
            published_at: published_at !== undefined ? published_at : blog.published_at,
        });

        return res.status(200).json({ success: true, message: "Blog updated successfully", data: blog });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE blog
const deleteBlog = async (req, res) => {
    try {
        const { id } = req.params;
        const blog = await Blog.findByPk(id);
        if (!blog) return res.status(404).json({ success: false, message: "Blog not found" });

        await blog.destroy();
        return res.status(200).json({ success: true, message: "Blog deleted successfully", data: { blog_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all blogs
const deleteAllBlogs = async (req, res) => {
    try {
        const count = await Blog.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All blogs deleted successfully", deleted_count: count });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllBlogs,
    getBlogByIdOrSlug,
    createBlog,
    updateBlog,
    deleteBlog,
    deleteAllBlogs,
};
