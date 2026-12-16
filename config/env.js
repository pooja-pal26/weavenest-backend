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

  if (!String(process.env.RAZOR_KEY || process.env.RAZORPAY_KEY_ID || "").trim() ||
      !String(process.env.RAZOR_SECRET || process.env.RAZORPAY_KEY_SECRET || "").trim()) {
    console.warn("[STARTUP WARN]: Razorpay keys are not set; online Razorpay checkout will return 500 until configured.");
  }

  if (parseCorsOrigins().length === 0) {
    console.warn("[STARTUP WARN]: CORS_ORIGINS is empty; browser cross-origin requests will be rejected (same-origin via Nginx still works).");
  }
}

module.exports = {
  isProduction,
  getJwtSecret,
  getUploadDir,
  parseCorsOrigins,
  validateProductionEnv,
};
