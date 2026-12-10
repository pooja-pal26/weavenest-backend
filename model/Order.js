const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Order = sequelize.define(
  "Order",
  {
    order_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: "users",
        key: "user_id",
      },
    },
    order_number: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    order_status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "pending",
    },
    payment_status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "pending",
    },
    subtotal: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    discount_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },
    shipping_charge: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },
    total_amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    shipping_address: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    shipping_address_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: "addresses",
        key: "address_id",
      },
    },
    shipping_latitude: {
      type: DataTypes.DECIMAL(10, 7),
      allowNull: true,
    },
    shipping_longitude: {
      type: DataTypes.DECIMAL(10, 7),
      allowNull: true,
    },
    billing_address: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    payment_method: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    razorpay_order_id: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    razorpay_payment_id: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    razorpay_signature: {
      type: DataTypes.STRING(200),
      allowNull: true,
    },
    paid_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    payment_details: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    courier_partner: {
      type: DataTypes.STRING(80),
      allowNull: true,
      defaultValue: "WeaveNest Express",
    },
    tracking_number: {
      type: DataTypes.STRING(80),
      allowNull: true,
    },
    current_location: {
      type: DataTypes.STRING(160),
      allowNull: true,
    },
    estimated_delivery: {
      type: DataTypes.STRING(60),
      allowNull: true,
    },
    tracking_history: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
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
    tableName: "orders",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

module.exports = Order;
