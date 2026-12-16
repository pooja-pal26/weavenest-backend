function validateIndianMobile(value, { required = true } = {}) {
  const raw = String(value ?? "");
  if (!raw.trim()) {
    return required ? "Mobile number is required." : "";
  }
  if (/\s/.test(raw)) {
    return "Mobile number must not contain spaces.";
  }
  if (!/^\d+$/.test(raw)) {
    return "Mobile number must contain only digits (0-9).";
  }
  if (raw.length !== 10) {
    return "Mobile number must be exactly 10 digits.";
  }
  if (!/^[6-9]/.test(raw)) {
    return "Mobile number must start with 6, 7, 8, or 9.";
  }
  return "";
}

module.exports = {
  validateIndianMobile,
};
