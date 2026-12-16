const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

const {
    getAllBlogs,
    getBlogByIdOrSlug,
    createBlog,
    updateBlog,
    deleteBlog,
    deleteAllBlogs,
} = require("../controllers/blogController");

router.get("/", getAllBlogs);
router.get("/:identifier", getBlogByIdOrSlug);
router.post("/", protect, isAdmin, createBlog);
router.put("/:id", protect, isAdmin, updateBlog);
router.delete("/:id", protect, isAdmin, deleteBlog);
router.delete("/", protect, isAdmin, deleteAllBlogs);

module.exports = router;
