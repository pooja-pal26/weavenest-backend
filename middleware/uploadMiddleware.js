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

const ALLOWED_EXTENSIONS = new Set([".jpeg", ".jpg", ".png", ".webp", ".gif"]);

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
                : ALLOWED_IMAGE_MIMES.get(file.mimetype) || ".webp";
            const randomId = crypto.randomBytes(12).toString("hex");
            cb(null, `file-${Date.now()}-${randomId}${safeExt}`);
        },
    });

    const fileFilter = (req, file, cb) => {
        const ext = path.extname(file.originalname || "").toLowerCase();
        const mime = String(file.mimetype || "").toLowerCase();
        if (ALLOWED_EXTENSIONS.has(ext) && ALLOWED_IMAGE_MIMES.has(mime)) {
            return cb(null, true);
        }
        const err = new Error("Only image files (.jpeg, .jpg, .png, .webp, .gif) are allowed.");
        err.status = 400;
        return cb(err);
    };

    upload = multer({
        storage,
        limits: {
            fileSize: 5 * 1024 * 1024, // 5MB max per file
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
