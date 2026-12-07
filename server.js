const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const pool = require("./config/db");
const sequelize = require("./config/database");

// ==========================================
// Individual Route Imports (One by One)
// ==========================================
const authRoutes = require("./routes/authRoutes");
const accountRoutes = require("./routes/accountRoutes");
const userRoutes = require("./routes/userRoutes");
const addressRoutes = require("./routes/addressRoutes");
const countryRoutes = require("./routes/countryRoutes");
const stateRoutes = require("./routes/stateRoutes");
const cityRoutes = require("./routes/cityRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const brandRoutes = require("./routes/brandRoutes");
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
const blogRoutes = require("./routes/blogRoutes");
const uploadRoutes = require("./routes/uploadRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Home API
app.get("/", (req, res) => {
  res.send("WeaveNest Backend is Running!");
});

// Database Test API
app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS current_time");
    res.status(200).json({
      message: "PostgreSQL Connected Successfully!",
      time: result.rows[0].current_time,
    });
  } catch (error) {
    res.status(500).json({
      message: "Database connection failed",
    });
  }
});

// ==========================================
// Mount Individual APIs (One by One)
// ==========================================

// 0. Authentication (Register, Login, Me)
app.use("/api/auth", authRoutes);

// 0.1 Customer Account (Profile, Overview, Orders, Saved UPI, Saved Cards)
app.use("/api/account", accountRoutes);

// 1. Users & Addresses
app.use("/api/users", userRoutes);
app.use("/api/addresses", addressRoutes);

// 2. Locations (Countries, States, Cities)
app.use("/api/countries", countryRoutes);
app.use("/api/states", stateRoutes);
app.use("/api/cities", cityRoutes);

// 3. Catalog (Categories, Brands, Products, Colors, Sizes, Images, Variants)
app.use("/api/categories", categoryRoutes);
app.use("/api/brands", brandRoutes);
app.use("/api/products", productRoutes);
app.use("/api/colors", colorRoutes);
app.use("/api/sizes", sizeRoutes);
app.use("/api", productImageRoutes);
app.use("/api", productVariantRoutes);

// 4. Commerce (Cart, Wishlist, Orders, Checkout)
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/checkout", checkoutRoutes);

// 5. Content (Reviews, Banners, Home Sliders, Occasions, Footer, Newsletter, Blogs)
app.use("/api/reviews", reviewRoutes);
app.use("/api/banners", bannerRoutes);
app.use("/api/home-sliders", homeSliderRoutes);
app.use("/api/occasions", occasionRoutes);
app.use("/api/footer", footerRoutes);
app.use("/api/site-config", siteConfigRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/blogs", blogRoutes);

// 6. File Uploads (Images)
app.use("/api/upload", uploadRoutes);

// Start Server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
