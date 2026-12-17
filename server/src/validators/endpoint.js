import { body } from 'express-validator';
import { HTTP_METHODS } from '../models/Endpoint.js';

const methodRule = (chain) =>
  chain
    .customSanitizer((value) => (typeof value === 'string' ? value.toUpperCase() : value))
    .isIn(HTTP_METHODS)
    .withMessage(`Method must be one of: ${HTTP_METHODS.join(', ')}`);

const pathRule = (chain) =>
  chain
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Path must be 1 to 200 characters')
    .matches(/^\/\S*$/)
    .withMessage('Path must start with / and contain no spaces');

const statusCodeRule = (chain) =>
  chain
    .isInt({ min: 100, max: 599 })
    .withMessage('Status code must be between 100 and 599')
    .toInt();

export const endpointCreateValidators = [
  methodRule(body('method')),
  pathRule(body('path')),
  statusCodeRule(body('statusCode').optional({ values: 'null' })),
  body('responseBody').optional(),
];

export const endpointUpdateValidators = [
  methodRule(body('method').optional()),
  pathRule(body('path').optional()),
  statusCodeRule(body('statusCode').optional({ values: 'null' })),
  body('responseBody').optional(),
];
