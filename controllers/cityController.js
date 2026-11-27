const { City, State, Country } = require("../model");

// GET all cities (supports ?state_id= & ?is_active=)
const getAllCities = async (req, res) => {
    try {
        const { state_id, is_active } = req.query;
        const whereClause = {};

        if (state_id) whereClause.state_id = state_id;
        if (is_active !== undefined) whereClause.is_active = is_active === "true";

        const cities = await City.findAll({
            where: whereClause,
            include: [
                {
                    model: State,
                    as: "state",
                    attributes: ["state_id", "state_name", "country_id"],
                    include: [{ model: Country, as: "country", attributes: ["country_id", "country_name"] }],
                },
            ],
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

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid city ID" });
        }

        const city = await City.findByPk(id, {
            include: [
                {
                    model: State,
                    as: "state",
                    attributes: ["state_id", "state_name", "country_id"],
                    include: [{ model: Country, as: "country", attributes: ["country_id", "country_name"] }],
                },
            ],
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

        if (!state_id || !city_name || !city_name.trim()) {
            return res.status(400).json({ success: false, message: "state_id and city_name are required" });
        }

        const stateExists = await State.findByPk(state_id);
        if (!stateExists) {
            return res.status(400).json({ success: false, message: `State with ID ${state_id} does not exist` });
        }

        const newCity = await City.create({
            state_id,
            city_name: city_name.trim(),
            is_active: is_active ?? true,
        });

        return res.status(201).json({ success: true, message: "City created successfully", data: newCity });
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

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid city ID" });
        }

        const city = await City.findByPk(id);
        if (!city) {
            return res.status(404).json({ success: false, message: "City not found" });
        }

        const { state_id, city_name, is_active } = req.body;
        if (state_id && state_id !== city.state_id) {
            const stateExists = await State.findByPk(state_id);
            if (!stateExists) {
                return res.status(400).json({ success: false, message: `State with ID ${state_id} does not exist` });
            }
        }

        await city.update({
            state_id: state_id ?? city.state_id,
            city_name: city_name !== undefined ? city_name.trim() : city.city_name,
            is_active: is_active !== undefined ? is_active : city.is_active,
        });

        return res.status(200).json({ success: true, message: "City updated successfully", data: city });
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

        if (!/^[1-9]\d*$/.test(id)) {
            return res.status(400).json({ success: false, message: "Invalid city ID" });
        }

        const city = await City.findByPk(id);
        if (!city) {
            return res.status(404).json({ success: false, message: "City not found" });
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
