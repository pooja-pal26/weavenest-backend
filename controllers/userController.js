const { User, Address, Order } = require("../model");
const bcrypt = require("bcryptjs");

// GET - Fetch all users
const getAllUsers = async (req, res) => {
    try {
        const users = await User.findAll({
            attributes: { exclude: ["password_hash"] },
            order: [["user_id", "ASC"]],
        });

        return res.status(200).json({
            success: true,
            message: "Users fetched successfully",
            count: users.length,
            data: users,
        });
    } catch (error) {
        console.error("Error fetching users:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// GET - Fetch user by ID
const getUserById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        const user = await User.findByPk(id, {
            attributes: { exclude: ["password_hash"] },
            include: [
                { model: Address, as: "addresses" },
                { model: Order, as: "orders", attributes: ["order_id", "order_number", "order_status", "total_amount", "created_at"] },
            ],
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "User fetched successfully",
            data: user,
        });
    } catch (error) {
        console.error("Error fetching user:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// POST - Create new user
const createUser = async (req, res) => {
    try {
        const { full_name, name, email, password, phone, role, is_active } = req.body;
        const resolvedName = full_name || name;

        if (!resolvedName || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Full name, email and password are required",
            });
        }

        const existing = await User.findOne({ where: { email: email.trim().toLowerCase() } });
        if (existing) {
            return res.status(409).json({
                success: false,
                message: "Email already exists",
            });
        }

        const password_hash = await bcrypt.hash(password, 10);

        const newUser = await User.create({
            full_name: resolvedName.trim(),
            email: email.trim().toLowerCase(),
            password_hash,
            phone: phone ? phone.trim() : null,
            role: role || "customer",
            is_active: is_active ?? true,
        });

        const userData = newUser.toJSON();
        delete userData.password_hash;

        return res.status(201).json({
            success: true,
            message: "User created successfully",
            data: userData,
        });
    } catch (error) {
        console.error("Error creating user:", error);

        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Email already exists",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// PUT - Update user by ID
const updateUser = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        const user = await User.findByPk(id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        const { full_name, name, email, phone, role, is_active, password } = req.body;
        const resolvedName = full_name !== undefined ? full_name : name;

        if (email && email.trim().toLowerCase() !== user.email) {
            const duplicate = await User.findOne({ where: { email: email.trim().toLowerCase() } });
            if (duplicate) {
                return res.status(409).json({
                    success: false,
                    message: "Email already exists",
                });
            }
        }

        const updateData = {};
        if (resolvedName !== undefined) updateData.full_name = resolvedName.trim();
        if (email !== undefined) updateData.email = email.trim().toLowerCase();
        if (phone !== undefined) updateData.phone = phone ? phone.trim() : null;
        if (role !== undefined) updateData.role = role;
        if (is_active !== undefined) updateData.is_active = is_active;
        if (password) {
            updateData.password_hash = await bcrypt.hash(password, 10);
        }

        await user.update(updateData);

        const updatedUser = await User.findByPk(id, {
            attributes: { exclude: ["password_hash"] },
        });

        return res.status(200).json({
            success: true,
            message: "User updated successfully",
            data: updatedUser,
        });
    } catch (error) {
        console.error("Error updating user:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// DELETE - Delete user by ID
const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        const user = await User.findByPk(id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        await user.destroy();

        return res.status(200).json({
            success: true,
            message: "User deleted successfully",
            data: { user_id: id },
        });
    } catch (error) {
        console.error("Error deleting user:", error);

        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Cannot delete user because related orders or records exist",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

// DELETE - Delete all users
const deleteAllUsers = async (req, res) => {
    try {
        const count = await User.destroy({ where: {} });
        return res.status(200).json({
            success: true,
            message: "All users deleted successfully",
            deleted_count: count,
        });
    } catch (error) {
        console.error("Error deleting all users:", error);
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Cannot delete all users because related records (orders, addresses) reference them",
            });
        }
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

module.exports = {
    getAllUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser,
    deleteAllUsers,
};
