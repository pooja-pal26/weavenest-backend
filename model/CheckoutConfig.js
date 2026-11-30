const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CheckoutConfig = sequelize.define(
  "CheckoutConfig",
  {
    config_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    checkout_title: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: "Checkout",
    },
    currency_code: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "INR",
    },
    currency_symbol: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "₹",
    },
    free_shipping_threshold: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 1999,
    },
    standard_shipping_fee: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 120,
    },
    payment_methods: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    address_types: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    secure_payment_note: {
      type: DataTypes.STRING(160),
      allowNull: false,
      defaultValue: "100% Secure Encrypted Payments",
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "checkout_configs",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

module.exports = CheckoutConfig;
