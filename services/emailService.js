const nodemailer = require("nodemailer");
const { isProduction } = require("../config/env");

let cachedTransporter = null;
let cachedTransportKey = "";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInr(amount) {
  const num = Number(amount || 0);
  return `₹${(Number.isFinite(num) ? num : 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getMailConfig() {
  const host = String(process.env.MAIL_HOST || process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.MAIL_PORT || process.env.SMTP_PORT || 587);
  const user = String(process.env.MAIL_USERNAME || process.env.SMTP_USER || "").trim();
  const pass = String(process.env.MAIL_PASSWORD || process.env.SMTP_PASS || "").trim();
  const encryption = String(process.env.MAIL_ENCRYPTION || "").trim().toLowerCase();
  const secure = encryption === "ssl" || port === 465;

  const fromName = String(process.env.MAIL_FROM_NAME || "The WeaveNest").trim() || "The WeaveNest";
  const fromAddress = String(
    process.env.MAIL_FROM_ADDRESS || process.env.SMTP_FROM || user || ""
  )
    .replace(/^["']|["']$/g, "")
    .trim();

  const fromHeader = process.env.SMTP_FROM
    ? String(process.env.SMTP_FROM).trim()
    : fromAddress
    ? `"${fromName.replace(/"/g, "")}" <${fromAddress}>`
    : `"${fromName.replace(/"/g, "")}" <${user}>`;

  return { host, port, user, pass, secure, fromHeader, fromAddress };
}

function getAdminRecipients() {
  const raw = String(
    process.env.ADMIN_NOTIFICATION_EMAIL ||
      process.env.ADMIN_EMAIL ||
      process.env.MAIL_USERNAME ||
      process.env.SMTP_USER ||
      ""
  ).trim();
  return raw
    .split(",")
    .map((e) => e.trim())
    .filter((e) => e.includes("@"));
}

function getTransporter() {
  const cfg = getMailConfig();
  if (!cfg.host || !cfg.user || !cfg.pass) {
    return null;
  }
  const key = `${cfg.host}:${cfg.port}:${cfg.user}:${cfg.secure}`;
  if (!cachedTransporter || cachedTransportKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
    });
    cachedTransportKey = key;
  }
  return cachedTransporter;
}

function wrapEmailTemplate({ title, preheader = "", bodyHtml }) {
  return `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px 12px;background:#f7efe4;font-family:Georgia,'Times New Roman',serif;color:#3a1c10;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader)}</div>` : ""}
  <div style="max-width:560px;margin:0 auto;background:#fdf8f1;border:1px solid #e4d6c4;border-radius:6px;overflow:hidden;">
    <div style="background:#3a1c10;color:#faf4eb;padding:20px 24px;text-align:center;">
      <div style="font-size:22px;letter-spacing:2px;font-weight:600;">THE WEAVENEST</div>
      <div style="font-size:11px;letter-spacing:1.5px;color:#e6d5c1;margin-top:4px;">TRADITION &bull; ELEGANCE &bull; YOU</div>
    </div>
    <div style="padding:26px 24px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#3a1c10;">
      <h2 style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#3a1c10;">${escapeHtml(title)}</h2>
      ${bodyHtml}
    </div>
    <div style="padding:16px 24px;background:#f3e8d9;border-top:1px solid #e4d6c4;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#6b4c3b;text-align:center;">
      The WeaveNest &bull; Plot No. TC-A-1, Vibhuti Khand, Gomti Nagar, Lucknow, UP 226010<br/>
      <a href="https://weavenest.in" style="color:#3a1c10;text-decoration:underline;">weavenest.in</a>
    </div>
  </div>
