const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Color = sequelize.define(
  "Color",
  {
    color_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    color_name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    color_code: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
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
  },
  {
    tableName: "colors",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  }
);

module.exports = Color;
