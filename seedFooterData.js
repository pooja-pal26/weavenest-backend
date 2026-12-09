require("dotenv").config();
const { sequelize, FooterConfig, NewsletterSubscriber } = require("./model");

const DEFAULT_FOOTER_CONFIG = {
  logoUrl: "/uploads/brand/weavenest-logo.png",
  logoAlt: "WeaveNest — The tradition of threads",
  tagline: "Timeless Indian wear,\ncrafted for today's you.",
  linkColumns: [
    {
      heading: "Customer Care",
      order: 1,
      links: [
        { label: "Shipping & Delivery", route: "/shipping", isActive: true },
        { label: "Returns & Exchange", route: "/returns", isActive: true },
        { label: "FAQs", route: "/faqs", isActive: true },
        { label: "Contact Us", route: "/contact", isActive: true },
      ],
    },
    {
      heading: "About Us",
      order: 2,
      links: [
        { label: "Our Story", route: "/our-story", isActive: true },
        { label: "Our Craft", route: "/our-craft", isActive: true },
        { label: "Blog", route: "/blog", isActive: true },
      ],
    },
  ],
  newsletterHeading: "Join our family",
  newsletterPlaceholder: "Enter your email address",
  newsletterSuccessText: "Thank you for joining us",
  shippingNote: "Free shipping on orders over ₹1,999",
  socialLinks: [
    {
      platform: "instagram",
      label: "Instagram",
      url: "#instagram",
      toastMessage: "Follow @theweavenest on Instagram",
      isActive: true,
    },
    {
      platform: "youtube",
      label: "YouTube",
      url: "#youtube",
      toastMessage: "Watch our craft stories on YouTube",
      isActive: true,
    },
    {
      platform: "pinterest",
      label: "Pinterest",
      url: "#pinterest",
      toastMessage: "Explore festive lookbooks on Pinterest",
      isActive: true,
    },
    {
      platform: "facebook",
      label: "Facebook",
      url: "#facebook",
      toastMessage: "Connect with The Weavenest on Facebook",
      isActive: true,
    },
    {
      platform: "linkedin",
      label: "LinkedIn",
      url: "#linkedin",
      toastMessage: "The Weavenest on LinkedIn",
      isActive: true,
    },
  ],
  copyrightText: "© 2026 The Weavenest. All rights reserved.",
  legalLinks: [
    { label: "Privacy Policy", route: "/privacy-policy", isActive: true },
    { label: "Terms & Conditions", route: "/terms", isActive: true },
  ],
  isActive: true,
};

async function seedFooterData() {
  try {
    await sequelize.authenticate();
    await FooterConfig.sync({ alter: true });
    await NewsletterSubscriber.sync({ alter: true });

    const existingCount = await FooterConfig.count();
    if (existingCount === 0) {
      await FooterConfig.create(DEFAULT_FOOTER_CONFIG);
      console.log("Seeded default FooterConfig record successfully.");
    } else {
      console.log(`footer_configs already has ${existingCount} record(s); skipping seed.`);
    }
  } catch (error) {
    console.error("Footer seed failed:", error.message || error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedFooterData();
