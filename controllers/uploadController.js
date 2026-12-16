/**
 * Upload Controller
 * Handles single and multiple image file uploads
 */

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

module.exports = {
    uploadSingle,
    uploadMultiple,
};
