const express = require("express");
const router = express.Router();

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
router.post("/", createBlog);
router.put("/:id", updateBlog);
router.delete("/:id", deleteBlog);
router.delete("/", deleteAllBlogs);

module.exports = router;
