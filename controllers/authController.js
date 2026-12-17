const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const { sequelize, User, Address, Order, CartItem } = require("../model");
const { getJwtSecret, isProduction } = require("../config/env");
const { validateIndianMobile, validateEmail } = require("../utils/validation");

let jwtLib;
try {
    jwtLib = require("jsonwebtoken");
} catch (e) {
    jwtLib = null;
}

let nodemailerLib;
try {
    nodemailerLib = require("nodemailer");
} catch (e) {
    nodemailerLib = null;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERIFICATION_TTL_MS = 15 * 60 * 1000;

/**
 * Native Node.js JWT signing fallback
 */
const signTokenNative = (payload, secret, expiresInDays = 7) => {
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const exp = Math.floor(Date.now() / 1000) + expiresInDays * 24 * 60 * 60;
    const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString("base64url");
    const data = `${header}.${body}`;
    const sig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
    return `${header}.${body}.${sig}`;
};

/**
 * Generate JWT token
 */
const generateToken = (user) => {
    const payload = {
        user_id: user.user_id,
        email: user.email,
        role: user.role,
    };
    const secret = getJwtSecret();

    if (jwtLib) {
        return jwtLib.sign(payload, secret, {
            expiresIn: process.env.JWT_EXPIRES_IN || "7d",
        });
    }

    return signTokenNative(payload, secret, 7);
};

function sanitizeUser(user) {
    const userData = user.toJSON ? user.toJSON() : { ...user };
    delete userData.password_hash;
    delete userData.email_verification_code;
    delete userData.email_verification_expires;
    return userData;
}

function generateVerificationCode() {
    return String(crypto.randomInt(100000, 1000000));
}

async function sendVerificationEmail(toEmail, fullName, code) {
    const smtpHost = process.env.SMTP_HOST;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpPort = Number(process.env.SMTP_PORT || 587);

    if (nodemailerLib && smtpHost && smtpUser && smtpPass) {
        try {
            const transporter = nodemailerLib.createTransport({
                host: smtpHost,
                port: smtpPort,
                secure: smtpPort === 465,
                auth: { user: smtpUser, pass: smtpPass },
            });
            await transporter.sendMail({
                from: process.env.SMTP_FROM || `"The WeaveNest" <${smtpUser}>`,
                to: toEmail,
                subject: "Verify your WeaveNest email address",
                html: `<div style="font-family:sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #e4d6c4;background:#fdf5e9;color:#3a1c10;">
                    <h2 style="margin-top:0;">Verify Your Email</h2>
                    <p>Namaste ${fullName || "Guest"},</p>
                    <p>Use the verification code below to verify your WeaveNest account email:</p>
                    <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0;">${code}</p>
                    <p style="font-size:13px;color:#553526;">This code expires in 15 minutes.</p>
                </div>`,
            });
            return { deliveredVia: "smtp" };
        } catch (err) {
            console.warn("SMTP delivery failed, falling back to log:", err.message);
        }
    }

    if (!isProduction) {
        console.log(`[Email Verification] Code for ${toEmail}: ${code}`);
    } else {
        console.warn("[Email Verification] SMTP is not configured in production; verification email not delivered.");
    }
    return { deliveredVia: "dev_log" };
}

function extractGuestSessionId(req) {
    const headerVal = req.headers["x-cart-session"];
    if (headerVal) return String(headerVal).trim().slice(0, 120) || null;
    const cookieHeader = req.headers.cookie || "";
    for (const part of String(cookieHeader).split(";")) {
        const [k, ...rest] = part.trim().split("=");
        if (k === "weavenest_cart_session") {
            return decodeURIComponent(rest.join("=") || "").trim().slice(0, 120) || null;
        }
    }
    return null;
}

/**
 * Transfers any guest session cart items to the authenticated user on login/signup
 * without requiring an extra /api/cart/merge round-trip.
 */
async function attachGuestCartItemsToUser(req, userId) {
    const sessionId = extractGuestSessionId(req);
    if (!sessionId || !userId) return;

    const transaction = await sequelize.transaction();
    try {
        const guestItems = await CartItem.findAll({
            where: { session_id: sessionId, user_id: { [Op.is]: null } },
            transaction,
        });

        for (const gItem of guestItems) {
            const existing = await CartItem.findOne({
                where: { user_id: userId, product_id: gItem.product_id },
                transaction,
            });
            if (existing) {
                if (existing.quantity !== 1) {
                    await existing.update({ quantity: 1 }, { transaction });
                }
                await gItem.destroy({ transaction });
            } else {
                await gItem.update({ user_id: userId, session_id: null, quantity: 1 }, { transaction });
            }
        }
        await transaction.commit();
    } catch (err) {
        await transaction.rollback();
        console.warn("Guest cart attach notice:", err.message);
    }
}

// POST /api/auth/register
const register = async (req, res) => {
    try {
        const { full_name, name, email, password, confirm_password, phone } = req.body;
        const resolvedName = (full_name || name || "").trim();
        const normalizedEmail = String(email || "").trim().toLowerCase();

        if (!resolvedName || !normalizedEmail || !password) {
            return res.status(400).json({
                success: false,
                message: "Full name, email, and password are required",
            });
        }

        const emailErr = validateEmail(email);
        if (emailErr) {
            return res.status(400).json({
                success: false,
                message: emailErr,
            });
        }

        if (phone !== undefined && String(phone).trim() !== "") {
            const phoneErr = validateIndianMobile(phone, { required: true });
            if (phoneErr) {
                return res.status(400).json({
                    success: false,
                    message: phoneErr,
                });
            }
        }

        if (String(password).length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters",
            });
        }

        if (confirm_password !== undefined && String(confirm_password) !== String(password)) {
            return res.status(400).json({
                success: false,
                message: "Passwords do not match",
            });
        }

        const existingUser = await User.findOne({ where: { email: normalizedEmail } });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email is already registered. Please log in instead.",
            });
        }

        const password_hash = await bcrypt.hash(String(password), 10);

        const newUser = await User.create({
            full_name: resolvedName,
            email: normalizedEmail,
            password_hash,
            phone: phone ? String(phone).trim() : null,
            role: "customer",
            is_active: true,
            is_email_verified: true,
            email_verification_code: null,
            email_verification_expires: null,
        });

        await attachGuestCartItemsToUser(req, newUser.user_id);

        const token = generateToken(newUser);

        return res.status(201).json({
            success: true,
            message: "User registered successfully.",
            token,
            data: sanitizeUser(newUser),
        });
    } catch (error) {
        console.error("Register error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// POST /api/auth/login
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const user = await User.findOne({ where: { email: normalizedEmail } });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        if (!user.is_active) {
            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated. Please contact support.",
            });
        }

        const isMatch = await bcrypt.compare(String(password), user.password_hash);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        await attachGuestCartItemsToUser(req, user.user_id);

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            data: sanitizeUser(user),
        });
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// POST /api/auth/send-verification
const sendVerificationCode = async (req, res) => {
    try {
        const targetEmail = String(req.body?.email || req.user?.email || "").trim().toLowerCase();
        const targetUserId = req.user?.user_id || null;

        if (!targetEmail && !targetUserId) {
            return res.status(400).json({
                success: false,
                message: "Email or authenticated user is required",
            });
        }

        const user = targetUserId
            ? await User.findByPk(targetUserId)
            : await User.findOne({ where: { email: targetEmail } });

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (user.is_email_verified) {
            return res.status(200).json({
                success: true,
                message: "Email is already verified",
                data: sanitizeUser(user),
            });
        }

        const verificationCode = generateVerificationCode();
        const verificationExpires = new Date(Date.now() + VERIFICATION_TTL_MS);

        await user.update({
            email_verification_code: verificationCode,
            email_verification_expires: verificationExpires,
        });

        const delivery = await sendVerificationEmail(user.email, user.full_name, verificationCode);

        return res.status(200).json({
            success: true,
            message: `Verification code sent to ${user.email}`,
            email_verification_sent: delivery.deliveredVia === "smtp" || !isProduction,
            ...(!isProduction && delivery.deliveredVia !== "smtp"
                ? { dev_verification_code: verificationCode }
                : {}),
        });
    } catch (error) {
        console.error("Send verification error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// POST /api/auth/verify-email
const verifyEmail = async (req, res) => {
    try {
        const code = String(req.body?.code || "").trim();
        const targetEmail = String(req.body?.email || req.user?.email || "").trim().toLowerCase();
        const targetUserId = req.user?.user_id || null;

        if (!code || !/^\d{6}$/.test(code)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid 6-digit verification code",
            });
        }

        if (!targetEmail && !targetUserId) {
            return res.status(400).json({
                success: false,
                message: "Email or authenticated session is required",
            });
        }

        const user = targetUserId
            ? await User.findByPk(targetUserId)
            : await User.findOne({ where: { email: targetEmail } });

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (user.is_email_verified) {
            return res.status(200).json({
                success: true,
                message: "Email is already verified",
                data: sanitizeUser(user),
            });
        }

        if (!user.email_verification_code || user.email_verification_code !== code) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification code",
            });
        }

        if (!user.email_verification_expires || new Date(user.email_verification_expires) < new Date()) {
            return res.status(400).json({
                success: false,
                message: "Verification code has expired. Please request a new code.",
            });
        }

        await user.update({
            is_email_verified: true,
            email_verification_code: null,
            email_verification_expires: null,
        });

        return res.status(200).json({
            success: true,
            message: "Email verified successfully",
            data: sanitizeUser(user),
        });
    } catch (error) {
        console.error("Verify email error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// GET /api/auth/me (Protected)
const getMe = async (req, res) => {
    try {
        const userWithDetails = await User.findByPk(req.user.user_id, {
            attributes: {
                exclude: ["password_hash", "email_verification_code", "email_verification_expires"],
            },
            include: [
                {
                    model: Address,
                    as: "addresses",
                },
                {
                    model: Order,
                    as: "orders",
                    attributes: ["order_id", "order_number", "order_status", "total_amount", "created_at"],
                },
            ],
        });

        return res.status(200).json({
            success: true,
            message: "User profile fetched successfully",
            data: userWithDetails || sanitizeUser(req.user),
        });
    } catch (error) {
        console.error("GetMe error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// PUT /api/auth/me (Protected)
const updateMe = async (req, res) => {
    try {
        const { full_name, name, phone, password, confirm_password } = req.body;
        const user = await User.findByPk(req.user.user_id);

        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        const updates = {};
        const resolvedName = full_name !== undefined ? full_name : name;
        if (resolvedName !== undefined) {
            const cleanName = String(resolvedName).trim();
            if (!cleanName) {
                return res.status(400).json({
                    success: false,
                    message: "Full name cannot be empty",
                });
            }
            updates.full_name = cleanName;
        }
        if (phone !== undefined) {
            const rawPhone = String(phone ?? "");
            if (rawPhone.trim() !== "") {
                const phoneErr = validateIndianMobile(rawPhone, { required: true });
                if (phoneErr) {
                    return res.status(400).json({
                        success: false,
                        message: phoneErr,
                    });
                }
                updates.phone = rawPhone.trim();
            } else {
                updates.phone = null;
            }
        }
        if (password !== undefined && String(password).length > 0) {
            if (String(password).length < 6) {
                return res.status(400).json({
                    success: false,
                    message: "Password must be at least 6 characters",
                });
            }
            if (confirm_password !== undefined && String(confirm_password) !== String(password)) {
                return res.status(400).json({
                    success: false,
                    message: "Passwords do not match",
                });
            }
            updates.password_hash = await bcrypt.hash(String(password), 10);
        }

        if (Object.keys(updates).length > 0) {
            await user.update(updates);
        }

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: sanitizeUser(user),
        });
    } catch (error) {
        console.error("UpdateMe error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// POST /api/auth/forgot-password
const forgotPassword = async (req, res) => {
    try {
        const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address",
            });
        }

        const user = await User.findOne({ where: { email: cleanEmail } });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "No account found with this email address",
            });
        }

        const resetCode = generateVerificationCode();
        const resetExpires = new Date(Date.now() + VERIFICATION_TTL_MS);

        await user.update({
            email_verification_code: resetCode,
            email_verification_expires: resetExpires,
        });

        const delivery = await sendVerificationEmail(cleanEmail, user.full_name, resetCode);

        return res.status(200).json({
            success: true,
            message:
                delivery.deliveredVia === "smtp"
                    ? `Password reset OTP sent to ${cleanEmail}`
                    : isProduction
                    ? `If email delivery is unavailable, please contact support to reset your password.`
                    : `6-digit password reset code generated for ${cleanEmail}`,
            ...(!isProduction && delivery.deliveredVia !== "smtp"
                ? { dev_verification_code: resetCode }
                : {}),
        });
    } catch (error) {
        console.error("Forgot password error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// POST /api/auth/reset-password
const resetPassword = async (req, res) => {
    try {
        const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
        const code = String(req.body?.code || "").trim();
        const newPassword = String(req.body?.new_password ?? req.body?.password ?? "");
        const confirmPassword = req.body?.confirm_password;

        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
            return res.status(400).json({ success: false, message: "Valid email is required" });
        }
        if (!code || !/^\d{6}$/.test(code)) {
            return res.status(400).json({ success: false, message: "Valid 6-digit OTP code is required" });
        }
        if (newPassword.length < 6) {
            return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });
        }
        if (confirmPassword !== undefined && String(confirmPassword) !== newPassword) {
            return res.status(400).json({ success: false, message: "Passwords do not match" });
        }

        const user = await User.findOne({ where: { email: cleanEmail } });
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (!user.email_verification_code || user.email_verification_code !== code) {
            return res.status(400).json({ success: false, message: "Invalid verification code" });
        }
        if (!user.email_verification_expires || new Date(user.email_verification_expires) < new Date()) {
            return res.status(400).json({
                success: false,
                message: "Reset code has expired. Please request a new OTP.",
            });
        }

        const password_hash = await bcrypt.hash(newPassword, 10);
        await user.update({
            password_hash,
            is_email_verified: true,
            email_verification_code: null,
            email_verification_expires: null,
        });

        await attachGuestCartItemsToUser(req, user.user_id);
        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Password reset successfully",
            token,
            data: sanitizeUser(user),
        });
    } catch (error) {
        console.error("Reset password error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

module.exports = {
    register,
    login,
    sendVerificationCode,
    verifyEmail,
    forgotPassword,
    resetPassword,
    getMe,
    updateMe,
};
