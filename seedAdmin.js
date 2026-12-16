require("dotenv").config();
const bcrypt = require("bcryptjs");
const { sequelize, User } = require("./model");

const isProduction = process.env.NODE_ENV === "production";
const updateExisting = String(process.env.ADMIN_UPDATE_EXISTING || "").toLowerCase() === "true";

async function seedAdmin() {
  try {
    const adminEmail = String(
      process.env.ADMIN_EMAIL || (isProduction ? "" : "admin@weavenest.com")
    )
      .trim()
      .toLowerCase();
    const adminPassword = String(
      process.env.ADMIN_PASSWORD || (isProduction ? "" : "Admin@123")
    );
    const adminName = String(process.env.ADMIN_NAME || "WeaveNest Administrator").trim();

    if (!adminEmail || !adminPassword) {
      throw new Error(
        "ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required in production."
      );
    }
    if (isProduction && adminPassword.length < 12) {
      throw new Error("ADMIN_PASSWORD must be at least 12 characters in production.");
    }

    await sequelize.authenticate();

    const password_hash = await bcrypt.hash(adminPassword, 10);
    const existing = await User.findOne({ where: { email: adminEmail } });

    if (existing) {
      if (updateExisting) {
        await existing.update({
          full_name: existing.full_name || adminName,
          password_hash,
          role: "admin",
          is_active: true,
          is_email_verified: true,
        });
        console.log(`Updated existing admin user: ${adminEmail} (id=${existing.user_id})`);
      } else {
        console.log(`Admin user ${adminEmail} already exists; skipping modification.`);
      }
    } else {
      const created = await User.create({
        full_name: adminName,
        email: adminEmail,
        password_hash,
        role: "admin",
        is_active: true,
        is_email_verified: true,
      });
      console.log(`Created admin user: ${adminEmail} (id=${created.user_id})`);
    }
  } catch (error) {
    console.error("Admin seed failed:", error.message || error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedAdmin();
