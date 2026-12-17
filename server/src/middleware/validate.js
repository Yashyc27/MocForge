import { validationResult } from 'express-validator';

// Stops the request when express-validator found bad input.
export function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array().map((item) => ({
    field: item.path,
    message: item.msg,
  }));

  return res.status(400).json({
    error: errors.map((e) => e.message).join('. '),
    details: errors,
  });
}
