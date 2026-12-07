const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SavedUpi = sequelize.define(
  "SavedUpi",
  {
    upi_entry_id: {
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
    upi_id: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    provider: {
      type: DataTypes.STRING(60),
      allowNull: false,
      defaultValue: "BHIM / Bank UPI",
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
    updated_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "saved_upis",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
    indexes: [
      {
        unique: true,
        fields: ["user_id", "upi_id"],
      },
    ],
  }
);

module.exports = SavedUpi;
