const { Pool } = require("pg");
const sequelize = require("./database");
require("dotenv").config();

// PostgreSQL raw connection pool
const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Check database connection
pool.on("connect", () => {
  console.log("PostgreSQL Database Connected!");
});

pool.on("error", (err) => {
  console.error("Unexpected Database Error:", err.message);
});

// Attach sequelize to pool and export both for flexible importing
pool.sequelize = sequelize;

module.exports = pool;
module.exports.pool = pool;
module.exports.sequelize = sequelize;
