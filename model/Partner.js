const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Partner = sequelize.define(
  "Partner",
  {
    partner_id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(180),
      allowNull: false,
    },
    association_type: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: "Partner",
      validate: {
        isIn: [["Client", "Partner", "Collaborator"]],
      },
    },
    logo_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    website_url: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    is_published: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    display_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "partners",
    timestamps: false,
  }
);

module.exports = Partner;
