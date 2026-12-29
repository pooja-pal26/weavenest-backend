const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const EventMedia = sequelize.define(
  "EventMedia",
  {
    media_id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    event_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: {
        model: "events",
        key: "event_id",
      },
    },
    media_type: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: "image",
      validate: {
        isIn: [["image", "video"]],
      },
    },
    media_url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    caption: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    display_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "event_media",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: false,
  }
);

module.exports = EventMedia;
