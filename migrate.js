require("dotenv").config();
const { sequelize } = require("./model");

/**
 * WeaveNest Database Migration Script
 * 
 * Synchronizes Sequelize models with PostgreSQL.
 * CLI options:
 *   --alter  : Adjusts existing tables to match model schemas without dropping data (default).
 *   --force  : Drops existing tables and recreates them from scratch (WARNING: data loss).
 */
const runMigration = async () => {
  const args = process.argv.slice(2);
  const isForce = args.includes("--force");
  const isAlter = args.includes("--alter") || !isForce; // default to safe alter mode

  console.log("==================================================");
  console.log("        WeaveNest Database Migration Tool         ");
  console.log("==================================================");
  console.log(`Database:     ${process.env.DB_NAME}`);
  console.log(`Host:         ${process.env.DB_HOST}:${process.env.DB_PORT || 5432}`);
  console.log(`User:         ${process.env.DB_USER}`);
  console.log(`Mode:         ${isForce ? "FORCE (Drop & Recreate Tables)" : "ALTER (Safe Update Without Data Loss)"}`);
  console.log("--------------------------------------------------");

  try {
    console.log("Testing database connection...");
    await sequelize.authenticate();
    console.log("Database connection established successfully.\n");

    console.log("Running migrations (syncing models)...");
    
    // Sync models with database
    if (isForce) {
      console.log("Dropping and recreating all tables...");
      await sequelize.sync({ force: true });
    } else {
      console.log("Synchronizing schema changes (alter: true)...");
      await sequelize.sync({ alter: true });
    }

    // List all registered models
    const modelNames = Object.keys(sequelize.models);
    console.log(`\nSuccessfully migrated ${modelNames.length} models:`);
    modelNames.forEach((name, index) => {
      console.log(`  ${index + 1}. ${name} -> ${sequelize.models[name].tableName}`);
    });

    console.log("\n==================================================");
    console.log("         Database Migration Completed!            ");
    console.log("==================================================");
    process.exit(0);
  } catch (error) {
    console.error("\n Migration failed!");
    console.error("Error details:", error.message || error);
    if (error.original) {
      console.error("Database error code:", error.original.code);
      console.error("Database error detail:", error.original.detail);
    }
    console.log("==================================================");
    process.exit(1);
  } finally {
    await sequelize.close();
  }
};

runMigration();
