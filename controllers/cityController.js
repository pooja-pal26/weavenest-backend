const { Op } = require("sequelize");
const { City, State, Country, Address } = require("../model");

const POSITIVE_INT_RE = /^[1-9]\d*$/;
const cityInclude = [
    {
        model: State,
        as: "state",
        attributes: ["state_id", "state_name", "country_id"],
        include: [{ model: Country, as: "country", attributes: ["country_id", "country_name"] }],
    },
];

// GET all cities (supports ?state_id=, ?country_id=, ?search=, & ?is_active=)
const getAllCities = async (req, res) => {
    try {
        const { state_id, country_id, search, is_active } = req.query;
        const whereClause = {};
        const stateInclude = {
            model: State,
            as: "state",
            attributes: ["state_id", "state_name", "country_id"],
            include: [{ model: Country, as: "country", attributes: ["country_id", "country_name"] }],
        };

        if (state_id !== undefined && String(state_id).trim() !== "") {
            const cleanStateId = String(state_id).trim();
            if (!POSITIVE_INT_RE.test(cleanStateId)) {
                return res.status(400).json({ success: false, message: "Invalid state_id" });
            }
            whereClause.state_id = cleanStateId;
        }

        if (country_id !== undefined && String(country_id).trim() !== "") {
            const cleanCountryId = String(country_id).trim();
            if (!POSITIVE_INT_RE.test(cleanCountryId)) {
                return res.status(400).json({ success: false, message: "Invalid country_id" });
            }
            stateInclude.where = { country_id: cleanCountryId };
        }

        if (search && String(search).trim()) {
            whereClause.city_name = { [Op.iLike]: `%${String(search).trim()}%` };
        }

        if (is_active !== undefined) whereClause.is_active = is_active === "true";

        const cities = await City.findAll({
            where: whereClause,
            include: [stateInclude],
            order: [["city_name", "ASC"]],
        });

        return res.status(200).json({ success: true, count: cities.length, data: cities });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// GET city by ID
const getCityById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!POSITIVE_INT_RE.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid city ID" });
        }

        const city = await City.findByPk(id, {
            include: cityInclude,
        });

        if (!city) {
            return res.status(404).json({ success: false, message: "City not found" });
        }

        return res.status(200).json({ success: true, data: city });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// POST create city
const createCity = async (req, res) => {
    try {
        const { state_id, city_name, is_active } = req.body;

        if (!state_id || typeof city_name !== "string" || !city_name.trim()) {
            return res.status(400).json({ success: false, message: "state_id and city_name are required" });
        }

        const cleanStateId = String(state_id).trim();
        if (!POSITIVE_INT_RE.test(cleanStateId)) {
            return res.status(400).json({ success: false, message: "Invalid state_id" });
        }

        const stateExists = await State.findByPk(cleanStateId);
        if (!stateExists) {
            return res.status(400).json({ success: false, message: `State with ID ${cleanStateId} does not exist` });
        }

        const newCity = await City.create({
            state_id: cleanStateId,
            city_name: city_name.trim(),
            is_active: is_active ?? true,
        });

        const populatedCity = await City.findByPk(newCity.city_id, { include: cityInclude });

        return res.status(201).json({
            success: true,
            message: "City created successfully",
            data: populatedCity || newCity,
        });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "City already exists in this state" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// PUT update city
const updateCity = async (req, res) => {
    try {
        const { id } = req.params;

        if (!POSITIVE_INT_RE.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid city ID" });
        }

        const city = await City.findByPk(id);
        if (!city) {
            return res.status(404).json({ success: false, message: "City not found" });
        }

        const { state_id, city_name, is_active } = req.body;
        let nextStateId = city.state_id;
        if (state_id !== undefined) {
            const cleanStateId = String(state_id).trim();
            if (!POSITIVE_INT_RE.test(cleanStateId)) {
                return res.status(400).json({ success: false, message: "Invalid state_id" });
            }
            if (cleanStateId !== String(city.state_id)) {
                const stateExists = await State.findByPk(cleanStateId);
                if (!stateExists) {
                    return res.status(400).json({ success: false, message: `State with ID ${cleanStateId} does not exist` });
                }
            }
            nextStateId = cleanStateId;
        }

        if (city_name !== undefined && (typeof city_name !== "string" || !city_name.trim())) {
            return res.status(400).json({ success: false, message: "city_name must be a non-empty string" });
        }

        await city.update({
            state_id: nextStateId,
            city_name: city_name !== undefined ? city_name.trim() : city.city_name,
            is_active: is_active !== undefined ? Boolean(is_active) : city.is_active,
        });

        const updatedCity = await City.findByPk(id, { include: cityInclude });

        return res.status(200).json({
            success: true,
            message: "City updated successfully",
            data: updatedCity || city,
        });
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ success: false, message: "City already exists in this state" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE city
const deleteCity = async (req, res) => {
    try {
        const { id } = req.params;

        if (!POSITIVE_INT_RE.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid city ID" });
        }

        const city = await City.findByPk(id);
        if (!city) {
            return res.status(404).json({ success: false, message: "City not found" });
        }

        const addressCount = await Address.count({ where: { city_id: id } });
        if (addressCount > 0) {
            return res.status(409).json({
                success: false,
                message: `Cannot delete city because ${addressCount} addresses are linked to it. Reassign or remove addresses first.`,
            });
        }

        await city.destroy();
        return res.status(200).json({ success: true, message: "City deleted successfully", data: { city_id: id } });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

// DELETE all cities
const deleteAllCities = async (req, res) => {
    try {
        const count = await City.destroy({ where: {} });
        return res.status(200).json({ success: true, message: "All cities deleted successfully", deleted_count: count });
    } catch (error) {
        if (error.name === "SequelizeForeignKeyConstraintError") {
            return res.status(409).json({ success: false, message: "Cannot delete all cities because addresses reference them" });
        }
        return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
    }
};

module.exports = {
    getAllCities,
    getCityById,
    createCity,
    updateCity,
    deleteCity,
    deleteAllCities,
};
