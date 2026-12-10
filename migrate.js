require("dotenv").config();
const { sequelize, CheckoutConfig, Order, Payment, User } = require("./model");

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

      // Backfill existing orders (Cash on Delivery + Online) into payments table if missing
      const existingOrders = await Order.findAll({
        include: [
          { model: User, as: "user", attributes: ["email", "phone"] },
          { model: Payment, as: "payments", attributes: ["payment_id"], required: false },
        ],
        order: [["order_id", "ASC"]],
      });
      let backfilledCount = 0;
      for (const ord of existingOrders) {
        if (Array.isArray(ord.payments) && ord.payments.length > 0) continue;
        const isCod = /cod|cash\s*on\s*delivery/i.test(String(ord.payment_method || "cod"));
        const gateway = ord.razorpay_payment_id ? "razorpay" : isCod ? "cod" : "online";
        const gatewayMethod =
          ord.payment_details?.gateway_method ||
          (isCod ? "cash" : String(ord.payment_method || "online").toLowerCase().slice(0, 50));
        const mappedStatus =
          ord.payment_status === "paid"
            ? gateway === "razorpay"
              ? "captured"
              : "paid"
            : ord.payment_status || "pending";
        const resolvedPaidAt =
          ord.payment_status === "paid" ? ord.paid_at || ord.updated_at || ord.created_at : null;

        await Payment.create({
          order_id: ord.order_id,
          user_id: ord.user_id,
          gateway,
          razorpay_order_id: ord.razorpay_order_id || null,
          razorpay_payment_id: ord.razorpay_payment_id || null,
          razorpay_signature: ord.razorpay_signature || null,
          payment_method: ord.payment_method || (isCod ? "Cash on Delivery" : "Online"),
          gateway_method: gatewayMethod,
          amount: Number(ord.total_amount || 0),
          amount_paise: Math.round(Number(ord.total_amount || 0) * 100),
          currency: "INR",
          status: mappedStatus,
          payer_email: ord.user?.email || null,
          payer_contact: ord.user?.phone || null,
          paid_at: resolvedPaidAt,
          created_at: ord.created_at,
          updated_at: ord.updated_at || ord.created_at,
        });
        backfilledCount += 1;
      }
      if (backfilledCount > 0) {
        console.log(`Backfilled ${backfilledCount} existing orders (COD & Online) into payments table.`);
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
