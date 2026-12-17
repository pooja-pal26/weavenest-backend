const express = require("express");
const router = express.Router();
const upload = require("../middleware/uploadMiddleware");
const { uploadSingle, uploadMultiple, listUploads } = require("../controllers/uploadController");
const { protect } = require("../middleware/authMiddleware");
const { isAdmin } = require("../middleware/roleMiddleware");

// List media files in the shared uploads directory (including WinSCP-uploaded files)
router.get("/list", protect, isAdmin, listUploads);

// Upload single image (field name: 'image')
router.post("/", protect, isAdmin, upload.single("image"), uploadSingle);

// Upload multiple images (field name: 'images', max 10)
router.post("/multiple", protect, isAdmin, upload.array("images", 10), uploadMultiple);

module.exports = router;
