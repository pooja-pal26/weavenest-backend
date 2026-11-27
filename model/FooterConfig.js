const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const FooterConfig = sequelize.define(
  "FooterConfig",
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    logoUrl: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    logoAlt: {
      type: DataTypes.STRING(180),
      allowNull: false,
      defaultValue: "WeaveNest — The tradition of threads",
    },
    tagline: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    linkColumns: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    newsletterHeading: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: "Join our family",
    },
    newsletterPlaceholder: {
      type: DataTypes.STRING(160),
      allowNull: false,
      defaultValue: "Enter your email address",
    },
    newsletterSuccessText: {
      type: DataTypes.STRING(160),
      allowNull: false,
      defaultValue: "Thank you for joining us",
    },
    shippingNote: {
      type: DataTypes.STRING(200),
      allowNull: false,
      defaultValue: "Free shipping on orders over ₹1,999",
    },
    socialLinks: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    copyrightText: {
      type: DataTypes.STRING(200),
      allowNull: false,
      defaultValue: "© 2026 The Weavenest. All rights reserved.",
    },
    legalLinks: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "footer_configs",
    timestamps: true,
  }
);

module.exports = FooterConfig;
