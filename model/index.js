const { Sequelize } = require("sequelize");
const sequelize = require("../config/database");

// Import all models (exact case-sensitive paths for Linux)
const User = require("./user");
const Country = require("./Country");
const State = require("./State");
const City = require("./City");
const Address = require("./address");
const Category = require("./Category");
const Product = require("./Product");
const Color = require("./Color");
const Size = require("./Size");
const ProductVariant = require("./ProductVariant");
const ProductImage = require("./ProductImage");
const Order = require("./Order");
const OrderItem = require("./OrderItem");
const Payment = require("./Payment");
const CartItem = require("./CartItem");
const Wishlist = require("./Wishlist");
const Review = require("./Review");
const Banner = require("./Banner");
const HomeSlider = require("./HomeSlider");
const Occasion = require("./Occasion");
const FooterConfig = require("./FooterConfig");
const SiteConfig = require("./SiteConfig");
const NewsletterSubscriber = require("./NewsletterSubscriber");
const Blog = require("./Blog");
const CheckoutConfig = require("./CheckoutConfig");
const SavedUpi = require("./SavedUpi");
const SavedCard = require("./SavedCard");
const Venue = require("./Venue");
const Event = require("./Event");
const EventMedia = require("./EventMedia");
const Partner = require("./Partner");
const SandookSlide = require("./SandookSlide");

// ==========================================
// Define Model Associations
// ==========================================

// --- User Associations ---
User.hasMany(Address, { foreignKey: "user_id", as: "addresses" });
Address.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(Order, { foreignKey: "user_id", as: "orders" });
Order.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(CartItem, { foreignKey: "user_id", as: "cartItems", onDelete: "CASCADE" });
CartItem.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(Wishlist, { foreignKey: "user_id", as: "wishlists" });
Wishlist.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(Review, { foreignKey: "user_id", as: "reviews" });
Review.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(Blog, { foreignKey: "author_id", as: "blogs" });
Blog.belongsTo(User, { foreignKey: "author_id", as: "author" });

User.hasMany(SavedUpi, { foreignKey: "user_id", as: "savedUpis", onDelete: "CASCADE" });
SavedUpi.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(SavedCard, { foreignKey: "user_id", as: "savedCards", onDelete: "CASCADE" });
SavedCard.belongsTo(User, { foreignKey: "user_id", as: "user" });

// --- Geographic Associations ---
Country.hasMany(State, { foreignKey: "country_id", as: "states" });
State.belongsTo(Country, { foreignKey: "country_id", as: "country" });

State.hasMany(City, { foreignKey: "state_id", as: "cities" });
City.belongsTo(State, { foreignKey: "state_id", as: "state" });

Country.hasMany(Address, { foreignKey: "country_id", as: "addresses" });
Address.belongsTo(Country, { foreignKey: "country_id", as: "country" });

State.hasMany(Address, { foreignKey: "state_id", as: "addresses" });
Address.belongsTo(State, { foreignKey: "state_id", as: "state" });

City.hasMany(Address, { foreignKey: "city_id", as: "addresses" });
Address.belongsTo(City, { foreignKey: "city_id", as: "city" });

// --- Catalog Associations ---
Category.hasMany(Product, { foreignKey: "category_id", as: "products" });
Product.belongsTo(Category, { foreignKey: "category_id", as: "category" });

Product.hasMany(ProductVariant, { foreignKey: "product_id", as: "variants" });
ProductVariant.belongsTo(Product, { foreignKey: "product_id", as: "product" });

Color.hasMany(ProductVariant, { foreignKey: "color_id", as: "variants" });
ProductVariant.belongsTo(Color, { foreignKey: "color_id", as: "color" });

Size.hasMany(ProductVariant, { foreignKey: "size_id", as: "variants" });
ProductVariant.belongsTo(Size, { foreignKey: "size_id", as: "size" });

Product.hasMany(ProductImage, { foreignKey: "product_id", as: "images", onDelete: "CASCADE" });
ProductImage.belongsTo(Product, { foreignKey: "product_id", as: "product" });

// --- Orders & Items Associations ---
Order.hasMany(OrderItem, { foreignKey: "order_id", as: "items", onDelete: "CASCADE" });
OrderItem.belongsTo(Order, { foreignKey: "order_id", as: "order" });

Order.hasMany(Payment, { foreignKey: "order_id", as: "payments", onDelete: "SET NULL" });
Payment.belongsTo(Order, { foreignKey: "order_id", as: "order" });

User.hasMany(Payment, { foreignKey: "user_id", as: "payments", onDelete: "SET NULL" });
Payment.belongsTo(User, { foreignKey: "user_id", as: "user" });

Address.hasMany(Order, { foreignKey: "shipping_address_id", as: "orders" });
Order.belongsTo(Address, { foreignKey: "shipping_address_id", as: "addressRecord" });

Product.hasMany(OrderItem, { foreignKey: "product_id", as: "orderItems" });
OrderItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });

// --- Cart, Wishlist & Reviews Associations ---
Product.hasMany(CartItem, { foreignKey: "product_id", as: "cartItems", onDelete: "CASCADE" });
CartItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });

Product.hasMany(Wishlist, { foreignKey: "product_id", as: "wishlists" });
Wishlist.belongsTo(Product, { foreignKey: "product_id", as: "product" });

Product.hasMany(Review, { foreignKey: "product_id", as: "reviews" });
Review.belongsTo(Product, { foreignKey: "product_id", as: "product" });

// --- Events, Venues & Gallery Media Associations ---
Venue.hasMany(Event, { foreignKey: "venue_id", as: "events", onDelete: "RESTRICT" });
Event.belongsTo(Venue, { foreignKey: "venue_id", as: "venue" });

Event.hasMany(EventMedia, { foreignKey: "event_id", as: "media", onDelete: "CASCADE" });
EventMedia.belongsTo(Event, { foreignKey: "event_id", as: "event" });

// Export all models and sequelize instance
module.exports = {
  sequelize,
  Sequelize,
  User,
  Country,
  State,
  City,
  Address,
  Category,
  Product,
  Color,
  Size,
  ProductVariant,
  ProductImage,
  Order,
  OrderItem,
  Payment,
  CartItem,
  Wishlist,
  Review,
  Banner,
  HomeSlider,
  Occasion,
  FooterConfig,
  SiteConfig,
  NewsletterSubscriber,
  Blog,
  CheckoutConfig,
  SavedUpi,
  SavedCard,
  Venue,
  Event,
  EventMedia,
  Partner,
  SandookSlide,
};


