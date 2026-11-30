const crypto = require("crypto");
const { User } = require("../model");
const { isAdmin, authorizeRoles } = require("./roleMiddleware");

// Try loading 'jsonwebtoken' if installed; otherwise fallback to native Node.js crypto
let jwtLib;
try {
    jwtLib = require("jsonwebtoken");
} catch (e) {
    jwtLib = null;
}

/**
 * Native Node.js JWT verification fallback
 */
const verifyTokenNative = (token, secret) => {
    const parts = token.split(".");
    if (parts.length !== 3) throw new Error("Invalid token format");

    const [headerB64, payloadB64, signatureB64] = parts;
    const data = `${headerB64}.${payloadB64}`;

    const expectedSig = crypto
        .createHmac("sha256", secret)
        .update(data)
        .digest("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");

    if (signatureB64 !== expectedSig) {
        throw new Error("Invalid token signature");
    }

    const payloadJson = Buffer.from(payloadB64, "base64url").toString("utf8");
    const payload = JSON.parse(payloadJson);

    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
        const expErr = new Error("Token expired");
        expErr.name = "TokenExpiredError";
        throw expErr;
    }

    return payload;
};

/**
 * Protect middleware
 * Validates the JWT Bearer token from the Authorization header
 * and attaches the authenticated user to req.user.
 */
const protect = async (req, res, next) => {
    try {
        let token;

        // Extract token: handles both "Bearer <token>" and raw "<token>"
        if (req.headers.authorization) {
            const authHeader = req.headers.authorization.trim();
            if (authHeader.startsWith("Bearer ") || authHeader.startsWith("bearer ")) {
                token = authHeader.split(" ")[1];
            } else {
                // Also accept raw token without the 'Bearer ' prefix for developer convenience
                token = authHeader;
            }
        }

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Not authorized. Please provide a valid Bearer token.",
            });
        }

        const secret = process.env.JWT_SECRET || "weavenest_super_secret_jwt_key_2026_production";

        // Verify token using jsonwebtoken or native crypto fallback
        const decoded = jwtLib
            ? jwtLib.verify(token, secret)
            : verifyTokenNative(token, secret);

        // Fetch user from DB (exclude password hash)
        const user = await User.findByPk(decoded.user_id, {
            attributes: { exclude: ["password_hash"] },
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User belonging to this token no longer exists.",
            });
        }

        if (!user.is_active) {
            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated. Please contact support.",
            });
        }

        // Attach user to request
        req.user = user;
        next();
    } catch (error) {
        console.error("Auth middleware error:", error.message);

        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Your session has expired. Please log in again.",
            });
        }

        return res.status(401).json({
            success: false,
            message: "Invalid token. Authorization failed.",
        });
    }
};

/**
 * Optional auth middleware: attaches req.user if a valid Bearer token is sent,
 * otherwise lets guest requests continue smoothly without failing.
 */
const attachOptionalUser = async (req, res, next) => {
    try {
        let token;
        if (req.headers.authorization) {
            const authHeader = req.headers.authorization.trim();
            token =
                authHeader.startsWith("Bearer ") || authHeader.startsWith("bearer ")
                    ? authHeader.split(" ")[1]
                    : authHeader;
        } else if (req.headers.cookie) {
            const match = req.headers.cookie.match(/(?:^|;\s*)weavenest_token=([^;]+)/);
            if (match && match[1]) {
                token = decodeURIComponent(match[1]);
            }
        }

        if (!token) return next();

        const secret = process.env.JWT_SECRET || "weavenest_super_secret_jwt_key_2026_production";
        const decoded = jwtLib
            ? jwtLib.verify(token, secret)
            : verifyTokenNative(token, secret);

        const user = await User.findByPk(decoded.user_id, {
            attributes: { exclude: ["password_hash"] },
        });
        if (user && user.is_active) {
            req.user = user;
        }
    } catch {
        // Ignore invalid/expired token for optional guest-capable endpoints
    }
    return next();
};

module.exports = {
    protect,
    attachOptionalUser,
    isAdmin,
    authorizeRoles,
};
