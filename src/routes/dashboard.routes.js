const router = require("express").Router();
const dashboardController = require("../controllers/dashboard.controller");

router.get("/summary", dashboardController.getSummary);
router.get("/geo", dashboardController.getGeo);
router.get("/school-intelligence", dashboardController.getSchoolIntelligence);
router.get("/transport", dashboardController.getTransport);

module.exports = router;