</body>
</html>`;
}

async function sendEmail({ to, subject, html, text, replyTo }) {
  const recipients = Array.isArray(to) ? to.filter(Boolean) : [to].filter(Boolean);
  if (recipients.length === 0) {
    return { ok: false, deliveredVia: "none", error: "No recipient email" };
  }

  const cfg = getMailConfig();
  const transporter = getTransporter();
  if (!transporter) {
    if (!isProduction) {
      console.log(`[Email Service][No SMTP] To: ${recipients.join(", ")} | Subject: ${subject}`);
    } else {
      console.warn(`[Email Service] SMTP not configured; skipped "${subject}" to ${recipients.join(", ")}`);
    }
    return { ok: false, deliveredVia: "dev_log" };
  }

  try {
    const info = await transporter.sendMail({
      from: cfg.fromHeader,
      to: recipients.join(", "),
      ...(replyTo ? { replyTo } : {}),
      subject,
      html,
      ...(text ? { text } : {}),
    });
    return { ok: true, deliveredVia: "smtp", messageId: info.messageId };
  } catch (err) {
    console.warn(`[Email Service] Failed "${subject}" -> ${recipients.join(", ")}:`, err.message);
    return { ok: false, deliveredVia: "error", error: err.message };
  }
}

// ==========================================
// Customer Emails
// ==========================================

async function sendWelcomeEmail({ to, name }) {
  const safeName = escapeHtml(name || "Guest");
  return sendEmail({
    to,
    subject: "Welcome to The WeaveNest",
    html: wrapEmailTemplate({
      title: `Namaste ${name || "Guest"}, Welcome to The WeaveNest`,
      preheader: "Discover handcrafted heritage weaves curated for moments worth keeping.",
      bodyHtml: `
        <p>Namaste ${safeName},</p>
        <p>Thank you for creating your account with <strong>The WeaveNest</strong>. We are delighted to welcome you to our family of handloom and artisanal craft lovers.</p>
        <p>Explore our curated Banarasi sarees, festive ensembles, and Nizamabad black pottery anytime at <a href="https://weavenest.in" style="color:#3a1c10;">weavenest.in</a>.</p>
        <p style="margin-top:20px;">Warm regards,<br/><strong>The WeaveNest Team</strong></p>
      `,
    }),
  });
}

async function sendVerificationOtpEmail({ to, name, code }) {
  const safeName = escapeHtml(name || "Guest");
  const safeCode = escapeHtml(code);
  return sendEmail({
    to,
    subject: "Verify your WeaveNest email address",
    html: wrapEmailTemplate({
      title: "Verify Your Email",
      preheader: `Your WeaveNest verification code is ${code}`,
      bodyHtml: `
        <p>Namaste ${safeName},</p>
        <p>Use the verification code below to verify your WeaveNest account email:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:18px 0;color:#3a1c10;">${safeCode}</p>
        <p style="font-size:13px;color:#6b4c3b;">This code expires in 15 minutes. If you did not request this, please ignore this email.</p>
      `,
    }),
  });
}

async function sendPasswordResetOtpEmail({ to, name, code }) {
  const safeName = escapeHtml(name || "Guest");
  const safeCode = escapeHtml(code);
  return sendEmail({
    to,
    subject: "Reset your WeaveNest password",
    html: wrapEmailTemplate({
      title: "Password Reset OTP",
      preheader: `Your WeaveNest password reset OTP is ${code}`,
      bodyHtml: `
        <p>Namaste ${safeName},</p>
        <p>We received a request to reset your WeaveNest account password. Use the 6-digit OTP below:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:18px 0;color:#3a1c10;">${safeCode}</p>
        <p style="font-size:13px;color:#6b4c3b;">This OTP expires in 15 minutes. If you did not request a password reset, your account remains safe.</p>
      `,
    }),
  });
}

async function sendOrderConfirmationEmail({ to, name, order }) {
  if (!to || !order) return { ok: false, deliveredVia: "none" };
  const safeName = escapeHtml(name || "Customer");
  const orderNumber = escapeHtml(order.order_number || order.order_id);
  const items = Array.isArray(order.items) ? order.items : [];
  const itemsHtml = items
    .map((item) => {
      const title = escapeHtml(item?.product?.product_name || item?.product_name || `Product #${item.product_id}`);
      const qty = Number(item.quantity || 1);
      const price = formatInr(item.total_price ?? item.unit_price);
      return `<tr>
        <td style="padding:8px 0;border-bottom:1px solid #eadbc8;">${title} &times; ${qty}</td>
        <td style="padding:8px 0;border-bottom:1px solid #eadbc8;text-align:right;">${price}</td>
      </tr>`;
    })
    .join("");

  return sendEmail({
    to,
    subject: `Order Confirmed — ${order.order_number || order.order_id}`,
    html: wrapEmailTemplate({
      title: `Order Confirmed (${order.order_number || order.order_id})`,
      preheader: `Thank you for your WeaveNest order ${order.order_number || ""}`,
      bodyHtml: `
        <p>Namaste ${safeName},</p>
        <p>Thank you for shopping with <strong>The WeaveNest</strong>! Your order <strong>#${orderNumber}</strong> has been confirmed.</p>
        ${
          itemsHtml
            ? `<table style="width:100%;border-collapse:collapse;margin:14px 0;">${itemsHtml}</table>`
            : ""
        }
        <p style="margin:8px 0;"><strong>Total Paid:</strong> ${formatInr(order.total_amount)}</p>
        ${order.shipping_address ? `<p style="margin:8px 0;"><strong>Shipping Address:</strong><br/>${escapeHtml(order.shipping_address)}</p>` : ""}
        <p style="margin-top:16px;">You can track your order anytime at <a href="https://weavenest.in/track-order/${encodeURIComponent(order.order_number || "")}" style="color:#3a1c10;">Track Order</a>.</p>
      `,
    }),
  });
}

