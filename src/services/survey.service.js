const pool = require("../db/pool");

const {
  normalizeSector,
  normalizeGender,
  normalizeTier,
  normalizeReliability,
  normalizeFollowup,
  toNumberOrNull,
  toBoolFromTransport,
  sha256,
  toBufferOrNull,
} = require("../utils/mapper");

const getProvinceId = async (client, provinceCode) => {
  if (!provinceCode) return null;

  const result = await client.query(
    `SELECT id FROM smartvan.provinces WHERE code = $1 LIMIT 1`,
    [provinceCode]
  );

  return result.rows[0]?.id || null;
};

const createSurvey = async (payload) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const schoolProfile = payload.schoolProfile || {};
    const location = payload.location || {};
    const meta = payload.meta || {};
    const category = payload.category || {};
    const transport = payload.transport || {};
    const parent = payload.parent || {};

    if (!schoolProfile.name) {
      const error = new Error("School name is required");
      error.statusCode = 400;
      throw error;
    }

    const provinceId = await getProvinceId(client, location.province);

    const locationResult = await client.query(
      `
      INSERT INTO smartvan.locations (
        province_id,
        ward_neighborhood,
        address,
        postal_code,
        area_classification,
        latitude,
        longitude,
        plus_code,
        nearest_landmark
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING id
      `,
      [
        provinceId,
        location.ward || null,
        location.address || null,
        location.postalCode || null,
        location.areaClassification || null,
        toNumberOrNull(location.latitude),
        toNumberOrNull(location.longitude),
        location.plusCode || null,
        location.landmark || null,
      ]
    );

    const locationId = locationResult.rows[0].id;

    let chainId = null;

    if (schoolProfile.chainName) {
      const chainResult = await client.query(
        `
        INSERT INTO smartvan.school_chains (name, website)
        VALUES ($1, $2)
        ON CONFLICT (name)
        DO UPDATE SET website = COALESCE(EXCLUDED.website, smartvan.school_chains.website)
        RETURNING id
        `,
        [schoolProfile.chainName, schoolProfile.website || null]
      );

      chainId = chainResult.rows[0].id;
    }

    const schoolResult = await client.query(
      `
      INSERT INTO smartvan.schools (
        canonical_name,
        emis_registration_no,
        year_established,
        website,
        sector,
        gender_composition,
        curriculum_board,
        chain_id
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING id
      `,
      [
        schoolProfile.name,
        schoolProfile.emis || null,
        toNumberOrNull(schoolProfile.estYear),
        schoolProfile.website || null,
        normalizeSector(schoolProfile.sector),
        normalizeGender(schoolProfile.genderComposition),
        schoolProfile.curriculum || null,
        chainId,
      ]
    );

    const schoolId = schoolResult.rows[0].id;

    const branchResult = await client.query(
      `
      INSERT INTO smartvan.school_branches (
        school_id,
        branch_name,
        location_id,
        official_phone,
        principal_name,
        principal_phone,
        is_main_branch
      )
      VALUES ($1,$2,$3,$4,$5,$6,true)
      RETURNING id
      `,
      [
        schoolId,
        schoolProfile.name,
        locationId,
        schoolProfile.phone || null,
        schoolProfile.principal || null,
        schoolProfile.principalPhone || null,
      ]
    );

    const branchId = branchResult.rows[0].id;

    const surveyCode = meta.surveyID || `SV-${Date.now()}`;

    const surveyResult = await client.query(
      `
      INSERT INTO smartvan.school_surveys (
        survey_code,
        school_id,
        branch_id,
        survey_date,
        cooperation_level,
        reliability,
        followup,
        notes,
        raw_payload
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING id
      `,
      [
        surveyCode,
        schoolId,
        branchId,
        meta.surveyDate || new Date(),
        meta.cooperation || null,
        normalizeReliability(meta.reliability),
        normalizeFollowup(meta.followup),
        meta.notes || null,
        payload,
      ]
    );

    const surveyId = surveyResult.rows[0].id;

    await client.query(
      `
      INSERT INTO smartvan.survey_school_profile (
        survey_id,
        tier,
        shift_system,
        time_start,
        time_end
      )
      VALUES ($1,$2,$3,$4,$5)
      `,
      [
        surveyId,
        normalizeTier(category.tier),
        category.shift || null,
        category.timeStart || null,
        category.timeEnd || null,
      ]
    );

    const fees = category.fees || {};

    for (const [levelCode, monthlyFee] of Object.entries(fees)) {
      if (monthlyFee !== undefined && monthlyFee !== null && monthlyFee !== "") {
        await client.query(
          `
          INSERT INTO smartvan.survey_fee_structure (
            survey_id,
            level_code,
            monthly_fee_pkr
          )
          VALUES ($1,$2,$3)
          ON CONFLICT (survey_id, level_code)
          DO UPDATE SET monthly_fee_pkr = EXCLUDED.monthly_fee_pkr
          `,
          [surveyId, levelCode, toNumberOrNull(monthlyFee)]
        );
      }
    }

    await client.query(
      `
      INSERT INTO smartvan.survey_transport_summary (
        survey_id,
        has_transport,
        transport_student_percent,
        avg_transport_fee_pkr,
        service_radius_km,
        route_management_method,
        smartvan_interest_level,
        willingness_to_pay_per_van
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      `,
      [
        surveyId,
        toBoolFromTransport(transport.hasTransport),
        toNumberOrNull(transport.transportPct),
        toNumberOrNull(transport.avgFee),
        toNumberOrNull(transport.radiusKm),
        transport.routeManagement || null,
        transport.interestLevel || null,
        transport.willingnessToPayPerVan || null,
      ]
    );

    if (parent.phone || parent.email || parent.name) {
      const parentContactResult = await client.query(
        `
        INSERT INTO pii.parent_contacts (
          full_name,
          phone_encrypted,
          email_encrypted,
          phone_hash,
          email_hash,
          relationship
        )
        VALUES ($1,$2,$3,$4,$5,$6)
        ON CONFLICT (phone_hash)
        DO UPDATE SET
          full_name = EXCLUDED.full_name,
          email_encrypted = EXCLUDED.email_encrypted,
          email_hash = EXCLUDED.email_hash,
          relationship = EXCLUDED.relationship
        RETURNING id
        `,
        [
          parent.name || null,
          toBufferOrNull(parent.phone),
          toBufferOrNull(parent.email),
          sha256(parent.phone),
          sha256(parent.email),
          parent.relationship || null,
        ]
      );

      const parentContactId = parentContactResult.rows[0].id;

      const parentProfileResult = await client.query(
        `
        INSERT INTO smartvan.parent_profiles (
          parent_contact_id,
          school_id,
          branch_id,
          home_area,
          income_bracket,
          profession,
          number_of_children,
          tracking_app_used,
          willingness_to_pay_app,
          preferred_payment_method,
          consent_given
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true)
        ON CONFLICT (parent_contact_id)
        DO UPDATE SET
          school_id = EXCLUDED.school_id,
          branch_id = EXCLUDED.branch_id,
          home_area = EXCLUDED.home_area,
          income_bracket = EXCLUDED.income_bracket,
          profession = EXCLUDED.profession,
          number_of_children = EXCLUDED.number_of_children,
          tracking_app_used = EXCLUDED.tracking_app_used,
          willingness_to_pay_app = EXCLUDED.willingness_to_pay_app,
          preferred_payment_method = EXCLUDED.preferred_payment_method
        RETURNING id
        `,
        [
          parentContactId,
          schoolId,
          branchId,
          parent.area || null,
          parent.income || null,
          parent.profession || null,
          toNumberOrNull(parent.numChildren),
          parent.trackingAppUsed ? parent.trackingAppUsed !== "no" : null,
          parent.willingnessToPayApp || null,
          parent.paymentMethod || null,
        ]
      );

      const parentProfileId = parentProfileResult.rows[0].id;

      await client.query(
        `
        INSERT INTO smartvan.survey_parent_responses (
          survey_id,
          parent_profile_id,
          income_bracket,
          profession,
          number_of_children,
          tracking_app_used,
          willingness_to_pay_app,
          preferred_payment_method,
          consent_given
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true)
        `,
        [
          surveyId,
          parentProfileId,
          parent.income || null,
          parent.profession || null,
          toNumberOrNull(parent.numChildren),
          parent.trackingAppUsed ? parent.trackingAppUsed !== "no" : null,
          parent.willingnessToPayApp || null,
          parent.paymentMethod || null,
        ]
      );
    }

    await client.query("COMMIT");

    return {
      surveyId,
      surveyCode,
      schoolId,
      branchId,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create survey error:", error);
    throw error;
  } finally {
    client.release();
  }
};

const getSurveys = async () => {
  const result = await pool.query(
    `
    SELECT
      ss.id,
      ss.survey_code,
      ss.survey_date,
      ss.status,
      s.canonical_name AS school_name,
      s.sector,
      tr.has_transport,
      tr.smartvan_interest_level,
      ss.submitted_at
    FROM smartvan.school_surveys ss
    JOIN smartvan.schools s ON s.id = ss.school_id
    LEFT JOIN smartvan.survey_transport_summary tr ON tr.survey_id = ss.id
    ORDER BY ss.submitted_at DESC
    LIMIT 100
    `
  );

  return result.rows;
};

const getSurveyById = async (id) => {
  const result = await pool.query(
    `
    SELECT
      ss.*,
      s.canonical_name AS school_name,
      s.sector,
      sb.principal_name,
      sb.official_phone
    FROM smartvan.school_surveys ss
    JOIN smartvan.schools s ON s.id = ss.school_id
    LEFT JOIN smartvan.school_branches sb ON sb.id = ss.branch_id
    WHERE ss.id = $1
    LIMIT 1
    `,
    [id]
  );

  return result.rows[0] || null;
};

module.exports = {
  createSurvey,
  getSurveys,
  getSurveyById,
};
