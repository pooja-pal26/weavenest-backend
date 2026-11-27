const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const HomeSlider = sequelize.define(
  "HomeSlider",
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(150),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    mediaType: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "image",
      validate: {
        isIn: [["image", "video"]],
      },
    },
    mediaUrl: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    thumbnailUrl: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: "home_sliders",
    timestamps: true,
    indexes: [
      {
        fields: ["isActive", "order"],
      },
    ],
  }
);

module.exports = HomeSlider;
