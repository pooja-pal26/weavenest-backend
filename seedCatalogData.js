require("dotenv").config();
const { sequelize, Occasion, Category, Brand, Product, ProductImage } = require("./model");

const DEFAULT_BRANDS = [
  {
    brand_name: "FabIndia Heritage",
    description: "Handcrafted ethnic luxury wear",
    logo_url: null,
    is_active: true,
  },
  {
    brand_name: "WeaveNest",
    description: "Handwoven Indian heritage sarees, suits, and artisan drapes crafted for timeless celebrations.",
    logo_url: "/uploads/brand/weavenest-logo.png",
    is_active: true,
  },
];

const DEFAULT_OCCASIONS = [
  {
    title: "Groom's Family",
    filterKey: "wedding",
    subtitle: "Heirloom weaves and regal embroidery crafted for grand celebrations.",
    imageUrl: "/uploads/occasions/occasion-wedding-guest.webp",
    altText: "Woman in deep crimson embroidered ethnic attire in a sunlit palace courtyard",
    order: 1,
    isActive: true,
  },
  {
    title: "Bride's Family",
    filterKey: "festive",
    subtitle: "Luminous golds, deep maroons, and joyful traditional weaves.",
    imageUrl: "/uploads/occasions/occasion-festive-classics.webp",
    altText: "Woman draped in a warm haldi-gold silk saree with zari border",
    order: 2,
    isActive: true,
  },
  {
    title: "Brother's Engagement",
    filterKey: "everyday",
    subtitle: "Breathable handloom cottons and effortless tailored silhouettes.",
    imageUrl: "/uploads/occasions/occasion-everyday-elegance.webp",
    altText: "Woman wearing a sage green embroidered chanderi kurta set",
    order: 3,
    isActive: true,
  },
  {
    title: "Our Diwali Gifts",
    filterKey: "gifting",
    subtitle: "Thoughtfully boxed weaves made for milestones and cherished memories.",
    imageUrl: "/uploads/occasions/occasion-gifting-edit.webp",
    altText: "Folded maroon zari silk saree presented inside a carved wooden keepsake box",
    order: 4,
    isActive: true,
  },
];

const DEFAULT_CATEGORIES = [
  {
    category_name: "Silk Sarees",
    description: "Luminous heirloom silk weaves",
    image_url: "/uploads/products/product-silk-saree.webp",
  },
  {
    category_name: "Sarees",
    description: "Handcrafted traditional drapes",
    image_url: "/uploads/products/product-banarasi-saree.webp",
  },
  {
    category_name: "Suits & Sets",
    description: "Tailored heritage silhouettes",
    image_url: "/uploads/products/product-chikankari-suit.webp",
  },
  {
    category_name: "Cotton",
    description: "Breathable everyday handloom weaves",
    image_url: "/uploads/products/product-cotton-pink-saree.webp",
  },
  {
    category_name: "Ethnic Wear",
    description: "Traditional sarees and ethnic clothing",
    image_url: "/uploads/products/product-embroidered-suit.webp",
  },
];

