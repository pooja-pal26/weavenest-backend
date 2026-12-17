/**
 * Upload Controller
 * Handles single/multiple media uploads and listing files in the shared uploads folder
 */
const fs = require("fs");
const path = require("path");
const { getUploadDir } = require("../config/env");

const MEDIA_EXTENSIONS = new Set([".jpeg", ".jpg", ".png", ".webp", ".gif", ".mp4", ".webm", ".mov", ".m4v"]);
const VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov", ".m4v"]);

// Upload Single File
const uploadSingle = (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No file uploaded. Please select an image file with key 'image' or 'file'.",
            });
        }

        // Store and return domain-agnostic relative /uploads/ path so HTTPS reverse proxy never mismatches
        const fileUrl = `/uploads/${req.file.filename}`;

        return res.status(201).json({
            success: true,
            message: "File uploaded successfully",
            data: {
                filename: req.file.filename,
                original_name: req.file.originalname,
                mimetype: req.file.mimetype,
                size: req.file.size,
                url: fileUrl,
            },
        });
    } catch (error) {
        console.error("Upload error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// Upload Multiple Files (Up to 10 images at once)
const uploadMultiple = (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No files uploaded. Please select images with key 'images'.",
            });
        }

        const uploadedFiles = req.files.map((file) => ({
            filename: file.filename,
            original_name: file.originalname,
            size: file.size,
            url: `/uploads/${file.filename}`,
        }));

        return res.status(201).json({
            success: true,
            message: `${uploadedFiles.length} files uploaded successfully`,
            count: uploadedFiles.length,
            data: uploadedFiles,
        });
    } catch (error) {
        console.error("Multiple upload error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// List existing media files from shared uploads directory (e.g. uploaded via WinSCP)
const listUploads = (req, res) => {
    try {
        const uploadDir = getUploadDir();
        if (!fs.existsSync(uploadDir)) {
            return res.status(200).json({
                success: true,
                upload_dir: uploadDir,
                count: 0,
                folders: [],
                data: [],
            });
        }

        const requestedFolder = String(req.query.folder || "").trim().replace(/^\/+|\/+$/g, "");
        const files = [];
        const folderSet = new Set();

        const walk = (dirPath, relDir = "") => {
            const entries = fs.readdirSync(dirPath, { withFileTypes: true });
            for (const entry of entries) {
                if (entry.name.startsWith(".")) continue;
                const fullPath = path.join(dirPath, entry.name);
                const nextRel = relDir ? `${relDir}/${entry.name}` : entry.name;
                if (entry.isDirectory()) {
                    folderSet.add(nextRel);
                    walk(fullPath, nextRel);
                } else if (entry.isFile()) {
                    const ext = path.extname(entry.name).toLowerCase();
                    if (!MEDIA_EXTENSIONS.has(ext)) continue;
                    const folderName = relDir || "root";
                    if (requestedFolder && folderName !== requestedFolder) continue;
                    const stats = fs.statSync(fullPath);
                    files.push({
                        name: entry.name,
                        folder: folderName,
                        url: `/uploads/${nextRel.split(path.sep).join("/")}`,
                        is_video: VIDEO_EXTENSIONS.has(ext),
                        size: stats.size,
                        modified_at: stats.mtime.toISOString(),
                    });
                }
            }
        };

        walk(uploadDir);
        files.sort((a, b) => new Date(b.modified_at).getTime() - new Date(a.modified_at).getTime());

        return res.status(200).json({
            success: true,
            upload_dir: uploadDir,
            count: files.length,
            folders: Array.from(folderSet).sort(),
            data: files,
        });
    } catch (error) {
        console.error("List uploads error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to list uploaded files",
            error: error.message,
        });
    }
};

module.exports = {
    uploadSingle,
    uploadMultiple,
    listUploads,
};
