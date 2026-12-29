const { Op } = require("sequelize");
const { sequelize, Venue, Event, EventMedia } = require("../model");

let eventsTablesEnsured = false;
async function ensureEventsTables() {
  if (eventsTablesEnsured) return;
  try {
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS venues (
        venue_id BIGSERIAL PRIMARY KEY,
        name VARCHAR(180) NOT NULL UNIQUE,
        city VARCHAR(120),
        address TEXT,
        description TEXT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS events (
        event_id BIGSERIAL PRIMARY KEY,
        venue_id BIGINT NOT NULL REFERENCES venues(venue_id) ON DELETE RESTRICT,
        title VARCHAR(220) NOT NULL,
        slug VARCHAR(240) NOT NULL UNIQUE,
        event_date DATE,
        description TEXT,
        cover_image_url TEXT,
        is_published BOOLEAN NOT NULL DEFAULT FALSE,
        display_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS event_media (
        media_id BIGSERIAL PRIMARY KEY,
        event_id BIGINT NOT NULL REFERENCES events(event_id) ON DELETE CASCADE,
        media_type VARCHAR(20) NOT NULL DEFAULT 'image',
        media_url TEXT NOT NULL,
        caption VARCHAR(255),
        display_order INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    eventsTablesEnsured = true;
  } catch (err) {
    console.warn("ensureEventsTables warning:", err.message);
  }
}

function makeSlug(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

async function generateUniqueEventSlug(title, excludeEventId = null, transaction = null) {
  const base = makeSlug(title) || `event-${Date.now()}`;
  let candidate = base;
  let counter = 2;
  while (true) {
    const where = excludeEventId
      ? { slug: candidate, event_id: { [Op.ne]: excludeEventId } }
      : { slug: candidate };
    const existing = await Event.findOne({ where, attributes: ["event_id"], transaction });
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

const isVideoUrl = (url) => /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(String(url || "").trim());

const eventIncludes = [
  {
    model: Venue,
    as: "venue",
    attributes: ["venue_id", "name", "city", "address"],
  },
  {
    model: EventMedia,
    as: "media",
    separate: true,
    order: [
      ["display_order", "ASC"],
      ["media_id", "ASC"],
    ],
  },
];

// ==========================================
// Public Endpoints (Only Published Events)
// ==========================================

// GET /api/events?venue_id=
const getPublishedEvents = async (req, res) => {
  try {
    await ensureEventsTables();
    const { venue_id } = req.query;
    const whereClause = { is_published: true };
    if (venue_id && /^[1-9]\d*$/.test(String(venue_id))) {
      whereClause.venue_id = Number(venue_id);
    }

    const [events, allPublishedForVenues] = await Promise.all([
      Event.findAll({
        where: whereClause,
        include: eventIncludes,
        order: [
          ["display_order", "ASC"],
          ["event_date", "DESC"],
          ["event_id", "DESC"],
        ],
      }),
      Event.findAll({
        where: { is_published: true },
        include: [{ model: Venue, as: "venue", attributes: ["venue_id", "name", "city"] }],
        attributes: ["event_id", "venue_id"],
      }),
    ]);

    const venueMap = new Map();
    for (const ev of allPublishedForVenues) {
      if (ev.venue && !venueMap.has(String(ev.venue.venue_id))) {
        venueMap.set(String(ev.venue.venue_id), {
          venue_id: ev.venue.venue_id,
          name: ev.venue.name,
          city: ev.venue.city || "",
        });
      }
    }

    return res.status(200).json({
      success: true,
      count: events.length,
      venues: Array.from(venueMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      data: events,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// GET /api/events/gallery?venue_id=&event_id=&media_type=
const getPublishedGallery = async (req, res) => {
  try {
    await ensureEventsTables();
    const { venue_id, event_id, media_type } = req.query;

    const eventWhere = { is_published: true };
    if (venue_id && /^[1-9]\d*$/.test(String(venue_id))) {
      eventWhere.venue_id = Number(venue_id);
    }
    if (event_id && /^[1-9]\d*$/.test(String(event_id))) {
      eventWhere.event_id = Number(event_id);
    }

    const mediaWhere = {};
    if (media_type === "image" || media_type === "video") {
      mediaWhere.media_type = media_type;
    }

    const [mediaRows, publishedEvents] = await Promise.all([
      EventMedia.findAll({
        where: mediaWhere,
        include: [
          {
            model: Event,
            as: "event",
            required: true,
            where: eventWhere,
            attributes: ["event_id", "title", "slug", "event_date", "venue_id"],
            include: [
              {
                model: Venue,
                as: "venue",
                attributes: ["venue_id", "name", "city"],
              },
            ],
          },
        ],
        order: [
          [{ model: Event, as: "event" }, "event_date", "DESC"],
          ["display_order", "ASC"],
          ["media_id", "ASC"],
        ],
      }),
      Event.findAll({
        where: { is_published: true },
        include: [{ model: Venue, as: "venue", attributes: ["venue_id", "name", "city"] }],
        attributes: ["event_id", "title", "slug", "event_date", "venue_id"],
        order: [
          ["event_date", "DESC"],
          ["event_id", "DESC"],
        ],
      }),
    ]);

    const venueMap = new Map();
    for (const ev of publishedEvents) {
      if (ev.venue && !venueMap.has(String(ev.venue.venue_id))) {
        venueMap.set(String(ev.venue.venue_id), {
          venue_id: ev.venue.venue_id,
          name: ev.venue.name,
          city: ev.venue.city || "",
        });
      }
    }

    return res.status(200).json({
      success: true,
      count: mediaRows.length,
      venues: Array.from(venueMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      events: publishedEvents.map((ev) => ({
        event_id: ev.event_id,
        title: ev.title,
        slug: ev.slug,
        event_date: ev.event_date,
        venue: ev.venue || null,
      })),
      data: mediaRows,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// GET /api/events/:idOrSlug
const getPublishedEventDetail = async (req, res) => {
  try {
    await ensureEventsTables();
    const rawParam = String(req.params.idOrSlug || "").trim();
    if (!rawParam) {
      return res.status(400).json({ success: false, message: "Event identifier is required." });
    }

    const whereClause = /^[1-9]\d*$/.test(rawParam)
      ? { is_published: true, [Op.or]: [{ event_id: Number(rawParam) }, { slug: rawParam }] }
      : { is_published: true, slug: rawParam };

    const event = await Event.findOne({
      where: whereClause,
      include: eventIncludes,
    });

    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found." });
    }

    return res.status(200).json({ success: true, data: event });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// ==========================================
// Admin Venue CRUD
// ==========================================

// GET /api/events/admin/venues
const getAdminVenues = async (req, res) => {
  try {
    await ensureEventsTables();
    const venues = await Venue.findAll({
      include: [{ model: Event, as: "events", attributes: ["event_id"] }],
      order: [["name", "ASC"]],
    });

    const data = venues.map((v) => {
      const raw = v.toJSON();
      return {
        ...raw,
        event_count: Array.isArray(raw.events) ? raw.events.length : 0,
      };
    });

    return res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// POST /api/events/admin/venues
const createVenue = async (req, res) => {
  try {
    await ensureEventsTables();
    const name = String(req.body?.name || "").trim();
    const city = req.body?.city ? String(req.body.city).trim() : null;
    const address = req.body?.address ? String(req.body.address).trim() : null;
    const description = req.body?.description ? String(req.body.description).trim() : null;

    if (!name) {
      return res.status(400).json({ success: false, message: "Venue name is required." });
    }

    const existing = await Venue.findOne({ where: { name: { [Op.iLike]: name } } });
    if (existing) {
      return res.status(409).json({ success: false, message: `Venue "${name}" already exists.` });
    }

    const created = await Venue.create({
      name,
      city,
      address,
      description,
      is_active: true,
    });

    return res.status(201).json({ success: true, message: "Venue created successfully.", data: created });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PUT /api/events/admin/venues/:id
const updateVenue = async (req, res) => {
  try {
    await ensureEventsTables();
    const venue = await Venue.findByPk(req.params.id);
    if (!venue) {
      return res.status(404).json({ success: false, message: "Venue not found." });
    }

    const name = req.body?.name !== undefined ? String(req.body.name).trim() : venue.name;
    if (!name) {
      return res.status(400).json({ success: false, message: "Venue name cannot be empty." });
    }

    await venue.update({
      name,
      city: req.body?.city !== undefined ? String(req.body.city || "").trim() || null : venue.city,
      address: req.body?.address !== undefined ? String(req.body.address || "").trim() || null : venue.address,
      description:
        req.body?.description !== undefined
          ? String(req.body.description || "").trim() || null
          : venue.description,
      is_active: req.body?.is_active !== undefined ? Boolean(req.body.is_active) : venue.is_active,
    });

    return res.status(200).json({ success: true, message: "Venue updated successfully.", data: venue });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// DELETE /api/events/admin/venues/:id
const deleteVenue = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    await ensureEventsTables();
    const venueId = Number(req.params.id);
    const venue = await Venue.findByPk(venueId, { transaction });
    if (!venue) {
      await transaction.rollback();
      return res.status(404).json({ success: false, message: "Venue not found." });
    }

    const associatedCount = await Event.count({ where: { venue_id: venueId }, transaction });
    const reassignToRaw = req.query?.reassign_to || req.body?.reassign_to;

    if (associatedCount > 0) {
      if (!reassignToRaw || !/^[1-9]\d*$/.test(String(reassignToRaw)) || Number(reassignToRaw) === venueId) {
        await transaction.rollback();
        return res.status(400).json({
          success: false,
          message: `Cannot delete venue "${venue.name}" because ${associatedCount} event(s) are assigned to it. Reassign those events to another venue first.`,
          event_count: associatedCount,
        });
      }

      const targetVenue = await Venue.findByPk(Number(reassignToRaw), { transaction });
      if (!targetVenue) {
        await transaction.rollback();
        return res.status(404).json({ success: false, message: "Target reassignment venue not found." });
      }

      await Event.update(
        { venue_id: targetVenue.venue_id },
        { where: { venue_id: venueId }, transaction }
      );
    }

    await venue.destroy({ transaction });
    await transaction.commit();

    return res.status(200).json({
      success: true,
      message: "Venue deleted successfully.",
      data: { venue_id: venueId },
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// ==========================================
// Admin Event & Gallery Media CRUD
// ==========================================

// GET /api/events/admin/all
const getAdminEvents = async (req, res) => {
  try {
    await ensureEventsTables();
    const events = await Event.findAll({
      include: eventIncludes,
      order: [
        ["display_order", "ASC"],
        ["event_date", "DESC"],
        ["event_id", "DESC"],
      ],
    });
    return res.status(200).json({ success: true, count: events.length, data: events });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

async function resolveVenueIdForEvent(body, transaction) {
  if (body?.new_venue && String(body.new_venue.name || "").trim()) {
    const newName = String(body.new_venue.name).trim();
    const existing = await Venue.findOne({
      where: { name: { [Op.iLike]: newName } },
      transaction,
    });
    if (existing) return existing.venue_id;
    const created = await Venue.create(
      {
        name: newName,
        city: body.new_venue.city ? String(body.new_venue.city).trim() : null,
        address: body.new_venue.address ? String(body.new_venue.address).trim() : null,
        is_active: true,
      },
      { transaction }
    );
    return created.venue_id;
  }

  if (body?.venue_id && /^[1-9]\d*$/.test(String(body.venue_id))) {
    const found = await Venue.findByPk(Number(body.venue_id), { transaction });
    if (found) return found.venue_id;
  }
  return null;
}

// POST /api/events/admin/events
const createEvent = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    await ensureEventsTables();
    const title = String(req.body?.title || "").trim();
    if (!title) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: "Event title is required." });
    }

    const resolvedVenueId = await resolveVenueIdForEvent(req.body, transaction);
    if (!resolvedVenueId) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: "Please select an existing venue or provide a new venue name.",
      });
    }

    const slug = await generateUniqueEventSlug(title, null, transaction);
    const created = await Event.create(
      {
        venue_id: resolvedVenueId,
        title,
        slug,
        event_date: req.body?.event_date || null,
        description: req.body?.description ? String(req.body.description).trim() : null,
        cover_image_url: req.body?.cover_image_url ? String(req.body.cover_image_url).trim() : null,
        is_published: Boolean(req.body?.is_published),
        display_order: Number(req.body?.display_order || 0),
      },
      { transaction }
    );

    if (Array.isArray(req.body?.media) && req.body.media.length > 0) {
      const mediaRows = req.body.media
        .filter((m) => m && String(m.media_url || "").trim())
        .map((m, idx) => {
          const url = String(m.media_url).trim();
          const type =
            m.media_type === "video" || isVideoUrl(url) ? "video" : "image";
          return {
            event_id: created.event_id,
            media_type: type,
            media_url: url,
            caption: m.caption ? String(m.caption).trim() : null,
            display_order: idx,
          };
        });
      if (mediaRows.length > 0) {
        await EventMedia.bulkCreate(mediaRows, { transaction });
      }
    }

    await transaction.commit();
    const populated = await Event.findByPk(created.event_id, { include: eventIncludes });
    return res.status(201).json({
      success: true,
      message: "Event created successfully.",
      data: populated,
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PUT /api/events/admin/events/:id
const updateEvent = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    await ensureEventsTables();
    const event = await Event.findByPk(req.params.id, { transaction });
    if (!event) {
      await transaction.rollback();
      return res.status(404).json({ success: false, message: "Event not found." });
    }

    let nextVenueId = event.venue_id;
    if (req.body?.new_venue?.name || req.body?.venue_id) {
      const resolved = await resolveVenueIdForEvent(req.body, transaction);
      if (!resolved) {
        await transaction.rollback();
        return res.status(400).json({ success: false, message: "Invalid venue selection." });
      }
      nextVenueId = resolved;
    }

    const nextTitle =
      req.body?.title !== undefined ? String(req.body.title).trim() : event.title;
    if (!nextTitle) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: "Event title cannot be empty." });
    }

    const nextSlug =
      nextTitle !== event.title
        ? await generateUniqueEventSlug(nextTitle, event.event_id, transaction)
        : event.slug;

    await event.update(
      {
        venue_id: nextVenueId,
        title: nextTitle,
        slug: nextSlug,
        event_date:
          req.body?.event_date !== undefined ? req.body.event_date || null : event.event_date,
        description:
          req.body?.description !== undefined
            ? String(req.body.description || "").trim() || null
            : event.description,
        cover_image_url:
          req.body?.cover_image_url !== undefined
            ? String(req.body.cover_image_url || "").trim() || null
            : event.cover_image_url,
        is_published:
          req.body?.is_published !== undefined
            ? Boolean(req.body.is_published)
            : event.is_published,
        display_order:
          req.body?.display_order !== undefined
            ? Number(req.body.display_order || 0)
            : event.display_order,
      },
      { transaction }
    );

    await transaction.commit();
    const populated = await Event.findByPk(event.event_id, { include: eventIncludes });
    return res.status(200).json({
      success: true,
      message: "Event updated successfully.",
      data: populated,
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PATCH /api/events/admin/events/:id/publish
const toggleEventPublish = async (req, res) => {
  try {
    await ensureEventsTables();
    const event = await Event.findByPk(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found." });
    }
    const nextPublished =
      req.body?.is_published !== undefined ? Boolean(req.body.is_published) : !event.is_published;
    await event.update({ is_published: nextPublished });
    const populated = await Event.findByPk(event.event_id, { include: eventIncludes });
    return res.status(200).json({
      success: true,
      message: `Event ${nextPublished ? "published" : "unpublished"}.`,
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// DELETE /api/events/admin/events/:id
const deleteEvent = async (req, res) => {
  try {
    await ensureEventsTables();
    const event = await Event.findByPk(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found." });
    }
    await event.destroy();
    return res.status(200).json({
      success: true,
      message: "Event deleted successfully.",
      data: { event_id: req.params.id },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// POST /api/events/admin/events/:id/media
const addEventMedia = async (req, res) => {
  try {
    await ensureEventsTables();
    const event = await Event.findByPk(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found." });
    }

    const incoming = Array.isArray(req.body?.items)
      ? req.body.items
      : req.body?.media_url
      ? [req.body]
      : [];

    const existingCount = await EventMedia.count({ where: { event_id: event.event_id } });
    const rows = incoming
      .filter((m) => m && String(m.media_url || "").trim())
      .map((m, idx) => {
        const url = String(m.media_url).trim();
        const type = m.media_type === "video" || isVideoUrl(url) ? "video" : "image";
        return {
          event_id: event.event_id,
          media_type: type,
          media_url: url,
          caption: m.caption ? String(m.caption).trim() : null,
          display_order: existingCount + idx,
        };
      });

    if (rows.length === 0) {
      return res.status(400).json({ success: false, message: "At least one valid media_url is required." });
    }

    await EventMedia.bulkCreate(rows);
    const populated = await Event.findByPk(event.event_id, { include: eventIncludes });
    return res.status(201).json({
      success: true,
      message: "Media added to event gallery.",
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// PATCH /api/events/admin/events/:id/media/reorder
const reorderEventMedia = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    await ensureEventsTables();
    const event = await Event.findByPk(req.params.id, { transaction });
    if (!event) {
      await transaction.rollback();
      return res.status(404).json({ success: false, message: "Event not found." });
    }

    const mediaIds = Array.isArray(req.body?.media_ids) ? req.body.media_ids : [];
    for (let idx = 0; idx < mediaIds.length; idx += 1) {
      await EventMedia.update(
        { display_order: idx },
        { where: { media_id: mediaIds[idx], event_id: event.event_id }, transaction }
      );
    }

    await transaction.commit();
    const populated = await Event.findByPk(event.event_id, { include: eventIncludes });
    return res.status(200).json({
      success: true,
      message: "Gallery order updated.",
      data: populated,
    });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

// DELETE /api/events/admin/media/:mediaId
const deleteEventMedia = async (req, res) => {
  try {
    await ensureEventsTables();
    const media = await EventMedia.findByPk(req.params.mediaId);
    if (!media) {
      return res.status(404).json({ success: false, message: "Media item not found." });
    }
    const eventId = media.event_id;
    await media.destroy();
    const populated = await Event.findByPk(eventId, { include: eventIncludes });
    return res.status(200).json({
      success: true,
      message: "Media deleted from gallery.",
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

module.exports = {
  getPublishedEvents,
  getPublishedGallery,
  getPublishedEventDetail,
  getAdminVenues,
  createVenue,
  updateVenue,
  deleteVenue,
  getAdminEvents,
  createEvent,
  updateEvent,
  toggleEventPublish,
  deleteEvent,
  addEventMedia,
  reorderEventMedia,
  deleteEventMedia,
};
