const { Pool } = require("pg");
const sequelize = require("./database");
require("dotenv").config();

const useSsl = String(process.env.DB_SSL || "").toLowerCase() === "true";

// Bounded PostgreSQL raw connection pool for health/diagnostic probes
const pool = new Pool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: Number(process.env.DB_RAW_POOL_MAX) || 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 5000,
  ...(useSsl
    ? {
        ssl: {
          require: true,
          rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
        },
      }
    : {}),
});

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message);
});

// Attach sequelize to pool and export both for flexible importing
pool.sequelize = sequelize;

module.exports = pool;
module.exports.pool = pool;
module.exports.sequelize = sequelize;
