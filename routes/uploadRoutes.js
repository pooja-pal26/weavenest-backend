const express = require("express");
const router = express.Router();
const upload = require("../middleware/uploadMiddleware");
const { uploadSingle, uploadMultiple } = require("../controllers/uploadController");

// Upload single image (field name: 'image')
router.post("/", upload.single("image"), uploadSingle);

// Upload multiple images (field name: 'images', max 10)
router.post("/multiple", upload.array("images", 10), uploadMultiple);

module.exports = router;