const DEFAULT_PRODUCTS = [
  {
    sku: "WN-SILK-001",
    categoryName: "Silk Sarees",
    product_name: "Silk Saree",
    subtitle: "Deep Wine Maroon & Antique Gold",
    price: 2499,
    rating: 4.9,
    review_count: 120,
    badge: "Best Seller",
    product_type: "saree",
    collection_group: "Sarees",
    fabric: "Silk",
    color: "Maroon",
    occasions: ["wedding", "festive", "gifting"],
    is_featured: true,
    featured_order: 1,
    weave: "Woven Zari Floral Buti & Temple Pallu",
    length: "5.5m Saree + 0.8m Unstitched Blouse Piece",
    care: "Dry clean only. Store folded in unbleached muslin away from direct sunlight.",
    options_label: "Drape Finish",
    options: ["With Unstitched Blouse", "With Fall & Pico Finish (+₹150)"],
    description:
      "A timeless maroon silk weave crafted for your most special moments. Finished with fine antique gold floral motifs and a rich temple zari border that catches warm evening light.",
    stock_quantity: 25,
    images: [
      { url: "/uploads/products/product-silk-saree.webp", alt: "Deep maroon silk saree with antique gold zari motifs", primary: true },
      { url: "/uploads/products/product-silk-saree-detail.webp", alt: "Close-up zari detail of maroon silk saree", primary: false },
    ],
  },
  {
    sku: "WN-BAN-002",
    categoryName: "Sarees",
    product_name: "Banarasi Saree",
    subtitle: "Royal Jamuni Purple & Gold",
    price: 3899,
    rating: 4.9,
    review_count: 94,
    badge: "Heirloom Edit",
    product_type: "saree",
    collection_group: "Sarees",
    fabric: "Banarasi",
    color: "Purple",
    occasions: ["wedding", "festive", "gifting"],
    is_featured: true,
    featured_order: 2,
    weave: "Kadwa-Inspired Gold Zari Brocade",
    length: "5.5m Saree + 0.85m Brocade Blouse Piece",
    care: "Dry clean recommended. Steam press lightly on the reverse side.",
    options_label: "Drape Finish",
    options: ["With Unstitched Blouse", "With Fall & Pico Finish (+₹150)"],
    description:
      "A luxurious Banarasi silk saree adorned with intricate zari work. Woven with classic symmetry, delicate gold butis, and an opulent heirloom pallu.",
    stock_quantity: 18,
    images: [
      { url: "/uploads/products/product-banarasi-saree.webp", alt: "Royal purple Banarasi silk saree with gold zari floral weave", primary: true },
      { url: "/uploads/products/product-banarasi-saree-detail.webp", alt: "Detailed pallu of royal purple Banarasi saree", primary: false },
    ],
  },
  {
    sku: "WN-SUIT-003",
    brandName: "FabIndia Heritage",
    categoryName: "Suits & Sets",
    product_name: "Embroidered Suit Set",
    subtitle: "Dusty Rose Blush 3-Piece Ensemble",
    price: 2199,
    rating: 4.8,
    review_count: 78,
    badge: "Curated",
    product_type: "suit",
    collection_group: "Suits & Sets",
    fabric: "Chanderi",
    color: "Dusty Rose",
    occasions: ["festive", "everyday", "wedding"],
    is_featured: true,
    featured_order: 3,
    weave: "Resham & Zari Thread Embroidery",
    length: "3-Piece Set: Kurta, Straight Palazzo & Organza Dupatta",
    care: "Dry clean or gentle cold hand wash inside out. Shade dry.",
    options_label: "Size",
    options: ["XS", "S", "M", "L", "XL"],
    description:
      "An understated dusty-rose kurta detailed with delicate tonal zari work along the neckline and hem, paired with tailored palazzo trousers and a gossamer embroidered dupatta.",
    stock_quantity: 22,
    images: [
      { url: "/uploads/products/product-embroidered-suit.webp", alt: "Dusty rose embroidered straight kurta suit set with dupatta", primary: true },
    ],
  },
  {
    sku: "WN-COT-004",
    categoryName: "Cotton",
    product_name: "Soft Cotton Saree",
    subtitle: "Warm Ivory & Coral Scalloped Border",
    price: 1799,
    rating: 4.8,
    review_count: 64,
    badge: "Everyday Grace",
    product_type: "saree",
    collection_group: "Sarees",
    fabric: "Cotton",
    color: "Ivory",
    occasions: ["everyday", "gifting"],
    is_featured: true,
    featured_order: 4,
    weave: "Botanical Block Print & Scalloped Coral Edging",
    length: "5.5m Saree + 0.8m Coral Blouse Piece",
    care: "Gentle cold hand wash separately with mild detergent.",
    options_label: "Drape Finish",
    options: ["With Unstitched Blouse", "With Fall & Pico Finish (+₹150)"],
    description:
      "Feather-light ivory cotton adorned with gentle botanical florals and a soft coral scalloped border—breathable grace from morning pujas to afternoon gatherings.",
    stock_quantity: 30,
    images: [
      { url: "/uploads/products/product-soft-cotton-saree.webp", alt: "Ivory soft cotton floral saree with coral scalloped border", primary: true },
    ],
  },
  {
    sku: "WN-CSLK-005",
    categoryName: "Sarees",
    product_name: "Cotton Silk Saree",
    subtitle: "Rani Pink & Antique Gold Zari",
    price: 2699,
    rating: 4.9,
    review_count: 83,
    badge: "Festive Pick",
    product_type: "saree",
    collection_group: "Sarees",
    fabric: "Silk",
    color: "Rani Pink",
    occasions: ["festive", "wedding"],
    is_featured: true,
    featured_order: 5,
    weave: "Chanderi Cotton-Silk Zari Border",
    length: "5.5m Saree + 0.8m Matching Blouse Piece",
    care: "Dry clean first wash; mild hand wash thereafter.",
    options_label: "Drape Finish",
    options: ["With Unstitched Blouse", "With Fall & Pico Finish (+₹150)"],
    description:
      "Vibrant rani-pink cotton silk woven with shimmering antique gold floral butis and an heirloom border—light enough to wear from morning rituals to evening celebrations.",
    stock_quantity: 20,
    images: [
      { url: "/uploads/products/product-cotton-pink-saree.webp", alt: "Rani pink cotton silk saree with antique gold zari border", primary: true },
    ],
  },
  {
    sku: "WN-HALDI-006",
    categoryName: "Silk Sarees",
    product_name: "Haldi Gold Zari Saree",
    subtitle: "Marigold Mustard & Zari Border",
    price: 2899,
    rating: 4.9,
    review_count: 52,
    badge: "Festive Classic",
    product_type: "saree",
    collection_group: "Sarees",
    fabric: "Silk",
    color: "Gold",
    occasions: ["festive", "wedding"],
    is_featured: true,
    featured_order: 6,
    weave: "Traditional Gold Temple Border Weave",
    length: "5.5m Saree + 0.8m Matching Blouse Piece",
    care: "Dry clean only.",
    options_label: "Drape Finish",
    options: ["With Unstitched Blouse", "With Fall & Pico Finish (+₹150)"],
    description:
      "Radiant haldi-gold silk finished with classic temple zari borders for sunlit festive mornings and joyful wedding ceremonies.",
    stock_quantity: 16,
    images: [
      { url: "/uploads/occasions/occasion-festive-classics.webp", alt: "Mustard gold zari silk saree", primary: true },
    ],
  },
  {
    sku: "WN-SAGE-007",
    brandName: "FabIndia Heritage",
    categoryName: "Suits & Sets",
    product_name: "Sage Chanderi Kurta Set",
    subtitle: "Muted Sage & Antique Gold Placket",
    price: 2399,
    rating: 4.7,
    review_count: 41,
    badge: "New Arrival",
    product_type: "suit",
    collection_group: "Suits & Sets",
    fabric: "Chanderi",
    color: "Sage",
    occasions: ["everyday", "festive"],
    is_featured: true,
    featured_order: 7,
    weave: "Hand-Guided Neckline Embroidery",
    length: "3-Piece Set: Kurta, Trousers & Zari Dupatta",
    care: "Dry clean or cold gentle wash.",
    options_label: "Size",
    options: ["XS", "S", "M", "L", "XL"],
    description:
      "Soft sage Chanderi tailored in an easy straight silhouette with fine gold placket embroidery and an airy matching organza dupatta.",
    stock_quantity: 24,
    images: [
      { url: "/uploads/occasions/occasion-everyday-elegance.webp", alt: "Sage green embroidered chanderi kurta set", primary: true },
    ],
  },
  {
    sku: "WN-GIFT-008",
    categoryName: "Silk Sarees",
    product_name: "Keepsake Saree Gift Box",
    subtitle: "Deep Plum Banarasi in Carved Trunk",
    price: 4299,
    rating: 5.0,
    review_count: 37,
    badge: "Gifting Edit",
    product_type: "gift",
    collection_group: "Sarees",
    fabric: "Banarasi",
    color: "Maroon",
    occasions: ["gifting", "wedding", "festive"],
    is_featured: true,
    featured_order: 8,
    weave: "Ornate Zari Border in Hand-Carved Keepsake Box",
    length: "5.5m Saree + 0.85m Blouse + Carved Keepsake Trunk",
    care: "Dry clean saree only. Wipe wooden keepsake box with a soft dry cloth.",
    options_label: "Gift Wrapping",
    options: ["With Handwritten Note Card", "Standard Keepsake Trunk"],
    description:
      "A deep plum zari silk saree thoughtfully presented in our hand-carved wooden keepsake box—crafted for bridal trousseaus, anniversaries, and unforgettable festive gifting.",
    stock_quantity: 12,
    images: [
      { url: "/uploads/occasions/occasion-gifting-edit.webp", alt: "Plum maroon silk saree in carved keepsake gift box", primary: true },
    ],
  },
  {
    sku: "WN-ANRK-009",
    brandName: "FabIndia Heritage",
    categoryName: "Suits & Sets",
    product_name: "Crimson Zari Anarkali Set",
    subtitle: "Sindoor Crimson Bridal Guest Ensemble",
    price: 3499,
    rating: 4.9,
    review_count: 68,
    badge: "Wedding Guest",
    product_type: "suit",
    collection_group: "Suits & Sets",
    fabric: "Georgette",
    color: "Maroon",
    occasions: ["wedding", "festive"],
    is_featured: false,
    featured_order: 9,
    weave: "Zardozi-Inspired Gold Threadwork",
    length: "3-Piece Set: Flared Anarkali, Churidar & Scalloped Dupatta",
    care: "Dry clean only.",
    options_label: "Size",
    options: ["XS", "S", "M", "L", "XL"],
    description:
      "A regal flared crimson anarkali featuring intricate antique gold embroidery along the yoke, sleeves, and hem for sangeet nights and wedding celebrations.",
    stock_quantity: 15,
    images: [
      { url: "/uploads/occasions/occasion-wedding-guest.webp", alt: "Crimson maroon embroidered wedding anarkali set", primary: true },
    ],
  },
  {
    sku: "WN-KANJ-010",
    categoryName: "Silk Sarees",
    product_name: "Kanjivaram Silk Saree",
    subtitle: "Peacock Teal & Antique Gold Korvai",
    price: 4199,
    rating: 4.9,
    review_count: 46,
    badge: "Heirloom Edit",
    product_type: "saree",
    collection_group: "Sarees",
    fabric: "Silk",
    color: "Teal",
    occasions: ["wedding", "festive", "gifting"],
    is_featured: false,
    featured_order: 10,
    weave: "Traditional Korvai Temple Zari Border",
    length: "5.5m Saree + 0.85m Contrast Zari Blouse Piece",
    care: "Dry clean only. Refold along alternate creases every few months.",
    options_label: "Drape Finish",
    options: ["With Unstitched Blouse", "With Fall & Pico Finish (+₹150)"],
    description:
      "Rich peacock-teal Kanjivaram silk anchored by an antique gold korvai temple border—woven for grand receptions and treasured family milestones.",
    stock_quantity: 14,
    images: [
      { url: "/uploads/products/product-kanjivaram-teal-saree.webp", alt: "Peacock teal Kanjivaram pure silk saree with antique gold temple zari border", primary: true },
    ],
  },
  {
    sku: "WN-ORG-011",
    categoryName: "Sarees",
    product_name: "Handpainted Organza Saree",
    subtitle: "Warm Ivory & Botanical Gold Zari",
    price: 2999,
    rating: 4.8,
    review_count: 39,
    badge: "New Arrival",
    product_type: "saree",
    collection_group: "Sarees",
    fabric: "Silk",
    color: "Ivory",
    occasions: ["festive", "everyday"],
    is_featured: false,
    featured_order: 11,
    weave: "Sheer Silk Organza with Scalloped Zari Edging",
    length: "5.5m Saree + 0.8m Raw Silk Blouse Piece",
    care: "Dry clean only. Steam gently on low heat.",
    options_label: "Drape Finish",
    options: ["With Unstitched Blouse", "With Fall & Pico Finish (+₹150)"],
    description:
      "Gossamer warm-ivory silk organza kissed with delicate handpainted rose florals and a finely scalloped zari border for sunlit daytime celebrations.",
    stock_quantity: 19,
    images: [
      { url: "/uploads/products/product-organza-ivory-saree.webp", alt: "Warm ivory silk organza saree with handpainted rose florals and scalloped zari border", primary: true },
    ],
  },
  {
    sku: "WN-CHIK-012",
    brandName: "FabIndia Heritage",
    categoryName: "Suits & Sets",
    product_name: "Chikankari Kurta Set",
    subtitle: "Warm Ivory Lucknowi Threadwork",
    price: 2799,
    rating: 4.9,
    review_count: 54,
    badge: "Artisan Pick",
    product_type: "suit",
    collection_group: "Suits & Sets",
    fabric: "Cotton",
    color: "Ivory",
    occasions: ["everyday", "festive"],
    is_featured: false,
    featured_order: 12,
    weave: "Hand-Inspired Lucknowi Resham Chikankari",
    length: "3-Piece Set: Straight Kurta, Trousers & Scalloped Dupatta",
    care: "Gentle cold hand wash inside out. Shade dry.",
    options_label: "Size",
    options: ["XS", "S", "M", "L", "XL"],
    description:
      "Effortless ivory cotton-silk tailored with intricate tonal Chikankari floral needlework and paired with a feather-light scalloped dupatta.",
    stock_quantity: 21,
    images: [
      { url: "/uploads/products/product-chikankari-suit.webp", alt: "Warm ivory Lucknowi Chikankari embroidered kurta suit set with scalloped dupatta", primary: true },
    ],
  },
  {
    sku: "WN-EMR-013",
    categoryName: "Silk Sarees",
    product_name: "Emerald Banarasi Saree",
    subtitle: "Deep Emerald & Antique Gold Jaal",
    price: 3999,
    rating: 5.0,
    review_count: 42,
    badge: "Wedding Guest",
    product_type: "saree",
    collection_group: "Sarees",
    fabric: "Banarasi",
    color: "Emerald",
    occasions: ["wedding", "festive", "gifting"],
    is_featured: false,
    featured_order: 13,
    weave: "All-Over Antique Gold Zari Jaal & Scalloped Pallu",
    length: "5.5m Saree + 0.85m Brocade Blouse Piece",
    care: "Dry clean only.",
    options_label: "Drape Finish",
    options: ["With Unstitched Blouse", "With Fall & Pico Finish (+₹150)"],
    description:
      "Jewel-toned emerald Banarasi silk woven with a luminous antique gold floral jaal and ornate scalloped pallu for evening sangeets and festive receptions.",
    stock_quantity: 14,
    images: [
      { url: "/uploads/products/product-emerald-banarasi-saree.webp", alt: "Deep emerald green Banarasi silk saree with antique gold zari jaal weave", primary: true },
    ],
  },
  {
    sku: "WN-RBLU-014",
    categoryName: "Silk Sarees",
    product_name: "Royal Blue Banarasi Saree",
    subtitle: "Peacock Blue & Silver Zari Jaal",
    price: 3499,
    discount_price: 2999,
    rating: 4.9,
    review_count: 96,
    badge: "New Arrival",
    product_type: "saree",
    collection_group: "Sarees",
    fabric: "Banarasi",
    color: "Royal Blue",
    occasions: ["wedding", "festive", "gifting"],
    is_featured: true,
    featured_order: 0,
    weave: "All-Over Silver Zari Floral Jaal & Woven Border",
    length: "5.5m Saree + 0.85m Brocade Blouse Piece",
    care: "Dry clean only. Store folded in unbleached muslin away from direct sunlight.",
    options_label: "Drape Finish",
    options: ["With Unstitched Blouse", "With Fall & Pico Finish (+₹150)"],
    description:
      "Regal peacock-blue Banarasi silk saree richly woven with an all-over silver zari floral jaal and traditional brocade border—crafted for weddings, engagements, and evening festivities.",
    stock_quantity: 18,
    images: [
      {
        url: "/uploads/products/product-royal-blue-banarasi-saree.webp",
        alt: "Royal blue Banarasi silk saree with intricate silver zari floral jaal weave",
        primary: true,
      },
    ],
  },
];

