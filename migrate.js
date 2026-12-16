require("dotenv").config();
const { sequelize, CheckoutConfig, Order, Payment, User } = require("./model");

const isProduction = process.env.NODE_ENV === "production";

/**
 * WeaveNest Database Migration Script
 *
 * Non-destructive default:
 *   Creates missing tables if they do not exist (sequelize.sync() WITHOUT alter/force),
 *   applies idempotent additive column guards, and initializes CheckoutConfig if empty.
 *
 * Production guard:
 *   --force and --alter are strictly blocked when NODE_ENV=production.
 */
const runMigration = async () => {
  const args = process.argv.slice(2);
  const isForce = args.includes("--force");
  const isAlter = args.includes("--alter");

  if (isProduction && (isForce || isAlter)) {
    console.error("ABORTED: Destructive or alter migrations (--force / --alter) are disabled in NODE_ENV=production.");
    process.exit(1);
  }

  const modeLabel = isForce
    ? "FORCE (Development Only - Drop & Recreate Tables)"
    : isAlter
    ? "ALTER (Development Only)"
    : "SAFE (Create Missing Tables & Idempotent Additive Checks Only)";

  console.log("==================================================");
  console.log("        WeaveNest Database Migration Tool         ");
  console.log("==================================================");
  console.log(`Environment:  ${process.env.NODE_ENV || "development"}`);
  console.log(`Database:     ${process.env.DB_NAME}`);
  console.log(`Host:         ${process.env.DB_HOST || "127.0.0.1"}:${process.env.DB_PORT || 5432}`);
  console.log(`User:         ${process.env.DB_USER}`);
  console.log(`Mode:         ${modeLabel}`);
  console.log("--------------------------------------------------");

  try {
    console.log("Testing database connection...");
    await sequelize.authenticate();
    console.log("Database connection established successfully.\n");

    if (isForce) {
      console.log("Dropping and recreating all tables (development only)...");
      await sequelize.sync({ force: true });
    } else if (isAlter) {
      console.log("Synchronizing schema changes with alter: true (development only)...");
      await sequelize.sync({ alter: true });
    } else {
      console.log("Creating missing tables non-destructively (CREATE TABLE IF NOT EXISTS)...");
      await sequelize.sync();
    }

    // Safe idempotent column & schema guards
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
      console.log("Initialized default checkout_configs row in PostgreSQL.");
    } else {
      const types = Array.isArray(existingCfg.address_types) ? existingCfg.address_types : [];
      if (!types.some((t) => String(t.code).toUpperCase() === "OTHER")) {
        await existingCfg.update({ address_types: defaultAddressTypes });
        console.log("Updated checkout_configs address_types to include Home, Work, Other.");
      }
    }

    // Idempotent payment backfill for historical orders lacking payment rows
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
      console.log(`Backfilled ${backfilledCount} historical orders into payments table.`);
    }

    const modelNames = Object.keys(sequelize.models);
    console.log(`\nVerified ${modelNames.length} Sequelize models:`);
    modelNames.forEach((name, index) => {
      console.log(`  ${index + 1}. ${name} -> ${sequelize.models[name].tableName}`);
    });

    console.log("\n==================================================");
    console.log("         Database Migration Completed!            ");
    console.log("==================================================");
    process.exit(0);
  } catch (error) {
    console.error("\nMigration failed:", error.message || error);
    if (error.original) {
      console.error("Database error code:", error.original.code);
    }
    console.log("==================================================");
    process.exit(1);
  } finally {
    await sequelize.close();
  }
};

runMigration();
