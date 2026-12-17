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

function validateEmail(value) {
  const raw = String(value ?? "");
  if (!raw.trim()) {
    return "Email address is required.";
  }
  if (/\s/.test(raw)) {
    return "Email address must not contain spaces.";
  }
  const atParts = raw.split("@");
  if (atParts.length !== 2) {
    return "Email address must include a single @ symbol.";
  }
  const [local, domain] = atParts;
  if (!local || !domain) {
    return "Please enter a valid username and domain (e.g., user@example.com).";
  }
  if (
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..") ||
    !/^[A-Za-z0-9._%+-]+$/.test(local)
  ) {
    return "Please enter a valid email username.";
  }
  if (
    domain.startsWith(".") ||
    domain.endsWith(".") ||
    domain.includes("..") ||
    !domain.includes(".")
  ) {
    return "Please enter a valid email domain (e.g., example.com).";
  }
  const labels = domain.split(".");
  const ext = labels[labels.length - 1];
  const validLabels = labels.every((label) =>
    /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label)
  );
  if (!validLabels || !/^[A-Za-z]{2,}$/.test(ext)) {
    return "Please enter a domain with a valid extension (e.g., .com, .in).";
  }
  return "";
}

module.exports = {
  validateIndianMobile,
  validateEmail,
};
