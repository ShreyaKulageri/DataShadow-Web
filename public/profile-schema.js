(function attachProfileSummarySchema(root, createSchema) {
  const schema = createSchema();
  if (typeof module === "object" && module.exports) {
    module.exports = schema;
  } else {
    root.DataShadowProfileSchema = schema;
  }
})(globalThis, function createProfileSummarySchema() {
  const fields = Object.freeze(["ageBand", "hasEmail", "hasPhone", "profileCompleteness"]);
  const ageBands = Object.freeze(["unknown", "under-18", "18-34", "35-54", "55-plus"]);

  function create(ageBand, hasEmail, hasPhone, profileCompleteness) {
    return { ageBand, hasEmail, hasPhone, profileCompleteness };
  }

  function validate(summary) {
    if (!summary || typeof summary !== "object" || Array.isArray(summary)) {
      return { valid: false, error: "Expected a JSON object." };
    }

    const keys = Object.keys(summary);
    if (keys.length !== fields.length || !fields.every((field) => Object.prototype.hasOwnProperty.call(summary, field))) {
      return { valid: false, error: "Only ageBand, hasEmail, hasPhone, and profileCompleteness are accepted." };
    }
    if (!ageBands.includes(summary.ageBand)) {
      return { valid: false, error: "ageBand must be one of the approved categories." };
    }
    if (typeof summary.hasEmail !== "boolean" || typeof summary.hasPhone !== "boolean") {
      return { valid: false, error: "hasEmail and hasPhone must be booleans." };
    }
    if (!Number.isInteger(summary.profileCompleteness) || summary.profileCompleteness < 0 || summary.profileCompleteness > 5) {
      return { valid: false, error: "profileCompleteness must be an integer from 0 to 5." };
    }

    return { valid: true };
  }

  return Object.freeze({
    endpoint: "/api/profile-summary",
    method: "POST",
    fields,
    ageBands,
    create,
    validate
  });
});
