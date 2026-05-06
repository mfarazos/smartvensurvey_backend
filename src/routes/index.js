const router = require("express").Router();

const surveyRoutes = require("./survey.routes");
const dashboardRoutes = require("./dashboard.routes");

router.use("/surveys", surveyRoutes);
router.use("/dashboard", dashboardRoutes);

module.exports = router;
