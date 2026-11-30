require("dotenv").config();
const { sequelize, CheckoutConfig } = require("./model");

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
      await sequelize.query(`
        ALTER TABLE addresses
          ALTER COLUMN country_id DROP NOT NULL,
          ALTER COLUMN state_id DROP NOT NULL,
          ALTER COLUMN city_id DROP NOT NULL;
      `).catch(() => {});

      const existingCfg = await CheckoutConfig.findOne({ where: { is_active: true } });
      const defaultAddressTypes = [
        { code: "HOME", short_label: "HOME", label: "Home (All day delivery)", is_active: true },
        { code: "WORK", short_label: "WORK", label: "Work (10 AM - 5 PM)", is_active: true },
        { code: "OTHER", short_label: "OTHER", label: "Other (Relative / Friend / Studio)", is_active: true },
      ];
      if (!existingCfg) {
        await CheckoutConfig.create({
          checkout_title: "Checkout",
          currency_code: "INR",
          currency_symbol: "₹",
          free_shipping_threshold: 1999,
          standard_shipping_fee: 120,
          secure_payment_note: "100% Secure Encrypted Payments",
          payment_methods: [
            { id: "upi", code: "UPI", label: "UPI / QR", description: "Pay via any UPI app", is_active: true },
            { id: "cards", code: "CARD", label: "Cards (Credit / Debit)", description: "Visa, Mastercard, RuPay", is_active: true },
            { id: "netbanking", code: "NETBANKING", label: "Net Banking", description: "All major Indian banks", is_active: true },
            { id: "cod", code: "COD", label: "Cash on Delivery", description: "Pay when your weave arrives", is_active: true },
          ],
          address_types: defaultAddressTypes,
          is_active: true,
        });
        console.log("Seeded initial checkout_configs row in PostgreSQL.");
      } else {
        const types = Array.isArray(existingCfg.address_types) ? existingCfg.address_types : [];
        if (!types.some((t) => String(t.code).toUpperCase() === "OTHER")) {
          await existingCfg.update({ address_types: defaultAddressTypes });
          console.log("Updated checkout_configs address_types to include Home, Work, Other.");
        }
      }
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
