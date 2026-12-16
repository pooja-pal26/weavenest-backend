const { Sequelize } = require("sequelize");
require("dotenv").config();

const useSsl = String(process.env.DB_SSL || "").toLowerCase() === "true";

// Initialize Sequelize instance with PostgreSQL configuration tuned for 4 GB RAM host
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 5432,
    dialect: "postgres",
    logging: process.env.NODE_ENV === "development" && process.env.DB_LOGGING === "true" ? console.log : false,
    pool: {
      max: Number(process.env.DB_POOL_MAX) || 8,
      min: Number(process.env.DB_POOL_MIN) || 1,
      acquire: 30000,
      idle: 10000,
      evict: 10000,
    },
    ...(useSsl
      ? {
          dialectOptions: {
            ssl: {
              require: true,
              rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
            },
          },
        }
      : {}),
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
