const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Address = sequelize.define(
  "Address",
  {
    address_id: {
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
    full_name: {
      type: DataTypes.STRING(120),
      allowNull: true,
    },
    phone: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    country_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: "countries",
        key: "country_id",
      },
    },
    state_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: "states",
        key: "state_id",
      },
    },
    city_id: {
      type: DataTypes.BIGINT,
      allowNull: true,
      references: {
        model: "cities",
        key: "city_id",
      },
    },
    city_name: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    state_name: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },
    country_name: {
      type: DataTypes.STRING(100),
      allowNull: true,
      defaultValue: "India",
    },
    address_line1: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    address_line2: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    postal_code: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    address_type: {
      type: DataTypes.STRING(20),
      allowNull: true,
      defaultValue: "shipping",
    },
    address_label: {
      type: DataTypes.STRING(30),
      allowNull: true,
      defaultValue: "Home",
    },
    latitude: {
      type: DataTypes.DECIMAL(10, 7),
      allowNull: true,
    },
    longitude: {
      type: DataTypes.DECIMAL(10, 7),
      allowNull: true,
    },
    formatted_location: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    is_default: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "addresses",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  }
);

module.exports = Address;
