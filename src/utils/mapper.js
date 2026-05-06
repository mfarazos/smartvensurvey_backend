const crypto = require("crypto");

const normalizeSector = (sector) => {
  const map = {
    private: "private",
    govt: "govt",
    "semi-govt": "semi_govt",
    army: "army",
    ngo: "ngo_trust",
    deeni: "deeni_madrassa",
  };

  return map[sector] || "other";
};

const normalizeGender = (gender) => {
  const map = {
    boys: "boys",
    girls: "girls",
    "co-ed": "co_ed",
    separate: "separate_sections",
  };

  return map[gender] || "unknown";
};

const normalizeTier = (tier) => {
  const map = {
    elite: "elite",
    premium: "premium",
    mid: "mid_range",
    affordable: "affordable",
    "low-cost": "low_cost",
    free: "free_govt",
  };

  return map[tier] || "unknown";
};

const normalizeReliability = (value) => {
  const map = {
    verified: "verified_documents",
    stated: "self_stated",
    estimated: "estimated",
  };

  return map[value] || "unknown";
};

const normalizeFollowup = (value) => {
  const map = {
    no: "none",
    "yes-data": "missing_data",
    "yes-demo": "demo_requested",
    "yes-hot": "hot_lead",
  };

  return map[value] || "none";
};

const toNumberOrNull = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const number = Number(value);
  return Number.isNaN(number) ? null : number;
};

const toBoolFromTransport = (value) => {
  if (!value) return null;
  return value !== "no";
};

const sha256 = (value) => {
  if (!value) return null;
  return crypto.createHash("sha256").update(String(value)).digest("hex");
};

const toBufferOrNull = (value) => {
  if (!value) return null;
  return Buffer.from(String(value), "utf8");
};

module.exports = {
  normalizeSector,
  normalizeGender,
  normalizeTier,
  normalizeReliability,
  normalizeFollowup,
  toNumberOrNull,
  toBoolFromTransport,
  sha256,
  toBufferOrNull,
};
