const {
  sendContactConfirmationEmail,
  sendAdminContactSubmissionEmail,
} = require("../services/emailService");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/contact
const submitContactForm = async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const message = String(req.body?.message || "").trim();

    if (!name || !email || !EMAIL_REGEX.test(email) || !message) {
      return res.status(400).json({
        success: false,
        message: "Valid name, email, and message are required.",
      });
    }

    await Promise.all([
      sendContactConfirmationEmail({ to: email, name, message }),
      sendAdminContactSubmissionEmail({ name, email, message }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Your message has been sent successfully.",
    });
  } catch (error) {
    console.error("Contact form error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not send your message right now.",
    });
  }
};

module.exports = {
  submitContactForm,
};