async function sendPaymentSuccessEmail({ to, name, orderNumber, amount, paymentId, method }) {
  if (!to) return { ok: false, deliveredVia: "none" };
  return sendEmail({
    to,
    subject: `Payment Received — ${orderNumber || paymentId || "WeaveNest"}`,
    html: wrapEmailTemplate({
      title: "Payment Successful",
      preheader: `We received your payment of ${formatInr(amount)}`,
      bodyHtml: `
        <p>Namaste ${escapeHtml(name || "Customer")},</p>
        <p>Your payment of <strong>${formatInr(amount)}</strong> was successfully processed.</p>
        <ul style="padding-left:18px;margin:12px 0;">
          ${orderNumber ? `<li><strong>Order Number:</strong> ${escapeHtml(orderNumber)}</li>` : ""}
          ${paymentId ? `<li><strong>Transaction ID:</strong> ${escapeHtml(paymentId)}</li>` : ""}
          ${method ? `<li><strong>Payment Method:</strong> ${escapeHtml(method)}</li>` : ""}
        </ul>
        <p>Thank you for choosing The WeaveNest.</p>
      `,
    }),
  });
}

async function sendPaymentFailureEmail({ to, name, razorpayOrderId, amount, reason }) {
  if (!to) return { ok: false, deliveredVia: "none" };
  return sendEmail({
    to,
    subject: "Payment Failed — The WeaveNest",
    html: wrapEmailTemplate({
      title: "Payment Could Not Be Completed",
      preheader: "Your recent WeaveNest payment attempt did not go through.",
      bodyHtml: `
        <p>Namaste ${escapeHtml(name || "Customer")},</p>
        <p>Your payment attempt${amount ? ` of <strong>${formatInr(amount)}</strong>` : ""} could not be completed.</p>
        ${reason ? `<p><strong>Reason:</strong> ${escapeHtml(reason)}</p>` : ""}
        ${razorpayOrderId ? `<p><strong>Reference ID:</strong> ${escapeHtml(razorpayOrderId)}</p>` : ""}
        <p>No order has been placed and if any amount was debited, it will be automatically refunded by your bank within 5–7 business days. You may retry your order anytime at <a href="https://weavenest.in" style="color:#3a1c10;">weavenest.in</a>.</p>
      `,
    }),
  });
}

async function sendOrderStatusUpdateEmail({ to, name, orderNumber, status, location, note }) {
  if (!to) return { ok: false, deliveredVia: "none" };
  const cleanStatus = String(status || "").trim().toLowerCase();
  const labelMap = {
    processing: "Order Processing",
    shipped: "Order Shipped",
    delivered: "Order Delivered",
    cancelled: "Order Cancelled",
  };
  const heading = labelMap[cleanStatus] || `Order Update (${cleanStatus})`;

  return sendEmail({
    to,
    subject: `${heading} — ${orderNumber}`,
    html: wrapEmailTemplate({
      title: `${heading} (#${orderNumber})`,
      preheader: `Your WeaveNest order ${orderNumber} is now ${cleanStatus}.`,
      bodyHtml: `
        <p>Namaste ${escapeHtml(name || "Customer")},</p>
        <p>The status of your order <strong>#${escapeHtml(orderNumber)}</strong> has been updated to <strong>${escapeHtml(cleanStatus.toUpperCase())}</strong>.</p>
        ${location ? `<p><strong>Current Location:</strong> ${escapeHtml(location)}</p>` : ""}
        ${note ? `<p><strong>Note:</strong> ${escapeHtml(note)}</p>` : ""}
        <p style="margin-top:16px;">Track live updates at <a href="https://weavenest.in/track-order/${encodeURIComponent(orderNumber || "")}" style="color:#3a1c10;">Track Order</a>.</p>
      `,
    }),
  });
}

async function sendContactConfirmationEmail({ to, name, message }) {
  if (!to) return { ok: false, deliveredVia: "none" };
  return sendEmail({
    to,
    subject: "We received your message — The WeaveNest",
    html: wrapEmailTemplate({
      title: "Thank You for Contacting Us",
      preheader: "We have received your message and will reply shortly.",
      bodyHtml: `
        <p>Namaste ${escapeHtml(name || "Guest")},</p>
        <p>Thank you for reaching out to <strong>The WeaveNest</strong>. Our team has received your inquiry and will get back to you shortly.</p>
        <div style="margin:14px 0;padding:12px;background:#f4eadc;border-left:3px solid #3a1c10;">
          <strong>Your Message:</strong><br/>${escapeHtml(message)}
        </div>
        <p>Warm regards,<br/><strong>The WeaveNest Support</strong></p>
      `,
    }),
  });
}

// ==========================================
// Admin Emails
// ==========================================

