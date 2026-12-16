require("dotenv").config();
const { sequelize, HomeSlider } = require("./model");

const DEFAULT_SLIDES = [
  {
    title: "The Festive Campaign Film",
    description:
      "Discover beautiful sarees and timeless silhouettes made for moments worth keeping.",
    mediaType: "video",
    mediaUrl: "/uploads/home-sliders/home-short.mp4",
    thumbnailUrl: "/uploads/home-sliders/hero-saree-framed.webp",
    order: 1,
    isActive: true,
  },
  {
    title: "Firozi Meenakari Banarasi Silk",
    description:
      "Handwoven turquoise Banarasi drape with delicate meenakari florals and luminous zari border.",
    mediaType: "image",
    mediaUrl: "/uploads/home-sliders/slider-festive-showcase.webp",
    thumbnailUrl: "/uploads/home-sliders/slider-festive-showcase.webp",
    order: 2,
    isActive: true,
  },
  {
    title: "Deep Maroon Banarasi Silk",
    description:
      "Handwoven antique gold floral motifs woven on heritage pit looms for grand evening celebrations.",
    mediaType: "image",
    mediaUrl: "/uploads/home-sliders/slider-banarasi-maroon.webp",
    thumbnailUrl: "/uploads/home-sliders/slider-banarasi-maroon.webp",
    order: 3,
    isActive: true,
  },
  {
    title: "Emerald Kanjivaram Pure Silk",
    description:
      "Luminous jewel-toned silk anchored by classic temple zari borders that drape with regal grace.",
    mediaType: "image",
    mediaUrl: "/uploads/home-sliders/slider-kanjivaram-emerald.webp",
    thumbnailUrl: "/uploads/home-sliders/slider-kanjivaram-emerald.webp",
    order: 4,
    isActive: true,
  },
  {
    title: "Woven Thread by Thread",
    description:
      "Every motif takes days of patient handloom mastery, balancing zari lustre with feather-soft comfort.",
    mediaType: "image",
    mediaUrl: "/uploads/home-sliders/slider-varanasi-loom.webp",
    thumbnailUrl: "/uploads/home-sliders/slider-varanasi-loom.webp",
    order: 5,
    isActive: true,
  },
  {
    title: "The Keepsake Edit",
    description:
      "Ivory, dusty rose, and pure zari drapes thoughtfully boxed for weddings, milestones, and warm rituals.",
    mediaType: "image",
    mediaUrl: "/uploads/home-sliders/slider-heirloom-trousseau.webp",
    thumbnailUrl: "/uploads/home-sliders/slider-heirloom-trousseau.webp",
    order: 6,
    isActive: true,
  },
];

async function seedHomeSliders() {
  try {
    await sequelize.authenticate();

    const existingCount = await HomeSlider.count();
    if (existingCount === 0) {
      const created = await HomeSlider.bulkCreate(DEFAULT_SLIDES);
      console.log(`Seeded ${created.length} HomeSlider records successfully.`);
      return;
    }

    for (const def of DEFAULT_SLIDES) {
      const existing = await HomeSlider.findOne({
        where: { mediaUrl: def.mediaUrl },
      });
      if (existing) {
        await existing.update({
          title: def.title,
          description: def.description,
          mediaType: def.mediaType,
          thumbnailUrl: def.thumbnailUrl,
          order: def.order,
          isActive: true,
        });
      } else {
        await HomeSlider.create(def);
      }
    }
    console.log(`Synced all ${DEFAULT_SLIDES.length} HomeSlider records (home-short.mp4 at order 1).`);
  } catch (error) {
    console.error("HomeSlider seed failed:", error.message || error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedHomeSliders();
