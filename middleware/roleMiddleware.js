/**
 * Role-Based Access Control (RBAC) Middleware
 * Restricts access to routes based on user role (e.g. 'admin', 'customer')
 */

/**
 * Authorize specific roles
 * @param  {...string} allowedRoles - Array or list of allowed roles (e.g. "admin", "customer")
 */
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        // Verify user is authenticated first
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required before checking permissions.",
            });
        }

        // Check if user's role is in the allowed roles list (case-insensitive)
        const userRole = String(req.user.role || "").trim().toLowerCase();
        const normalizedAllowed = allowedRoles.map((r) => String(r).trim().toLowerCase());
        if (!normalizedAllowed.includes(userRole)) {
            return res.status(403).json({
                success: false,
                message: `Access denied. Role '${req.user.role}' is not authorized. Allowed role(s): ${allowedRoles.join(", ")}`,
            });
        }

        next();
    };
};

// Convenient pre-configured helpers
const isAdmin = authorizeRoles("admin");
const isCustomer = authorizeRoles("customer");

module.exports = {
    authorizeRoles,
    isAdmin,
    isCustomer,
};
