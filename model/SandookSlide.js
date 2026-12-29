const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SandookSlide = sequelize.define(
  "SandookSlide",
  {
    slide_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    heading: {
      type: DataTypes.STRING(220),
      allowNull: false,
    },
    subtitle: {
      type: DataTypes.STRING(280),
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    image_url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    cta_text: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    cta_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    is_published: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    display_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "sandook_slides",
    timestamps: false,
  }
);

module.exports = SandookSlide;
