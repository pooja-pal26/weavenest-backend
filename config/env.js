const isProduction = process.env.NODE_ENV === "production";

const DEV_FALLBACK_JWT_SECRET = "weavenest_dev_only_jwt_secret_change_in_production";
const INSECURE_JWT_PLACEHOLDERS = new Set([
  "",
  "your_jwt_secret",
  "replace_with_a_64_char_random_hex_secret",
  "weavenest_super_secret_jwt_key_2026_production",
  "changeme",
  "secret",
]);

function getJwtSecret() {
  const configured = String(process.env.JWT_SECRET || "").trim();
  if (isProduction) {
    if (!configured || INSECURE_JWT_PLACEHOLDERS.has(configured) || configured.length < 32) {
      throw new Error(
        "FATAL: JWT_SECRET must be configured in production and must be at least 32 characters long."
      );
    }
    return configured;
  }
  return configured || DEV_FALLBACK_JWT_SECRET;
}

function getUploadDir() {
  const path = require("path");
  return path.resolve(
    process.env.UPLOAD_DIR || path.join(__dirname, "..", "uploads")
  );
}

function parseCorsOrigins() {
  const raw = String(process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || "").trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function getRazorpayCredentials() {
  const isProd = String(process.env.NODE_ENV || "").trim().toLowerCase() === "production";
  const keyId = isProd
    ? process.env.RAZORPAY_LIVE_KEY_ID || process.env.RAZOR_LIVE_KEY_ID || process.env.RAZORPAY_KEY_ID || process.env.RAZOR_KEY || ""
    : process.env.RAZORPAY_TEST_KEY_ID || process.env.RAZOR_TEST_KEY_ID || process.env.RAZORPAY_KEY_ID || process.env.RAZOR_KEY || "";
  const keySecret = isProd
    ? process.env.RAZORPAY_LIVE_KEY_SECRET || process.env.RAZOR_LIVE_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET || process.env.RAZOR_SECRET || ""
    : process.env.RAZORPAY_TEST_KEY_SECRET || process.env.RAZOR_TEST_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET || process.env.RAZOR_SECRET || "";

  return {
    keyId: String(keyId).trim(),
    keySecret: String(keySecret).trim(),
    mode: isProd ? "live" : "test",
  };
}

function validateProductionEnv() {
  if (!isProduction) return;

  const missing = ["DB_HOST", "DB_NAME", "DB_USER", "DB_PASSWORD", "JWT_SECRET"].filter(
    (key) => !String(process.env[key] || "").trim()
  );

  if (missing.length > 0) {
    throw new Error(
      `FATAL: Missing required production environment variables: ${missing.join(", ")}`
    );
  }

  // Validates secret strength and rejects dev/sample placeholders
  getJwtSecret();

  const { keyId, keySecret } = getRazorpayCredentials();
  if (!keyId || !keySecret) {
    console.warn("[STARTUP WARN]: Razorpay live keys are not set; online Razorpay checkout will return 500 until configured.");
  }

  if (parseCorsOrigins().length === 0) {
    console.warn("[STARTUP WARN]: CORS_ORIGINS is empty; browser cross-origin requests will be rejected (same-origin via Nginx still works).");
  }
}

module.exports = {
  isProduction,
  getJwtSecret,
  getUploadDir,
  getRazorpayCredentials,
  parseCorsOrigins,
  validateProductionEnv,
};
