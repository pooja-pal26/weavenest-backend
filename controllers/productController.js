const { Op } = require("sequelize");
const {
    Product,
    Category,
    Brand,
    ProductImage,
    ProductVariant,
    Color,
    Size,
    Review,
} = require("../model");

// Common include options for product queries
const productSummaryIncludes = [
    {
        model: Category,
        as: "category",
        attributes: ["category_id", "category_name"],
    },
    {
        model: Brand,
        as: "brand",
        attributes: ["brand_id", "brand_name", "logo_url"],
    },
    {
        model: ProductImage,
        as: "images",
        attributes: ["image_id", "image_url", "alt_text", "display_order", "is_primary"],
    },
];

// GET - Fetch all products with search, filtering, sorting, and pagination
const getAllProducts = async (req, res) => {
    try {
        const {
            search,
            category_id,
            brand_id,
            min_price,
            max_price,
            is_active,
            is_featured,
            occasion,
            fabric,
            sort,
            page = 1,
            limit = 12,
        } = req.query;

        const whereClause = {};

        // Active status filter
        if (is_active !== undefined) {
            whereClause.is_active = is_active === "true";
        }

        // Featured filter (e.g. "Loved for the details")
        if (is_featured !== undefined) {
            whereClause.is_featured = is_featured === "true";
        }

        // Occasion tag filter
        if (occasion && occasion.trim()) {
            whereClause.occasions = { [Op.contains]: [occasion.trim().toLowerCase()] };
        }

        // Fabric filter
        if (fabric && fabric.trim()) {
            whereClause.fabric = { [Op.iLike]: `%${fabric.trim()}%` };
        }

        // Category filter
        if (category_id && /^[1-9]\d*$/.test(category_id)) {
            whereClause.category_id = category_id;
        }

        // Brand filter
        if (brand_id && /^[1-9]\d*$/.test(brand_id)) {
            whereClause.brand_id = brand_id;
        }

        // Price range filter
        if (min_price || max_price) {
            whereClause.price = {};
            if (min_price && !isNaN(Number(min_price))) {
                whereClause.price[Op.gte] = Number(min_price);
            }
            if (max_price && !isNaN(Number(max_price))) {
                whereClause.price[Op.lte] = Number(max_price);
            }
        }

        // Search in product_name, description, or sku
        if (search && search.trim()) {
            const query = `%${search.trim()}%`;
            whereClause[Op.or] = [
                { product_name: { [Op.iLike]: query } },
                { description: { [Op.iLike]: query } },
                { sku: { [Op.iLike]: query } },
            ];
        }

        // Sorting options
        let order = [["created_at", "DESC"]];
        if (sort === "featured") {
            order = [["featured_order", "ASC"], ["product_id", "ASC"]];
        } else if (sort === "price_asc") {
            order = [["price", "ASC"]];
        } else if (sort === "price_desc") {
            order = [["price", "DESC"]];
        } else if (sort === "name_asc") {
            order = [["product_name", "ASC"]];
        } else if (sort === "name_desc") {
            order = [["product_name", "DESC"]];
        } else if (sort === "oldest") {
            order = [["created_at", "ASC"]];
        }

        // Pagination
        const parsedPage = Math.max(1, parseInt(page, 10) || 1);
        const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 12));
        const offset = (parsedPage - 1) * parsedLimit;

        const { count, rows: products } = await Product.findAndCountAll({
            where: whereClause,
            include: productSummaryIncludes,
            order: [...order, [{ model: ProductImage, as: "images" }, "display_order", "ASC"]],
            limit: parsedLimit,
            offset,
            distinct: true,
        });

        return res.status(200).json({
            success: true,
            message: "Products fetched successfully",
            pagination: {
                total_items: count,
                total_pages: Math.ceil(count / parsedLimit),
                current_page: parsedPage,
                limit: parsedLimit,
            },
            data: products,
        });
    } catch (error) {
        console.error("Error fetching products:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// GET - Fetch single product by ID (includes variants, colors, sizes, reviews, images)
const getProductById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID",
            });
        }

        const product = await Product.findByPk(id, {
            include: [
                {
                    model: Category,
                    as: "category",
                    attributes: ["category_id", "category_name", "description"],
                },
                {
                    model: Brand,
                    as: "brand",
                    attributes: ["brand_id", "brand_name", "logo_url"],
                },
                {
                    model: ProductImage,
                    as: "images",
                    attributes: ["image_id", "image_url", "alt_text", "display_order", "is_primary"],
                },
                {
                    model: ProductVariant,
                    as: "variants",
                    include: [
                        { model: Color, as: "color", attributes: ["color_id", "color_name", "color_code"] },
                        { model: Size, as: "size", attributes: ["size_id", "size_name", "size_code"] },
                    ],
                },
                {
                    model: Review,
                    as: "reviews",
                    where: { is_approved: true },
                    required: false,
                    attributes: ["review_id", "rating", "review_title", "review_comment", "created_at"],
                },
            ],
            order: [
                [{ model: ProductImage, as: "images" }, "display_order", "ASC"],
            ],
        });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Product fetched successfully",
            data: product,
        });
    } catch (error) {
        console.error("Error fetching product:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// POST - Create a new product
const createProduct = async (req, res) => {
    try {
        const {
            category_id,
            brand_id,
            product_name,
            subtitle,
            description,
            badge,
            product_type,
            collection_group,
            fabric,
            color,
            occasions,
            weave,
            length,
            care,
            options_label,
            options,
            rating,
            review_count,
            is_featured,
            featured_order,
            sku,
            price,
            discount_price,
            stock_quantity,
            image_url,
            is_active,
        } = req.body;

        // Validation
        if (!category_id || !product_name || !sku || price === undefined) {
            return res.status(400).json({
                success: false,
                message: "category_id, product_name, sku, and price are required",
            });
        }

        const numericPrice = Number(price);
        if (isNaN(numericPrice) || numericPrice < 0) {
            return res.status(400).json({
                success: false,
                message: "price must be a non-negative number",
            });
        }

        if (discount_price !== undefined && discount_price !== null && discount_price !== "") {
            const numericDiscount = Number(discount_price);
            if (isNaN(numericDiscount) || numericDiscount < 0) {
                return res.status(400).json({
                    success: false,
                    message: "discount_price must be a non-negative number",
                });
            }
            if (numericDiscount > numericPrice) {
                return res.status(400).json({
                    success: false,
                    message: "discount_price cannot be greater than regular price",
                });
            }
        }

        // Check if SKU already exists
        const existingSku = await Product.findOne({ where: { sku: sku.trim() } });
        if (existingSku) {
            return res.status(409).json({
                success: false,
                message: `Product with SKU '${sku.trim()}' already exists`,
            });
        }

        // Check if category exists
        const categoryExists = await Category.findByPk(category_id);
        if (!categoryExists) {
            return res.status(400).json({
                success: false,
                message: `Category with ID ${category_id} does not exist`,
            });
        }

        // Check if brand exists (if provided)
        if (brand_id) {
            const brandExists = await Brand.findByPk(brand_id);
            if (!brandExists) {
                return res.status(400).json({
                    success: false,
                    message: `Brand with ID ${brand_id} does not exist`,
                });
            }
        }

        const newProduct = await Product.create({
            category_id,
            brand_id: brand_id || null,
            product_name: product_name.trim(),
            subtitle: subtitle ? subtitle.trim() : null,
            description: description ? description.trim() : null,
            badge: badge ? badge.trim() : null,
            product_type: product_type ? product_type.trim() : "saree",
            collection_group: collection_group ? collection_group.trim() : null,
            fabric: fabric ? fabric.trim() : null,
            color: color ? color.trim() : null,
            occasions: Array.isArray(occasions) ? occasions.map((o) => String(o).trim().toLowerCase()) : [],
            weave: weave ? weave.trim() : null,
            length: length ? length.trim() : null,
            care: care ? care.trim() : null,
            options_label: options_label ? options_label.trim() : null,
            options: Array.isArray(options) ? options.map((o) => String(o).trim()) : [],
            rating: rating !== undefined ? Number(rating) : 4.8,
            review_count: review_count !== undefined ? parseInt(review_count, 10) : 24,
            is_featured: Boolean(is_featured),
            featured_order: featured_order !== undefined ? parseInt(featured_order, 10) : 0,
            sku: sku.trim().toUpperCase(),
            price: numericPrice,
            discount_price: discount_price !== undefined && discount_price !== null && discount_price !== "" ? Number(discount_price) : null,
            stock_quantity: stock_quantity !== undefined ? parseInt(stock_quantity, 10) : 0,
            is_active: is_active ?? true,
        });

        if (image_url && String(image_url).trim()) {
            await ProductImage.create({
                product_id: newProduct.product_id,
                image_url: String(image_url).trim(),
                alt_text: newProduct.product_name,
                display_order: 1,
                is_primary: true,
            });
        }

        const populatedProduct = await Product.findByPk(newProduct.product_id, {
            include: productSummaryIncludes,
        });

        return res.status(201).json({
            success: true,
            message: "Product created successfully",
            data: populatedProduct || newProduct,
        });
    } catch (error) {
        console.error("Error creating product:", error);

        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({
                success: false,
                message: "A product with this SKU already exists",
            });
        }

        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(400).json({
                success: false,
                message: "Invalid category_id or brand_id referenced",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// PUT - Update a product
const updateProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID",
            });
        }

        const product = await Product.findByPk(id);
        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found",
            });
        }

        const {
            category_id,
            brand_id,
            product_name,
            subtitle,
            description,
            badge,
            product_type,
            collection_group,
            fabric,
            color,
            occasions,
            weave,
            length,
            care,
            options_label,
            options,
            rating,
            review_count,
            is_featured,
            featured_order,
            sku,
            price,
            discount_price,
            stock_quantity,
            image_url,
            is_active,
        } = req.body;

        // Price validation
        const targetPrice = price !== undefined ? Number(price) : Number(product.price);
        const targetDiscount =
            discount_price !== undefined
                ? discount_price === "" || discount_price === null
                    ? null
                    : Number(discount_price)
                : product.discount_price !== null && product.discount_price !== undefined
                    ? Number(product.discount_price)
                    : null;

        if (price !== undefined && (isNaN(targetPrice) || targetPrice < 0)) {
            return res.status(400).json({
                success: false,
                message: "price must be a non-negative number",
            });
        }

        if (targetDiscount !== null && (isNaN(targetDiscount) || targetDiscount < 0)) {
            return res.status(400).json({
                success: false,
                message: "discount_price must be a non-negative number",
            });
        }

        if (targetDiscount !== null && targetDiscount > targetPrice) {
            return res.status(400).json({
                success: false,
                message: "discount_price cannot be greater than price",
            });
        }

        // Check SKU duplicate
        if (sku && sku.trim().toUpperCase() !== product.sku) {
            const duplicateSku = await Product.findOne({
                where: { sku: sku.trim().toUpperCase() },
            });
            if (duplicateSku) {
                return res.status(409).json({
                    success: false,
                    message: `Product with SKU '${sku.trim().toUpperCase()}' already exists`,
                });
            }
        }

        // Check Category existence
        if (category_id && category_id !== product.category_id) {
            const categoryExists = await Category.findByPk(category_id);
            if (!categoryExists) {
                return res.status(400).json({
                    success: false,
                    message: `Category with ID ${category_id} does not exist`,
                });
            }
        }

        // Check Brand existence
        if (brand_id && brand_id !== product.brand_id) {
            const brandExists = await Brand.findByPk(brand_id);
            if (!brandExists) {
                return res.status(400).json({
                    success: false,
                    message: `Brand with ID ${brand_id} does not exist`,
                });
            }
        }

        await product.update({
            category_id: category_id ?? product.category_id,
            brand_id: brand_id !== undefined ? (brand_id || null) : product.brand_id,
            product_name: product_name !== undefined ? product_name.trim() : product.product_name,
            subtitle: subtitle !== undefined ? (subtitle ? subtitle.trim() : null) : product.subtitle,
            description: description !== undefined ? (description ? description.trim() : null) : product.description,
            badge: badge !== undefined ? (badge ? badge.trim() : null) : product.badge,
            product_type: product_type !== undefined ? product_type.trim() : product.product_type,
            collection_group: collection_group !== undefined ? (collection_group ? collection_group.trim() : null) : product.collection_group,
            fabric: fabric !== undefined ? (fabric ? fabric.trim() : null) : product.fabric,
            color: color !== undefined ? (color ? color.trim() : null) : product.color,
            occasions: occasions !== undefined ? (Array.isArray(occasions) ? occasions.map((o) => String(o).trim().toLowerCase()) : []) : product.occasions,
            weave: weave !== undefined ? (weave ? weave.trim() : null) : product.weave,
            length: length !== undefined ? (length ? length.trim() : null) : product.length,
            care: care !== undefined ? (care ? care.trim() : null) : product.care,
            options_label: options_label !== undefined ? (options_label ? options_label.trim() : null) : product.options_label,
            options: options !== undefined ? (Array.isArray(options) ? options.map((o) => String(o).trim()) : []) : product.options,
            rating: rating !== undefined ? Number(rating) : product.rating,
            review_count: review_count !== undefined ? parseInt(review_count, 10) : product.review_count,
            is_featured: is_featured !== undefined ? Boolean(is_featured) : product.is_featured,
            featured_order: featured_order !== undefined ? parseInt(featured_order, 10) : product.featured_order,
            sku: sku !== undefined ? sku.trim().toUpperCase() : product.sku,
            price: price !== undefined ? Number(price) : product.price,
            discount_price: discount_price !== undefined ? (discount_price ? Number(discount_price) : null) : product.discount_price,
            stock_quantity: stock_quantity !== undefined ? parseInt(stock_quantity, 10) : product.stock_quantity,
            is_active: is_active !== undefined ? is_active : product.is_active,
        });

        if (image_url !== undefined) {
            const cleanUrl = image_url ? String(image_url).trim() : "";
            const existingPrimary = await ProductImage.findOne({
                where: { product_id: product.product_id, is_primary: true },
            });
            if (cleanUrl) {
                if (existingPrimary) {
                    await existingPrimary.update({ image_url: cleanUrl });
                } else {
                    await ProductImage.create({
                        product_id: product.product_id,
                        image_url: cleanUrl,
                        alt_text: product.product_name,
                        display_order: 1,
                        is_primary: true,
                    });
                }
            }
        }

        const updatedProduct = await Product.findByPk(id, {
            include: productSummaryIncludes,
        });

        return res.status(200).json({
            success: true,
            message: "Product updated successfully",
            data: updatedProduct,
        });
    } catch (error) {
        console.error("Error updating product:", error);

        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({
                success: false,
                message: "A product with this SKU already exists",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// PATCH - Toggle product active status
const toggleProductStatus = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID",
            });
        }

        const product = await Product.findByPk(id);
        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found",
            });
        }

        await product.update({ is_active: !product.is_active });

        return res.status(200).json({
            success: true,
            message: `Product marked as ${product.is_active ? "active" : "inactive"} successfully`,
            data: product,
        });
    } catch (error) {
        console.error("Error toggling product status:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// DELETE - Delete a product
const deleteProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID",
            });
        }

        const product = await Product.findByPk(id);
        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found",
            });
        }

        await product.destroy();

        return res.status(200).json({
            success: true,
            message: "Product deleted successfully",
            data: { product_id: id },
        });
    } catch (error) {
        console.error("Error deleting product:", error);

        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Cannot delete product because it is referenced in existing orders",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// DELETE - Delete all products
const deleteAllProducts = async (req, res) => {
    try {
        const count = await Product.destroy({ where: {} });
        return res.status(200).json({
            success: true,
            message: "All products deleted successfully",
            deleted_count: count,
        });
    } catch (error) {
        console.error("Error deleting all products:", error);
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Cannot delete all products because they are referenced in orders or cart items",
            });
        }
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

module.exports = {
    getAllProducts,
    getProductById,
    createProduct,
    updateProduct,
    toggleProductStatus,
    deleteProduct,
    deleteAllProducts,
};
