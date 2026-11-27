const { Sequelize } = require("sequelize");
require("dotenv").config();

// Initialize Sequelize instance with PostgreSQL configuration
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    dialect: "postgres",
    logging: process.env.NODE_ENV === "development" ? console.log : false,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      underscored: false,
      freezeTableName: true,
    },
  }
);

// Connection test helper
const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log("Sequelize connection to PostgreSQL established successfully.");
  } catch (error) {
    console.error("Unable to connect to the database via Sequelize:", error.message);
  }
};

module.exports = sequelize;
module.exports.testConnection = testConnection;
