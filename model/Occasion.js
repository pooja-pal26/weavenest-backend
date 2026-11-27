const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Occasion = sequelize.define(
  "Occasion",
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    title: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    filterKey: {
      type: DataTypes.STRING(60),
      allowNull: false,
      unique: true,
    },
    subtitle: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    imageUrl: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    altText: {
      type: DataTypes.STRING(255),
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
    tableName: "occasions",
    timestamps: true,
    indexes: [
      {
        fields: ["isActive", "order"],
      },
    ],
  }
);

module.exports = Occasion;
