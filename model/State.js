const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const State = sequelize.define(
  "State",
  {
    state_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    country_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: "countries",
        key: "country_id",
      },
    },
    state_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    state_code: {
      type: DataTypes.STRING(20),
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
    tableName: "states",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
    indexes: [
      {
        unique: true,
        fields: ["country_id", "state_name"],
      },
    ],
  }
);

module.exports = State;
