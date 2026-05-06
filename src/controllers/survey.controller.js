const surveyService = require("../services/survey.service");

const createSurvey = async (req, res, next) => {
  try {
    const result = await surveyService.createSurvey(req.body);

    res.status(201).json({
      success: true,
      message: "Survey saved successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getSurveys = async (req, res, next) => {
  try {
    const result = await surveyService.getSurveys();

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getSurveyById = async (req, res, next) => {
  try {
    const result = await surveyService.getSurveyById(req.params.id);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Survey not found",
      });
    }

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createSurvey,
  getSurveys,
  getSurveyById,
};
