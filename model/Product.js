const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Product = sequelize.define(
  "Product",
  {
    product_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    category_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: "categories",
        key: "category_id",
      },
    },
    brand_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: "brands",
        key: "brand_id",
      },
    },
    product_name: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        notNull: { msg: "Product name is required" },
        notEmpty: { msg: "Product name cannot be empty" },
      },
    },
    subtitle: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notNull: { msg: "Description is required" },
        notEmpty: { msg: "Description cannot be empty" },
      },
    },
    badge: {
      type: DataTypes.STRING(80),
      allowNull: true,
    },
    product_type: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: "saree",
      validate: {
        notNull: { msg: "Product type is required" },
        notEmpty: { msg: "Product type cannot be empty" },
      },
    },
    collection_group: {
      type: DataTypes.STRING(80),
      allowNull: true,
    },
    fabric: {
      type: DataTypes.STRING(80),
      allowNull: false,
      validate: {
        notNull: { msg: "Fabric is required" },
        notEmpty: { msg: "Fabric cannot be empty" },
      },
    },
    color: {
      type: DataTypes.STRING(60),
      allowNull: false,
      validate: {
        notNull: { msg: "Color is required" },
        notEmpty: { msg: "Color cannot be empty" },
      },
    },
    occasions: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: [],
      validate: {
        isArrayValue(value) {
          if (!Array.isArray(value)) {
            throw new Error("Occasions must be an array");
          }
        },
      },
    },
    weave: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        notNull: { msg: "Weave is required" },
        notEmpty: { msg: "Weave cannot be empty" },
      },
    },
    length: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        notNull: { msg: "Length is required" },
        notEmpty: { msg: "Length cannot be empty" },
      },
    },
    care: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notNull: { msg: "Care instructions are required" },
        notEmpty: { msg: "Care instructions cannot be empty" },
      },
    },
    options_label: {
      type: DataTypes.STRING(80),
      allowNull: true,
    },
    options: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: false,
      defaultValue: [],
      validate: {
        isArrayValue(value) {
          if (!Array.isArray(value)) {
            throw new Error("Options must be an array");
          }
        },
      },
    },
    rating: {
      type: DataTypes.DECIMAL(2, 1),
      allowNull: false,
      defaultValue: 4.8,
      validate: {
        min: { args: [0], msg: "Rating cannot be negative" },
        max: { args: [5], msg: "Rating cannot exceed 5" },
      },
    },
    review_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 24,
      validate: {
        min: { args: [0], msg: "Review count cannot be negative" },
      },
    },
    is_featured: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    featured_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    sku: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      validate: {
        notNull: { msg: "SKU is required" },
        notEmpty: { msg: "SKU cannot be empty" },
      },
    },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        notNull: { msg: "Price is required" },
        min: { args: [0], msg: "Price cannot be negative" },
      },
    },
    discount_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
      validate: {
        min: { args: [0], msg: "Discount price cannot be negative" },
      },
    },
    stock_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: { args: [0], msg: "Stock quantity cannot be negative" },
      },
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "products",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
    validate: {
      discountLessThanOrEqualPrice() {
        if (
          this.discount_price !== null &&
          this.discount_price !== undefined &&
          this.discount_price !== "" &&
          Number(this.discount_price) > Number(this.price)
        ) {
          throw new Error("Discount price cannot exceed regular price");
        }
      },
    },
  }
);

module.exports = Product;
