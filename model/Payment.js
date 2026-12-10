const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Payment = sequelize.define(
  "Payment",
  {
    payment_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    order_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: "orders",
        key: "order_id",
      },
      onDelete: "SET NULL",
    },
    user_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: "users",
        key: "user_id",
      },
      onDelete: "SET NULL",
    },
    gateway: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "razorpay",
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
    payment_method: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    gateway_method: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },
    amount_paise: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    currency: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: "INR",
    },
    status: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "created",
    },
    vpa: {
      type: DataTypes.STRING(120),
      allowNull: true,
    },
    bank: {
      type: DataTypes.STRING(80),
      allowNull: true,
    },
    wallet: {
      type: DataTypes.STRING(80),
      allowNull: true,
    },
    card_network: {
      type: DataTypes.STRING(40),
      allowNull: true,
    },
    card_last4: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    acquirer_rrn: {
      type: DataTypes.STRING(120),
      allowNull: true,
    },
    payer_email: {
      type: DataTypes.STRING(160),
      allowNull: true,
    },
    payer_contact: {
      type: DataTypes.STRING(40),
      allowNull: true,
    },
    gateway_fee: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    gateway_tax: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    error_code: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    error_description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    gateway_response: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    paid_at: {
      type: DataTypes.DATE,
      allowNull: true,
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
    tableName: "payments",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
    indexes: [
      { fields: ["order_id"] },
      { fields: ["razorpay_order_id"] },
      { fields: ["razorpay_payment_id"] },
    ],
  }
);

module.exports = Payment;
