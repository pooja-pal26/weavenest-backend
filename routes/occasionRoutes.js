const express = require("express");
const router = express.Router();

const {
  getAllOccasions,
  getOccasionById,
  createOccasion,
  updateOccasion,
  deleteOccasion,
} = require("../controllers/occasionController");

router.get("/", getAllOccasions);
router.get("/:id", getOccasionById);
router.post("/", createOccasion);
router.put("/:id", updateOccasion);
router.delete("/:id", deleteOccasion);

module.exports = router;
