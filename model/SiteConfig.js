const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SiteConfig = sequelize.define(
  "SiteConfig",
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    announcementText: {
      type: DataTypes.STRING(220),
      allowNull: false,
      defaultValue: "Timeless weaves • Thoughtfully chosen",
    },
    announcementActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    headerLogoUrl: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    headerLogoAlt: {
      type: DataTypes.STRING(180),
      allowNull: false,
      defaultValue: "WeaveNest — The tradition of threads",
    },
    navDropdowns: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    navLinks: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    searchPlaceholder: {
      type: DataTypes.STRING(180),
      allowNull: false,
      defaultValue: "Search Banarasi silk, cotton sarees, suit sets...",
    },
    heritageQuote: {
      type: DataTypes.STRING(220),
      allowNull: false,
      defaultValue: "A little heritage in every thread.",
    },
    heritageImageUrl: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    heritageImageAlt: {
      type: DataTypes.STRING(220),
      allowNull: false,
      defaultValue: "Rich crimson and gold Banarasi brocade silk fabric folds",
    },
    heritageActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    faqs: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    privacyContent: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    termsContent: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    contactInfo: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {},
    },
    featuredCreations: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    shopByPrice: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: [],
    },
    testimonials: {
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
    tableName: "site_configs",
    timestamps: true,
  }
);

module.exports = SiteConfig;