async function seedCatalogData() {
  try {
    await sequelize.authenticate();
    await Occasion.sync({ alter: true });
    await Product.sync({ alter: true });

    // 1. Seed Occasions idempotently
    for (const occ of DEFAULT_OCCASIONS) {
      await Occasion.findOrCreate({
        where: { filterKey: occ.filterKey },
        defaults: occ,
      });
    }

    // 2. Seed Brands idempotently
    const brandMap = new Map();
    for (const br of DEFAULT_BRANDS) {
      const [brandRecord] = await Brand.findOrCreate({
        where: { brand_name: br.brand_name },
        defaults: br,
      });
      brandMap.set(br.brand_name, brandRecord.brand_id);
    }

    // 3. Seed Categories idempotently
    const categoryMap = new Map();
    for (const cat of DEFAULT_CATEGORIES) {
      const [record] = await Category.findOrCreate({
        where: { category_name: cat.category_name },
        defaults: { ...cat, is_active: true },
      });
      if (!record.image_url && cat.image_url) {
        await record.update({ image_url: cat.image_url });
      }
      categoryMap.set(cat.category_name, record.category_id);
    }

    // 4. Seed Curated Products + ProductImages idempotently
    for (const item of DEFAULT_PRODUCTS) {
      const { categoryName, brandName, images, ...productFields } = item;
      const categoryId = categoryMap.get(categoryName);
      const brandId = brandMap.get(brandName || "WeaveNest") ?? null;

      const [productRecord, created] = await Product.findOrCreate({
        where: { sku: item.sku },
        defaults: {
          ...productFields,
          category_id: categoryId,
          brand_id: productFields.brand_id ?? brandId,
          is_active: true,
        },
      });

      if (!created) {
        await productRecord.update({
          ...productFields,
          category_id: categoryId,
          brand_id: productRecord.brand_id ?? productFields.brand_id ?? brandId,
          is_active: true,
        });
      }

      const existingImagesCount = await ProductImage.count({
        where: { product_id: productRecord.product_id },
      });

      if (existingImagesCount === 0 && Array.isArray(images)) {
        await ProductImage.bulkCreate(
          images.map((img, idx) => ({
            product_id: productRecord.product_id,
            image_url: img.url,
            alt_text: img.alt,
            display_order: idx + 1,
            is_primary: Boolean(img.primary),
          }))
        );
      }
    }

    console.log(
      `Catalog seed complete: ${await Occasion.count()} occasions, ${await Product.count()} products.`
    );
  } catch (error) {
    console.error("Catalog seed failed:", error.message || error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seedCatalogData();
