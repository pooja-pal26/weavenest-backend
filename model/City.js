const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const City = sequelize.define(
  "City",
  {
    city_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    state_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: "states",
        key: "state_id",
      },
    },
    city_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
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
    tableName: "cities",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
    indexes: [
      {
        unique: true,
        fields: ["state_id", "city_name"],
      },
    ],
  }
);

module.exports = City;
