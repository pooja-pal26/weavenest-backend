const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const {
  isProduction,
  getUploadDir,
  parseCorsOrigins,
  validateProductionEnv,
} = require("./config/env");

// Fail fast in production if required configuration or strong secrets are missing
validateProductionEnv();

const pool = require("./config/db");
const sequelize = require("./config/database");

// ==========================================
// Individual Route Imports
// ==========================================
const authRoutes = require("./routes/authRoutes");
const accountRoutes = require("./routes/accountRoutes");
const userRoutes = require("./routes/userRoutes");
const addressRoutes = require("./routes/addressRoutes");
const countryRoutes = require("./routes/countryRoutes");
const stateRoutes = require("./routes/stateRoutes");
const cityRoutes = require("./routes/cityRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const colorRoutes = require("./routes/colorRoutes");
const sizeRoutes = require("./routes/sizeRoutes");
const productImageRoutes = require("./routes/productImageRoutes");
const productVariantRoutes = require("./routes/productVariantRoutes");
const cartRoutes = require("./routes/cartRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const orderRoutes = require("./routes/orderRoutes");
const checkoutRoutes = require("./routes/checkoutRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const bannerRoutes = require("./routes/bannerRoutes");
const homeSliderRoutes = require("./routes/homeSliderRoutes");
const occasionRoutes = require("./routes/occasionRoutes");
const footerRoutes = require("./routes/footerRoutes");
const siteConfigRoutes = require("./routes/siteConfigRoutes");
const newsletterRoutes = require("./routes/newsletterRoutes");
const contactRoutes = require("./routes/contactRoutes");
const eventRoutes = require("./routes/eventRoutes");
const partnerRoutes = require("./routes/partnerRoutes");
const sandookRoutes = require("./routes/sandookRoutes");
const blogRoutes = require("./routes/blogRoutes");
const uploadRoutes = require("./routes/uploadRoutes");

const app = express();

// Trust single Nginx reverse proxy hop for accurate req.ip & req.protocol
app.disable("x-powered-by");
app.set("trust proxy", 1);

// Production CORS configuration
const allowedOrigins = new Set(parseCorsOrigins());
const hasExplicitCorsOrigins = Boolean(String(process.env.CORS_ORIGINS || process.env.CORS_ORIGIN || "").trim());
const corsOptions = {
  origin(origin, callback) {
    // Allow non-browser requests or same-origin Nginx requests without an Origin header
    if (!origin) return callback(null, true);

    const normalized = String(origin).trim().replace(/\/+$/, "");
    if ((!isProduction || !hasExplicitCorsOrigins) && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)) {
      return callback(null, true);
    }
    if (allowedOrigins.has(normalized)) {
      return callback(null, true);
    }

    const corsErr = new Error("Not allowed by CORS policy");
    corsErr.status = 403;
    return callback(corsErr);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-cart-session"],
};

app.use(cors(corsOptions));
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// Security headers middleware
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://*.tile.openstreetmap.org https:",
      "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://nominatim.openstreetmap.org",
      "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com",
      "media-src 'self' blob: https:",
      "object-src 'none'",
      "base-uri 'self'",
    ].join("; ")
  );
  if (isProduction || req.secure || req.headers["x-forwarded-proto"] === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  }
  next();
});

// Guarantee 5xx production responses never expose raw SQL/internal error strings or stack traces
if (isProduction) {
  app.use((req, res, next) => {
    const origJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 500 && body && typeof body === "object" && !Array.isArray(body)) {
        const sanitized = { ...body };
        delete sanitized.error;
        delete sanitized.stack;
        delete sanitized.detail;
        delete sanitized.details;
        return origJson(sanitized);
      }
      return origJson(body);
    };
    next();
  });
}

// Persistent static uploads directory (e.g. /var/www/weavenest/uploads in production)
const uploadDir = getUploadDir();
app.use(
  "/uploads",
  express.static(uploadDir, {
    index: false,
    dotfiles: "deny",
    maxAge: isProduction ? "7d" : 0,
  })
);

// Root status probe (direct loopback only)
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    service: "weavenest-backend",
    status: "running",
  });
});

