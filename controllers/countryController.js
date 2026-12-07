const { Country, State, Address } = require("../model");

// GET all countries (supports ?is_active=true/false)
const getAllCountries = async (req, res) => {
    try {
        const { is_active } = req.query;
        const whereClause = {};
        if (is_active !== undefined) {
            whereClause.is_active = is_active === "true";
        }

        const countries = await Country.findAll({
            where: whereClause,
            order: [["country_name", "ASC"]],
        });

        return res.status(200).json({
            success: true,
            message: "Countries fetched successfully",
            count: countries.length,
            data: countries,
        });
    } catch (error) {
        console.error("Error fetching countries:", error);
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET country by ID (includes its states)
const getCountryById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid country ID" });
        }

        const country = await Country.findByPk(id, {
            include: [{ model: State, as: "states", attributes: ["state_id", "state_name", "state_code"] }],
        });

        if (!country) {
            return res.status(404).json({ success: false, message: "Country not found" });
        }

        return res.status(200).json({ success: true, message: "Country fetched successfully", data: country });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create country
const createCountry = async (req, res) => {
    try {
        const { country_name, country_code, phone_code, is_active } = req.body;

        if (!country_name || !country_name.trim()) {
            return res.status(400).json({ success: false, message: "country_name is required" });
        }

        const newCountry = await Country.create({
            country_name: country_name.trim(),
            country_code: country_code ? country_code.trim().toUpperCase() : null,
            phone_code: phone_code ? phone_code.trim() : null,
            is_active: is_active ?? true,
        });

        return res.status(201).json({ success: true, message: "Country created successfully", data: newCountry });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "Country name or code already exists" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update country
const updateCountry = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid country ID" });
        }

        const country = await Country.findByPk(id);
        if (!country) {
            return res.status(404).json({ success: false, message: "Country not found" });
        }

        const { country_name, country_code, phone_code, is_active } = req.body;
        if (country_name !== undefined && (typeof country_name !== "string" || !country_name.trim())) {
            return res.status(400).json({ success: false, message: "country_name must be a non-empty string" });
        }

        await country.update({
            country_name: country_name !== undefined ? country_name.trim() : country.country_name,
            country_code: country_code !== undefined ? (country_code ? String(country_code).trim().toUpperCase() : null) : country.country_code,
            phone_code: phone_code !== undefined ? (phone_code ? String(phone_code).trim() : null) : country.phone_code,
            is_active: is_active !== undefined ? Boolean(is_active) : country.is_active,
        });

        return res.status(200).json({ success: true, message: "Country updated successfully", data: country });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "Country name or code already exists" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE country
const deleteCountry = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid country ID" });
        }

        const country = await Country.findByPk(id);
        if (!country) {
            return res.status(404).json({ success: false, message: "Country not found" });
        }

        const [stateCount, addressCount] = await Promise.all([
            State.count({ where: { country_id: id } }),
            Address.count({ where: { country_id: id } }),
        ]);
        if (stateCount > 0 || addressCount > 0) {
            return res.status(409).json({
                success: false,
                message: `Cannot delete country because ${stateCount} states and ${addressCount} addresses are linked to it. Reassign or remove them first.`,
            });
        }

        await country.destroy();
        return res.status(200).json({ success: true, message: "Country deleted successfully", data: { country_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all countries
const deleteAllCountries = async (req, res) => {
    try {
        const count = await Country.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All countries deleted successfully", deleted_count: count });
    } catch (error) {
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({ success: false, message: "Cannot delete all countries because states/addresses reference them" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllCountries,
    getCountryById,
    createCountry,
    updateCountry,
    deleteCountry,
    deleteAllCountries,
};
