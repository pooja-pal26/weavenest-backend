require("dotenv").config();
const { sequelize, SiteConfig } = require("./model");

const DEFAULT_SITE_CONFIG = {
  announcementText: "Timeless weaves • Thoughtfully chosen",
  announcementActive: true,
  headerLogoUrl: "/uploads/brand/weavenest-logo.png",
  headerLogoAlt: "WeaveNest — The tradition of threads",
  navDropdowns: [
    {
      key: "Sarees",
      label: "Core Collections",
      defaultFilter: {
        category: "Sarees",
        title: "Sarees",
        subtitle: "Grace in every weave",
      },
      items: [
        {
          label: "All Sarees",
          filter: { category: "Sarees", title: "Sarees", subtitle: "Grace in every weave" },
          tag: "Explore",
        },
        {
          label: "Silk Sarees",
          filter: { category: "Silk Sarees", title: "Silk Sarees", subtitle: "Luminous heirloom weaves" },
          tag: "Best Seller",
        },
        {
          label: "Banarasi Zari Weaves",
          filter: { fabric: "Banarasi", title: "Banarasi Weaves", subtitle: "Handcrafted Varanasi brocades" },
          tag: "Heritage",
        },
        {
          label: "Soft Cotton & Mulmul",
          filter: { fabric: "Cotton", title: "Cotton Weaves", subtitle: "Breathable everyday grace" },
          tag: "Everyday",
        },
      ],
    },
    {
      key: "Suits & Sets",
      label: "Other Collections",
      defaultFilter: {
        category: "Suits & Sets",
        title: "Suits & Sets",
        subtitle: "Tailored heritage silhouettes",
      },
      items: [
        {
          label: "Apparels",
          tag: "Explore",
          children: [
            {
              label: "Embroidered Cord Sets",
              filter: { category: "Suits & Sets", occasion: "festive", title: "Embroidered Cord Sets", subtitle: "Delicate zari & resham needlework" },
              tag: "Festive",
            },
            {
              label: "Anarkali",
              filter: { category: "Suits & Sets", occasion: "wedding", title: "Anarkalis", subtitle: "Celebration-ready ensembles" },
              tag: "Occasion",
            },
          ],
        },
        {
          label: "Black Pottery",
          filter: { category: "Black Pottery", title: "Black Pottery", subtitle: "GI-tagged Nizamabad smoke-fired craft" },
          tag: "Craft",
        },
      ],
    },
  ],
  navLinks: [
    {
      label: "Festive Edit",
      type: "collection",
      filter: {
        occasion: "festive",
        title: "Festive Edit",
        subtitle: "Heirloom weaves crafted for celebrations",
      },
      showDividerBefore: false,
      mobileOnly: false,
    },
    {
      label: "New Arrivals",
      type: "collection",
      filter: {
        category: "All",
        title: "New Arrivals",
        subtitle: "Thoughtfully curated seasonal weaves",
      },
      showDividerBefore: true,
      mobileOnly: false,
    },
    {
      label: "Our Story",
      type: "route",
      route: "/our-story",
      showDividerBefore: false,
      mobileOnly: false,
    },
    {
      label: "Our Blog",
      type: "route",
      route: "/blog",
      showDividerBefore: false,
      mobileOnly: true,
    },
  ],
  searchPlaceholder: "Search Banarasi silk, cotton sarees, suit sets...",
  heritageQuote: "A little heritage in every thread.",
  heritageImageUrl: "/uploads/banners/heritage-fabric-banner.webp",
  heritageImageAlt: "Rich crimson and gold Banarasi brocade silk fabric folds",
  heritageActive: true,
  isActive: true,
};

async function seedSiteConfig() {
  try {
    await sequelize.authenticate();

    const existingCount = await SiteConfig.count();
    if (existingCount === 0) {
      await SiteConfig.create(DEFAULT_SITE_CONFIG);
      console.log("Seeded default SiteConfig record successfully.");
    } else {
      console.log(`site_configs already has ${existingCount} record(s); skipping seed.`);
    }
  } catch (error) {
    console.error("SiteConfig seed failed:", error.message || error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedSiteConfig();