// Lightweight production health-check endpoint (GET /api/health & GET /health)
const handleHealthCheck = async (req, res) => {
  try {
    await sequelize.authenticate();
    return res.status(200).json({
      success: true,
      status: "ok",
      database: "connected",
      uptime_seconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Health check database failure:", error.message);
    return res.status(503).json({
      success: false,
      status: "degraded",
      database: "unavailable",
      timestamp: new Date().toISOString(),
    });
  }
};

app.get("/api/health", handleHealthCheck);
app.get("/health", handleHealthCheck);

// SEO: robots.txt & dynamic sitemap.xml
app.get("/robots.txt", (req, res) => {
  res.type("text/plain").send(
    [
      "User-agent: *",
      "Allow: /",
      "Disallow: /admin",
      "Disallow: /checkout",
      "Disallow: /cart",
      "Disallow: /account",
      "Disallow: /login",
      "",
      "Sitemap: https://weavenest.in/sitemap.xml",
    ].join("\n")
  );
});

app.get("/sitemap.xml", async (req, res) => {
  try {
    const { Product } = require("./model");
    const products = await Product.findAll({
      where: { is_active: true },
      attributes: ["product_id", "product_name", "updated_at"],
      order: [["product_id", "ASC"]],
    });

    const base = "https://weavenest.in";
    const staticPaths = [
      { loc: "/", changefreq: "daily", priority: "1.0" },
      { loc: "/collections", changefreq: "daily", priority: "0.9" },
      { loc: "/our-story", changefreq: "monthly", priority: "0.7" },
      { loc: "/our-craft", changefreq: "monthly", priority: "0.7" },
      { loc: "/blog", changefreq: "weekly", priority: "0.7" },
      { loc: "/faqs", changefreq: "monthly", priority: "0.6" },
      { loc: "/shipping", changefreq: "monthly", priority: "0.5" },
      { loc: "/returns", changefreq: "monthly", priority: "0.5" },
      { loc: "/contact", changefreq: "monthly", priority: "0.6" },
      { loc: "/privacy-policy", changefreq: "yearly", priority: "0.4" },
      { loc: "/terms", changefreq: "yearly", priority: "0.4" },
    ];

    const toSlug = (name) =>
      String(name || "")
        .trim()
        .replace(/[^A-Za-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    const urlsXml = [
      ...staticPaths.map(
        (u) =>
          `  <url><loc>${base}${u.loc}</loc><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
      ),
      ...products.map((p) => {
        const slug = toSlug(p.product_name) || p.product_id;
        const lastmod = p.updated_at ? new Date(p.updated_at).toISOString().split("T")[0] : "";
        return `  <url><loc>${base}/product/${encodeURIComponent(slug)}</loc>${
          lastmod ? `<lastmod>${lastmod}</lastmod>` : ""
        }<changefreq>weekly</changefreq><priority>0.8</priority></url>`;
      }),
    ].join("\n");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>`;
    return res.type("application/xml").send(xml);
  } catch (error) {
    console.error("Sitemap generation error:", error.message);
    return res.status(500).type("text/plain").send("Failed to generate sitemap");
  }
});

// Database Test API
app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS current_time");
    return res.status(200).json({
      success: true,
      message: "PostgreSQL Connected Successfully!",
      time: result.rows[0].current_time,
    });
  } catch (error) {
    console.error("DB test endpoint error:", error.message);
    return res.status(503).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

// ==========================================
// Mount Individual APIs (/api prefix)
// ==========================================
app.use("/api/auth", authRoutes);
app.use("/api/account", accountRoutes);
app.use("/api/users", userRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/countries", countryRoutes);
app.use("/api/states", stateRoutes);
app.use("/api/cities", cityRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/colors", colorRoutes);
app.use("/api/sizes", sizeRoutes);
app.use("/api", productImageRoutes);
app.use("/api", productVariantRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/banners", bannerRoutes);
app.use("/api/home-sliders", homeSliderRoutes);
app.use("/api/occasions", occasionRoutes);
app.use("/api/footer", footerRoutes);
app.use("/api/site-config", siteConfigRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/partners", partnerRoutes);
app.use("/api/sandook-slides", sandookRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/upload", uploadRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Requested endpoint was not found",
  });
});

// Global Express error handler (handles Multer errors, JSON parse errors, CORS rejections, and 500s safely)
app.use((err, req, res, next) => {
  if (err && err.name === "MulterError") {
    const msg =
      err.code === "LIMIT_FILE_SIZE"
        ? "Uploaded file exceeds the 5 MB limit."
        : err.message || "File upload validation error.";
    return res.status(400).json({ success: false, message: msg });
  }

  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Malformed JSON request payload." });
  }

  const status = Number(err?.status || err?.statusCode || 500);
  console.error(`[API Error] ${req.method} ${req.originalUrl} -> ${status}:`, err?.message || err);
  if (!isProduction && err?.stack) {
    console.error(err.stack);
  }

  return res.status(status).json({
    success: false,
    message: status < 500 ? err.message : "Internal Server Error",
  });
});

// Start Server bound strictly to loopback (127.0.0.1) behind Nginx
const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, HOST, () => {
  console.log(
    `WeaveNest backend listening on http://${HOST}:${PORT} (env=${process.env.NODE_ENV || "development"})`
  );
});

const shutdown = async (signal) => {
  console.log(`${signal} received. Closing HTTP server and PostgreSQL connections...`);
  server.close(async () => {
    try {
      await sequelize.close();
      await pool.end();
    } catch (err) {
      console.error("Error during graceful shutdown:", err.message);
    }
    process.exit(0);
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
