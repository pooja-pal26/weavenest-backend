const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Country = sequelize.define(
  "Country",
  {
    country_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    country_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
    },
    country_code: {
      type: DataTypes.STRING(3),
      allowNull: true,
      unique: true,
    },
    phone_code: {
      type: DataTypes.STRING(10),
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
    tableName: "countries",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  }
);

module.exports = Country;
