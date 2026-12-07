const { Op } = require("sequelize");
const { State, Country, City, Address } = require("../model");

const POSITIVE_INT_RE = /^[1-9]\d*$/;

// GET all states (supports ?country_id=, ?search=, & ?is_active=)
const getAllStates = async (req, res) => {
    try {
        const { country_id, search, is_active } = req.query;
        const whereClause = {};

        if (country_id !== undefined && String(country_id).trim() !== "") {
            const cleanCountryId = String(country_id).trim();
            if (!POSITIVE_INT_RE.test(cleanCountryId)) {
                return res.status(400).json({ success: false, message: "Invalid country_id" });
            }
            whereClause.country_id = cleanCountryId;
        }
        if (search && String(search).trim()) {
            whereClause.state_name = { [Op.iLike]: `%${String(search).trim()}%` };
        }
        if (is_active !== undefined) whereClause.is_active = is_active === "true";

        const states = await State.findAll({
            where: whereClause,
            include: [{ model: Country, as: "country", attributes: ["country_id", "country_name", "country_code"] }],
            order: [["state_name", "ASC"]],
        });

        return res.status(200).json({ success: true, count: states.length, data: states });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET state by ID (includes country and cities)
const getStateById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid state ID" });
        }

        const state = await State.findByPk(id, {
            include: [
                { model: Country, as: "country", attributes: ["country_id", "country_name", "country_code"] },
                { model: City, as: "cities", attributes: ["city_id", "city_name"] },
            ],
        });

        if (!state) {
            return res.status(404).json({ success: false, message: "State not found" });
        }

        return res.status(200).json({ success: true, data: state });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create state
const createState = async (req, res) => {
    try {
        const { country_id, state_name, state_code, is_active } = req.body;

        if (!country_id || typeof state_name !== "string" || !state_name.trim()) {
            return res.status(400).json({ success: false, message: "country_id and state_name are required" });
        }

        const cleanCountryId = String(country_id).trim();
        if (!POSITIVE_INT_RE.test(cleanCountryId)) {
            return res.status(400).json({ success: false, message: "Invalid country_id" });
        }

        const countryExists = await Country.findByPk(cleanCountryId);
        if (!countryExists) {
            return res.status(400).json({ success: false, message: `Country with ID ${cleanCountryId} does not exist` });
        }

        const newState = await State.create({
            country_id: cleanCountryId,
            state_name: state_name.trim(),
            state_code: state_code ? String(state_code).trim().toUpperCase() : null,
            is_active: is_active ?? true,
        });

        return res.status(201).json({ success: true, message: "State created successfully", data: newState });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "State already exists in this country" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update state
const updateState = async (req, res) => {
    try {
        const { id } = req.params;

        if (!POSITIVE_INT_RE.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid state ID" });
        }

        const state = await State.findByPk(id);
        if (!state) {
            return res.status(404).json({ success: false, message: "State not found" });
        }

        const { country_id, state_name, state_code, is_active } = req.body;
        let nextCountryId = state.country_id;
        if (country_id !== undefined) {
            const cleanCountryId = String(country_id).trim();
            if (!POSITIVE_INT_RE.test(cleanCountryId)) {
                return res.status(400).json({ success: false, message: "Invalid country_id" });
            }
            if (cleanCountryId !== String(state.country_id)) {
                const countryExists = await Country.findByPk(cleanCountryId);
                if (!countryExists) {
                    return res.status(400).json({ success: false, message: `Country with ID ${cleanCountryId} does not exist` });
                }
            }
            nextCountryId = cleanCountryId;
        }

        if (state_name !== undefined && (typeof state_name !== "string" || !state_name.trim())) {
            return res.status(400).json({ success: false, message: "state_name must be a non-empty string" });
        }

        await state.update({
            country_id: nextCountryId,
            state_name: state_name !== undefined ? state_name.trim() : state.state_name,
            state_code: state_code !== undefined ? (state_code ? String(state_code).trim().toUpperCase() : null) : state.state_code,
            is_active: is_active !== undefined ? Boolean(is_active) : state.is_active,
        });

        return res.status(200).json({ success: true, message: "State updated successfully", data: state });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "State already exists in this country" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE state
const deleteState = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid state ID" });
        }

        const state = await State.findByPk(id);
        if (!state) {
            return res.status(404).json({ success: false, message: "State not found" });
        }

        const [cityCount, addressCount] = await Promise.all([
            City.count({ where: { state_id: id } }),
            Address.count({ where: { state_id: id } }),
        ]);
        if (cityCount > 0 || addressCount > 0) {
            return res.status(409).json({
                success: false,
                message: `Cannot delete state because ${cityCount} cities and ${addressCount} addresses are linked to it. Reassign or remove them first.`,
            });
        }

        await state.destroy();
        return res.status(200).json({ success: true, message: "State deleted successfully", data: { state_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all states
const deleteAllStates = async (req, res) => {
    try {
        const count = await State.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All states deleted successfully", deleted_count: count });
    } catch (error) {
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({ success: false, message: "Cannot delete all states because cities or addresses reference them" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllStates,
    getStateById,
    createState,
    updateState,
    deleteState,
    deleteAllStates,
};
