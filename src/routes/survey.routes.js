const router = require("express").Router();
const surveyController = require("../controllers/survey.controller");

router.post("/", surveyController.createSurvey);
router.get("/", surveyController.getSurveys);
router.get("/:id", surveyController.getSurveyById);

module.exports = router;
