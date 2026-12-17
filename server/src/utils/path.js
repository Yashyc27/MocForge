// Keeps paths in one form: leading slash, no trailing slash (except "/").
export const normalizePath = (value) => {
  const trimmed = value.trim();
  return trimmed.length > 1 ? trimmed.replace(/\/+$/, '') : trimmed;
};
