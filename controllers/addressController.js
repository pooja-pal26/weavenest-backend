const { Address, User, Country, State, City } = require("../model");

// Common include options to populate related location & user info
const addressIncludes = [
    {
        model: User,
        as: "user",
        attributes: ["user_id", "full_name", "email", "phone"]
    },
    {
        model: Country,
        as: "country",
        attributes: ["country_id", "country_name", "country_code"]
    },
    {
        model: State,
        as: "state",
        attributes: ["state_id", "state_name", "state_code"]
    },
    {
        model: City,
        as: "city",
        attributes: ["city_id", "city_name"]
    }
];

// GET - Fetch all addresses (supports optional ?user_id= query filter)
const getAllAddresses = async (req, res) => {
    try {
        const { user_id } = req.query;
        const whereClause = {};

        if (user_id) {
            if (!/^[1-9]\d*$/.test(user_id)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid user ID in query parameters",
                });
            }
            whereClause.user_id = user_id;
        }

        const addresses = await Address.findAll({
            where: whereClause,
            include: addressIncludes,
            order: [
                ["is_default", "DESC"],
                ["address_id", "ASC"]
            ]
        });

        return res.status(200).json({
            success: true,
            message: "Addresses fetched successfully",
            count: addresses.length,
            data: addresses,
        });
    } catch (error) {
        console.error("Error fetching addresses:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

// GET - Fetch all addresses for a specific user
const getUserAddresses = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!/^[1-9]\d*$/.test(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        const addresses = await Address.findAll({
            where: { user_id: userId },
            include: addressIncludes,
            order: [
                ["is_default", "DESC"],
                ["address_id", "ASC"]
            ]
        });

        return res.status(200).json({
            success: true,
            message: "User addresses fetched successfully",
            count: addresses.length,
            data: addresses,
        });
    } catch (error) {
        console.error("Error fetching user addresses:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

// GET - Fetch address by ID
const getAddressById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid address ID",
            });
        }

        const address = await Address.findByPk(id, {
            include: addressIncludes
        });

        if (!address) {
            return res.status(404).json({
                success: false,
                message: "Address not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Address fetched successfully",
            data: address,
        });
    } catch (error) {
        console.error("Error fetching address:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

// POST - Create new address
const createAddress = async (req, res) => {
    try {
        const {
            user_id,
            full_name,
            name,
            phone,
            country_id,
            state_id,
            city_id,
            city_name,
            city,
            state_name,
            state,
            country_name,
            country,
            address_line1,
            address_line2,
            postal_code,
            address_type,
            address_label,
            latitude,
            longitude,
            formatted_location,
            is_default,
        } = req.body;

        let resolvedCountryName = (country_name || country || "").trim() || null;
        if (!resolvedCountryName && country_id) {
            const c = await Country.findByPk(country_id);
            if (c) resolvedCountryName = c.country_name;
        }
        let resolvedStateName = (state_name || state || "").trim() || null;
        if (!resolvedStateName && state_id) {
            const s = await State.findByPk(state_id);
            if (s) resolvedStateName = s.state_name;
        }
        let resolvedCityName = (city_name || city || "").trim() || null;
        if (!resolvedCityName && city_id) {
            const ci = await City.findByPk(city_id);
            if (ci) resolvedCityName = ci.city_name;
        }
        const resolvedFullName = (full_name || name || "").trim() || null;

        // Validate required fields
        if (!user_id || !address_line1 || !postal_code || (!city_id && !resolvedCityName)) {
            return res.status(400).json({
                success: false,
                message: "user_id, address_line1, postal_code, and city are required",
            });
        }

        if (is_default !== undefined && typeof is_default !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "is_default must be a boolean",
            });
        }

        // If setting this address as default, unset any previous default address for this user
        if (is_default === true) {
            await Address.update(
                { is_default: false },
                { where: { user_id, is_default: true } }
            );
        }

        const parsedLat = latitude !== undefined && latitude !== null && latitude !== "" ? Number(latitude) : null;
        const parsedLng = longitude !== undefined && longitude !== null && longitude !== "" ? Number(longitude) : null;

        const newAddress = await Address.create({
            user_id,
            full_name: resolvedFullName,
            phone: phone ? String(phone).trim() : null,
            country_id: country_id || null,
            state_id: state_id || null,
            city_id: city_id || null,
            city_name: resolvedCityName,
            state_name: resolvedStateName,
            country_name: resolvedCountryName,
            address_line1: String(address_line1).trim(),
            address_line2: address_line2 ? String(address_line2).trim() : null,
            postal_code: String(postal_code).trim(),
            address_type: address_type || "shipping",
            address_label: address_label || "Home",
            latitude: Number.isFinite(parsedLat) ? parsedLat : null,
            longitude: Number.isFinite(parsedLng) ? parsedLng : null,
            formatted_location: formatted_location ? String(formatted_location).trim().slice(0, 255) : null,
            is_default: is_default ?? false,
        });

        // Re-fetch with populated associations (country, state, city names)
        const populatedAddress = await Address.findByPk(newAddress.address_id, {
            include: addressIncludes
        });

        return res.status(201).json({
            success: true,
            message: "Address created successfully",
            data: populatedAddress || newAddress,
        });
    } catch (error) {
        console.error("Error creating address:", error);

        // Foreign key constraint violation (invalid user, country, state, or city)
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(400).json({
                success: false,
                message: "Invalid user_id, country_id, state_id, or city_id referenced",
                detail: error.parent ? error.parent.detail : error.message
            });
        }

        if (error.name === "SequelizeValidationError") {
            return res.status(400).json({
                success: false,
                message: error.errors.map(e => e.message).join(", ")
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

// PUT - Update address
const updateAddress = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid address ID",
            });
        }

        const address = await Address.findByPk(id);
        if (!address) {
            return res.status(404).json({
                success: false,
                message: "Address not found",
            });
        }

        const {
            user_id,
            full_name,
            name,
            phone,
            country_id,
            state_id,
            city_id,
            city_name,
            city,
            state_name,
            state,
            country_name,
            country,
            address_line1,
            address_line2,
            postal_code,
            address_type,
            address_label,
            latitude,
            longitude,
            formatted_location,
            is_default
        } = req.body;

        if (is_default !== undefined && typeof is_default !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "is_default must be a boolean",
            });
        }

        const targetUserId = user_id || address.user_id;

        // If setting as default, unset any previous default address for this user
        if (is_default === true) {
            await Address.update(
                { is_default: false },
                { where: { user_id: targetUserId, is_default: true } }
            );
        }

        const nextFullName = full_name !== undefined ? full_name : name;
        const nextCityName = city_name !== undefined ? city_name : city;
        const nextStateName = state_name !== undefined ? state_name : state;
        const nextCountryName = country_name !== undefined ? country_name : country;

        let resolvedCountryName =
            nextCountryName !== undefined
                ? (nextCountryName ? String(nextCountryName).trim() : null)
                : address.country_name;
        if (!resolvedCountryName && country_id) {
            const c = await Country.findByPk(country_id);
            if (c) resolvedCountryName = c.country_name;
        }

        await address.update({
            user_id: user_id ?? address.user_id,
            full_name: nextFullName !== undefined ? (nextFullName ? String(nextFullName).trim() : null) : address.full_name,
            phone: phone !== undefined ? (phone ? String(phone).trim() : null) : address.phone,
            country_id: country_id !== undefined ? country_id : address.country_id,
            state_id: state_id !== undefined ? state_id : address.state_id,
            city_id: city_id !== undefined ? city_id : address.city_id,
            city_name: nextCityName !== undefined ? (nextCityName ? String(nextCityName).trim() : null) : address.city_name,
            state_name: nextStateName !== undefined ? (nextStateName ? String(nextStateName).trim() : null) : address.state_name,
            country_name: resolvedCountryName,
            address_line1: address_line1 !== undefined ? String(address_line1).trim() : address.address_line1,
            address_line2: address_line2 !== undefined ? (address_line2 ? String(address_line2).trim() : null) : address.address_line2,
            postal_code: postal_code !== undefined ? String(postal_code).trim() : address.postal_code,
            address_type: address_type ?? address.address_type,
            address_label: address_label ?? address.address_label,
            latitude:
                latitude !== undefined
                    ? latitude !== null && latitude !== "" && Number.isFinite(Number(latitude))
                        ? Number(latitude)
                        : null
                    : address.latitude,
            longitude:
                longitude !== undefined
                    ? longitude !== null && longitude !== "" && Number.isFinite(Number(longitude))
                        ? Number(longitude)
                        : null
                    : address.longitude,
            formatted_location:
                formatted_location !== undefined
                    ? formatted_location
                        ? String(formatted_location).trim().slice(0, 255)
                        : null
                    : address.formatted_location,
            is_default: is_default !== undefined ? is_default : address.is_default
        });

        // Re-fetch updated record with associations
        const updatedAddress = await Address.findByPk(id, {
            include: addressIncludes
        });

        return res.status(200).json({
            success: true,
            message: "Address updated successfully",
            data: updatedAddress,
        });
    } catch (error) {
        console.error("Error updating address:", error);

        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(400).json({
                success: false,
                message: "Invalid user_id, country_id, state_id, or city_id referenced",
                detail: error.parent ? error.parent.detail : error.message
            });
        }

        if (error.name === "SequelizeValidationError") {
            return res.status(400).json({
                success: false,
                message: error.errors.map(e => e.message).join(", ")
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

// PATCH - Set address as default
const setDefaultAddress = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid address ID",
            });
        }

        const address = await Address.findByPk(id);
        if (!address) {
            return res.status(404).json({
                success: false,
                message: "Address not found",
            });
        }

        // Unset previous default address for this user
        await Address.update(
            { is_default: false },
            { where: { user_id: address.user_id, is_default: true } }
        );

        // Set this address as default
        await address.update({ is_default: true });

        return res.status(200).json({
            success: true,
            message: "Address marked as default successfully",
            data: address,
        });
    } catch (error) {
        console.error("Error setting default address:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

// DELETE - Delete address by ID
const deleteAddress = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid address ID",
            });
        }

        const address = await Address.findByPk(id);
        if (!address) {
            return res.status(404).json({
                success: false,
                message: "Address not found",
            });
        }

        await address.destroy();

        return res.status(200).json({
            success: true,
            message: "Address deleted successfully",
            data: { address_id: id },
        });
    } catch (error) {
        console.error("Error deleting address:", error);

        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({
                success: false,
                message: "Cannot delete address because related orders reference this address",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message
        });
    }
};

// DELETE - Delete all addresses
const deleteAllAddresses = async (req, res) => {
    try {
        const count = await Address.destroy({ where: {} });
        return res.status(200).json({
            success: true,
            message: "All addresses deleted successfully",
            deleted_count: count,
        });
    } catch (error) {
        console.error("Error deleting all addresses:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            error: error.message,
        });
    }
};

module.exports = {
    getAllAddresses,
    getUserAddresses,
    getAddressById,
    createAddress,
    updateAddress,
    setDefaultAddress,
    deleteAddress,
    deleteAllAddresses,
};
