require("dotenv").config();
const bcrypt = require("bcryptjs");
const { sequelize, User } = require("./model");

const TEST_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@weavenest.com").trim().toLowerCase();
const TEST_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Admin@123";
const TEST_ADMIN_NAME = process.env.ADMIN_NAME || "WeaveNest Test Admin";

async function seedAdmin() {
  try {
    await sequelize.authenticate();

    const password_hash = await bcrypt.hash(TEST_ADMIN_PASSWORD, 10);
    const existing = await User.findOne({ where: { email: TEST_ADMIN_EMAIL } });

    if (existing) {
      await existing.update({
        full_name: existing.full_name || TEST_ADMIN_NAME,
        password_hash,
        role: "admin",
        is_active: true,
        is_email_verified: true,
      });
      console.log(`Updated existing test admin user: ${TEST_ADMIN_EMAIL} (id=${existing.user_id})`);
    } else {
      const created = await User.create({
        full_name: TEST_ADMIN_NAME,
        email: TEST_ADMIN_EMAIL,
        password_hash,
        role: "admin",
        is_active: true,
        is_email_verified: true,
      });
      console.log(`Created test admin user: ${TEST_ADMIN_EMAIL} (id=${created.user_id})`);
    }
  } catch (error) {
    console.error("Admin seed failed:", error.message || error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedAdmin();
