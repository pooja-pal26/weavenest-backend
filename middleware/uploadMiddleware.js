const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { getUploadDir } = require("../config/env");

// Persistent upload directory (e.g. /var/www/weavenest/uploads in production)
const uploadDir = getUploadDir();
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_IMAGE_MIMES = new Map([
    ["image/jpeg", ".jpg"],
    ["image/jpg", ".jpg"],
    ["image/png", ".png"],
    ["image/webp", ".webp"],
    ["image/gif", ".gif"],
]);

const ALLOWED_VIDEO_MIMES = new Map([
    ["video/mp4", ".mp4"],
    ["video/webm", ".webm"],
    ["video/quicktime", ".mov"],
    ["video/x-m4v", ".m4v"],
]);

const ALLOWED_EXTENSIONS = new Set([".jpeg", ".jpg", ".png", ".webp", ".gif", ".mp4", ".webm", ".mov", ".m4v"]);

let multer;
try {
    multer = require("multer");
} catch (e) {
    multer = null;
    console.warn("[NOTICE]: 'multer' is not installed. File uploads are disabled.");
}

let upload;

if (multer) {
    const storage = multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, uploadDir);
        },
        filename: (req, file, cb) => {
            const rawExt = path.extname(file.originalname || "").toLowerCase();
            const safeExt = ALLOWED_EXTENSIONS.has(rawExt)
                ? rawExt
                : ALLOWED_IMAGE_MIMES.get(file.mimetype) || ALLOWED_VIDEO_MIMES.get(file.mimetype) || ".webp";
            const randomId = crypto.randomBytes(12).toString("hex");
            cb(null, `file-${Date.now()}-${randomId}${safeExt}`);
        },
    });

    const fileFilter = (req, file, cb) => {
        const ext = path.extname(file.originalname || "").toLowerCase();
        const mime = String(file.mimetype || "").toLowerCase();
        const isAllowedImage = ALLOWED_EXTENSIONS.has(ext) && ALLOWED_IMAGE_MIMES.has(mime);
        const isAllowedVideo = ALLOWED_EXTENSIONS.has(ext) && ALLOWED_VIDEO_MIMES.has(mime);
        if (isAllowedImage || isAllowedVideo) {
            return cb(null, true);
        }
        const err = new Error("Only images (.jpeg, .jpg, .png, .webp, .gif) and videos (.mp4, .webm, .mov) are allowed.");
        err.status = 400;
        return cb(err);
    };

    upload = multer({
        storage,
        limits: {
            fileSize: 25 * 1024 * 1024, // 25MB max per file (supports up to 30s product videos)
            files: 10,
            fields: 30,
        },
        fileFilter,
    });
} else {
    const dummyMiddleware = (req, res, next) => {
        if (req.headers["content-type"] && req.headers["content-type"].includes("multipart/form-data")) {
            return res.status(503).json({
                success: false,
                message: "File upload middleware is unavailable.",
            });
        }
        next();
    };

    upload = {
        single: () => dummyMiddleware,
        array: () => dummyMiddleware,
        fields: () => dummyMiddleware,
    };
}

upload.uploadDir = uploadDir;
module.exports = upload;
