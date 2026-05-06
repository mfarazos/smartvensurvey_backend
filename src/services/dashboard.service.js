const pool = require("../db/pool");

const getSummary = async () => {
  const result = await pool.query(
    `
    SELECT
      COUNT(DISTINCT s.id)::int AS total_schools,
      COUNT(DISTINCT ss.id)::int AS total_surveys,
      COUNT(DISTINCT CASE WHEN s.sector = 'private' THEN s.id END)::int AS private_schools,
      COUNT(DISTINCT CASE WHEN s.sector = 'govt' THEN s.id END)::int AS govt_schools,
      COUNT(DISTINCT CASE WHEN tr.has_transport = true THEN s.id END)::int AS schools_with_transport,
      COUNT(DISTINCT CASE WHEN tr.smartvan_interest_level IN ('4','5') THEN s.id END)::int AS hot_leads
    FROM smartvan.schools s
    LEFT JOIN smartvan.school_surveys ss ON ss.school_id = s.id
    LEFT JOIN smartvan.survey_transport_summary tr ON tr.survey_id = ss.id
    `
  );

  return result.rows[0];
};

const getGeo = async () => {
  const result = await pool.query(
    `
    SELECT *
    FROM smartvan.vw_dashboard_geo
    ORDER BY total_schools DESC
    LIMIT 100
    `
  );

  return result.rows;
};

const getSchoolIntelligence = async () => {
  const result = await pool.query(
    `
    SELECT *
    FROM smartvan.vw_dashboard_school_intelligence
    ORDER BY total_students DESC
    LIMIT 100
    `
  );

  return result.rows;
};

const getTransport = async () => {
  const result = await pool.query(
    `
    SELECT *
    FROM smartvan.vw_dashboard_transport
    ORDER BY total_vehicles DESC NULLS LAST
    LIMIT 100
    `
  );

  return result.rows;
};

module.exports = {
  getSummary,
  getGeo,
  getSchoolIntelligence,
  getTransport,
};