async function sendAdminNewCustomerEmail({ user }) {
  const admins = getAdminRecipients();
  if (admins.length === 0 || !user) return { ok: false, deliveredVia: "none" };
  return sendEmail({
    to: admins,
    subject: `[WeaveNest Admin] New Customer Registered — ${user.full_name || user.email}`,
    html: wrapEmailTemplate({
      title: "New Customer Registration",
      bodyHtml: `
        <p>A new customer has registered on WeaveNest:</p>
        <ul style="padding-left:18px;">
          <li><strong>Name:</strong> ${escapeHtml(user.full_name)}</li>
          <li><strong>Email:</strong> ${escapeHtml(user.email)}</li>
          <li><strong>Phone:</strong> ${escapeHtml(user.phone || "N/A")}</li>
          <li><strong>User ID:</strong> ${escapeHtml(user.user_id)}</li>
        </ul>
      `,
    }),
  });
}

async function sendAdminOrderPaymentEmail({ eventType = "new_order", order, user, payment }) {
  const admins = getAdminRecipients();
  if (admins.length === 0) return { ok: false, deliveredVia: "none" };

  const titles = {
    new_order: "New Order Placed",
    payment_success: "Payment Captured",
    payment_failed: "Payment Failed Alert",
  };
  const title = titles[eventType] || "Order / Payment Notification";
  const orderRef = order?.order_number || order?.order_id || payment?.razorpay_order_id || "N/A";

  return sendEmail({
    to: admins,
    subject: `[WeaveNest Admin] ${title} — ${orderRef}`,
    html: wrapEmailTemplate({
      title,
      bodyHtml: `
        <ul style="padding-left:18px;">
          ${order?.order_number ? `<li><strong>Order Number:</strong> ${escapeHtml(order.order_number)}</li>` : ""}
          ${user ? `<li><strong>Customer:</strong> ${escapeHtml(user.full_name || "")} (${escapeHtml(user.email || "")})</li>` : ""}
          ${order?.total_amount !== undefined ? `<li><strong>Order Total:</strong> ${formatInr(order.total_amount)}</li>` : ""}
          ${payment?.amount !== undefined ? `<li><strong>Payment Amount:</strong> ${formatInr(payment.amount)}</li>` : ""}
          ${payment?.razorpay_payment_id ? `<li><strong>Razorpay Payment ID:</strong> ${escapeHtml(payment.razorpay_payment_id)}</li>` : ""}
          ${payment?.razorpay_order_id ? `<li><strong>Razorpay Order ID:</strong> ${escapeHtml(payment.razorpay_order_id)}</li>` : ""}
          ${payment?.error_description ? `<li><strong>Failure Reason:</strong> ${escapeHtml(payment.error_description)}</li>` : ""}
        </ul>
      `,
    }),
  });
}

async function sendAdminContactSubmissionEmail({ name, email, message }) {
  const admins = getAdminRecipients();
  if (admins.length === 0) return { ok: false, deliveredVia: "none" };
  return sendEmail({
    to: admins,
    replyTo: email,
    subject: `[WeaveNest Admin] Contact Form Submission — ${name}`,
    html: wrapEmailTemplate({
      title: "New Contact Form Submission",
      bodyHtml: `
        <p><strong>Name:</strong> ${escapeHtml(name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <div style="margin:12px 0;padding:12px;background:#f4eadc;border-left:3px solid #3a1c10;">
          ${escapeHtml(message)}
        </div>
      `,
    }),
  });
}

async function sendAdminLowStockAlertEmail({ products = [] }) {
  const admins = getAdminRecipients();
  if (admins.length === 0 || !Array.isArray(products) || products.length === 0) {
    return { ok: false, deliveredVia: "none" };
  }
  const rows = products
    .map(
      (p) =>
        `<li><strong>${escapeHtml(p.product_name)}</strong> (SKU: ${escapeHtml(p.sku || "N/A")}) — Remaining stock: <strong>${Number(p.stock_quantity)}</strong></li>`
    )
    .join("");

  return sendEmail({
    to: admins,
    subject: `[WeaveNest Admin] Low Stock Alert (${products.length} item${products.length > 1 ? "s" : ""})`,
    html: wrapEmailTemplate({
      title: "Low Stock Alert",
      bodyHtml: `
        <p>The following product(s) have reached low stock levels:</p>
        <ul style="padding-left:18px;">${rows}</ul>
      `,
    }),
  });
}

module.exports = {
  sendEmail,
  sendWelcomeEmail,
  sendVerificationOtpEmail,
  sendPasswordResetOtpEmail,
  sendOrderConfirmationEmail,
  sendPaymentSuccessEmail,
  sendPaymentFailureEmail,
  sendOrderStatusUpdateEmail,
  sendContactConfirmationEmail,
  sendAdminNewCustomerEmail,
  sendAdminOrderPaymentEmail,
  sendAdminContactSubmissionEmail,
  sendAdminLowStockAlertEmail,
};
