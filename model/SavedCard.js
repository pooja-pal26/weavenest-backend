const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SavedCard = sequelize.define(
  "SavedCard",
  {
    card_id: {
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
    last4: {
      type: DataTypes.STRING(4),
      allowNull: false,
    },
    masked_number: {
      type: DataTypes.STRING(32),
      allowNull: false,
    },
    network: {
      type: DataTypes.STRING(30),
      allowNull: false,
      defaultValue: "Card",
    },
    bank_name: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: "Saved Card",
    },
    holder_name: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    expiry: {
      type: DataTypes.STRING(10),
      allowNull: false,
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
    tableName: "saved_cards",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

module.exports = SavedCard;
