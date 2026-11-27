const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { User, Address, Order } = require("../model");

// Try loading 'jsonwebtoken'; fallback to native Node.js crypto if not installed
let jwtLib;
try {
    jwtLib = require("jsonwebtoken");
} catch (e) {
    jwtLib = null;
}

/**
 * Native Node.js JWT signing fallback
 */
const signTokenNative = (payload, secret, expiresInDays = 7) => {
    const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
    const exp = Math.floor(Date.now() / 1000) + (expiresInDays * 24 * 60 * 60);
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
    const secret = process.env.JWT_SECRET || "weavenest_super_secret_jwt_key_2026_production";

    if (jwtLib) {
        return jwtLib.sign(payload, secret, {
            expiresIn: process.env.JWT_EXPIRES_IN || "7d",
        });
    }

    return signTokenNative(payload, secret, 7);
};

// ============================================================
// POST - Register a new User
// ============================================================
const register = async (req, res) => {
    try {
        const { full_name, name, email, password, phone, role } = req.body;
        const resolvedName = full_name || name;

        // Validation
        if (!resolvedName || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Full name, email, and password are required",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check if user already exists
        const existingUser = await User.findOne({ where: { email: normalizedEmail } });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email is already registered. Please log in instead.",
            });
        }

        // Hash password
        const password_hash = await bcrypt.hash(password, 10);

        // Create user
        const newUser = await User.create({
            full_name: resolvedName.trim(),
            email: normalizedEmail,
            password_hash,
            phone: phone ? phone.trim() : null,
            role: role || "customer",
            is_active: true,
        });

        // Generate Token
        const token = generateToken(newUser);

        // Format response (hide password)
        const userData = newUser.toJSON();
        delete userData.password_hash;

        return res.status(201).json({
            success: true,
            message: "User registered successfully",
            token,
            data: userData,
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

// ============================================================
// POST - Login user
// ============================================================
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Find user by email
        const user = await User.findOne({ where: { email: normalizedEmail } });
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        // Check if account is active
        if (!user.is_active) {
            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated. Please contact support.",
            });
        }

        // Verify password
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        // Generate Token
        const token = generateToken(user);

        // Format response
        const userData = user.toJSON();
        delete userData.password_hash;

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            data: userData,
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

// ============================================================
// GET - Get Current User Profile (Protected)
// ============================================================
const getMe = async (req, res) => {
    try {
        const userWithDetails = await User.findByPk(req.user.user_id, {
            attributes: { exclude: ["password_hash"] },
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
            data: userWithDetails || req.user,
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

module.exports = {
    register,
    login,
    getMe,
};
