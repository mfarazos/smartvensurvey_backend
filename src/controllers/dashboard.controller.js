const dashboardService = require("../services/dashboard.service");

const getSummary = async (req, res, next) => {
  try {
    const result = await dashboardService.getSummary();

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getGeo = async (req, res, next) => {
  try {
    const result = await dashboardService.getGeo();

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getSchoolIntelligence = async (req, res, next) => {
  try {
    const result = await dashboardService.getSchoolIntelligence();

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

const getTransport = async (req, res, next) => {
  try {
    const result = await dashboardService.getTransport();

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSummary,
  getGeo,
  getSchoolIntelligence,
  getTransport,
};
