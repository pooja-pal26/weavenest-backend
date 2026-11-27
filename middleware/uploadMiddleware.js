const path = require("path");
const fs = require("fs");

// Ensure upload directory exists
const uploadDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Safely try loading 'multer'
let multer;
try {
    multer = require("multer");
} catch (e) {
    multer = null;
    console.warn("⚠️  [NOTICE]: 'multer' is not installed yet. Run 'npm install multer' to enable real file uploads.");
}

let upload;

if (multer) {
    // Storage Configuration
    const storage = multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, uploadDir);
        },
        filename: (req, file, cb) => {
            const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
            const ext = path.extname(file.originalname).toLowerCase();
            cb(null, `file-${uniqueSuffix}${ext}`);
        },
    });

    // File validation: Only accept image formats
    const fileFilter = (req, file, cb) => {
        const allowedFileTypes = /jpeg|jpg|png|webp|gif/;
        const extname = allowedFileTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedFileTypes.test(file.mimetype);

        if (extname && mimetype) {
            return cb(null, true);
        } else {
            cb(new Error("Only image files (.jpeg, .jpg, .png, .webp, .gif) are allowed!"));
        }
    };

    upload = multer({
        storage,
        limits: {
            fileSize: 5 * 1024 * 1024, // 5MB maximum file size
        },
        fileFilter,
    });
} else {
    // Safe fallback middleware when multer is not yet installed
    // Prevents nodemon from crashing while allowing normal JSON requests
    const dummyMiddleware = (req, res, next) => {
        if (req.headers["content-type"] && req.headers["content-type"].includes("multipart/form-data")) {
            return res.status(503).json({
                success: false,
                message: "Multer is not installed yet. Please run 'npm install multer' in your backend terminal.",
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

module.exports = upload;
