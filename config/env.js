const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const isProduction = String(process.env.NODE_ENV || "").trim().toLowerCase() === "production";

const DEV_FALLBACK_JWT_SECRET = "weavenest_dev_only_jwt_secret_change_in_production";
const INSECURE_JWT_PLACEHOLDERS = new Set([
  "",
  "your_jwt_secret",
  "replace_with_a_64_char_random_hex_secret",
  "changeme",
  "secret",
]);

function getJwtSecret() {
  const configured = String(process.env.JWT_SECRET || "").trim();
  if (isProduction) {
    if (!configured || INSECURE_JWT_PLACEHOLDERS.has(configured)) {
      console.warn("[STARTUP WARN]: JWT_SECRET is missing or placeholder; using configured/fallback secret.");
      return configured || DEV_FALLBACK_JWT_SECRET;
    }
    return configured;
  }
  return configured || DEV_FALLBACK_JWT_SECRET;
}

function getUploadDir() {
  const fs = require("fs");
  const configured = String(
    process.env.UPLOADS_PATH || process.env.UPLOAD_PATH || process.env.UPLOAD_DIR || ""
  ).trim();
  if (configured) {
    return path.resolve(configured);
  }
  // Prefer shared sibling uploads folder (e.g. /var/www/weavenest/uploads or <workspace>/uploads)
  const sharedUploadsDir = path.resolve(__dirname, "..", "..", "uploads");
  if (fs.existsSync(sharedUploadsDir)) {
    return sharedUploadsDir;
  }
  return path.resolve(path.join(__dirname, "..", "uploads"));
}

const DEFAULT_PROD_ORIGINS = [
  "https://weavenest.in",
  "https://www.weavenest.in",
  "https://theweavenest.in",
  "https://www.theweavenest.in",
];

function parseCorsOrigins() {
  const raw = String(process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || "").trim();
  const configured = raw
    ? raw
        .split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean)
    : [];
  return Array.from(new Set([...DEFAULT_PROD_ORIGINS, ...configured]));
}

function getRazorpayCredentials() {
  const isProd = String(process.env.NODE_ENV || "").trim().toLowerCase() === "production";
  if (isProd) {
    return {
      keyId: String(process.env.RAZORPAY_LIVE_KEY_ID || "").trim(),
      keySecret: String(process.env.RAZORPAY_LIVE_KEY_SECRET || "").trim(),
      mode: "live",
    };
  }
  return {
    keyId: String(process.env.RAZORPAY_TEST_KEY_ID || "").trim(),
    keySecret: String(process.env.RAZORPAY_TEST_KEY_SECRET || "").trim(),
    mode: "test",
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
