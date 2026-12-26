const { NewsletterSubscriber } = require("../model");
const { sendEmail } = require("../services/emailService");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// GET /api/newsletter
const getAllSubscribers = async (req, res) => {
  try {
    const subscribers = await NewsletterSubscriber.findAll({
      order: [["createdAt", "DESC"]],
    });
    return res.status(200).json({
      success: true,
      count: subscribers.length,
      data: subscribers,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// POST /api/newsletter
const subscribeNewsletter = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address",
      });
    }

    const [subscriber, created] = await NewsletterSubscriber.findOrCreate({
      where: { email },
      defaults: { email, isActive: true },
    });

    if (!created && !subscriber.isActive) {
      await subscriber.update({ isActive: true });
    }

    if (created) {
      sendEmail({
        to: email,
        subject: "Welcome to The WeaveNest",
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e4d6c4;background:#fdf8f1;color:#3a1c10;">
          <h2 style="margin-top:0;font-family:Georgia,serif;">Enter the world of The WeaveNest</h2>
          <p>Thank you for subscribing! You will be the first to hear about our latest handloom collections, festive launches, and events.</p>
          <p><a href="https://weavenest.in" style="color:#3a1c10;">Explore The WeaveNest</a></p>
        </div>`,
      }).catch(() => {});
    }

    return res.status(created ? 201 : 200).json({
      success: true,
      message: created
        ? "Subscribed to newsletter successfully"
        : "Email is already subscribed",
      data: subscriber,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

// DELETE /api/newsletter/:id
const deleteSubscriber = async (req, res) => {
  try {
    const { id } = req.params;
    const subscriber = await NewsletterSubscriber.findByPk(id);
    if (!subscriber) {
      return res.status(404).json({ success: false, message: "Subscriber not found" });
    }
    await subscriber.destroy();
    return res.status(200).json({
      success: true,
      message: "Subscriber deleted successfully",
      data: { id },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

module.exports = {
  getAllSubscribers,
  subscribeNewsletter,
  deleteSubscriber,
};
