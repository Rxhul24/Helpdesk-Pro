const { ValidationError } = require('../../utils/errors');

function validate(schema) {
  return (req, res, next) => {
    const errors = [];

    if (schema.body) {
      const result = schema.body.safeParse(req.body);
      if (!result.success) {
        errors.push(...result.error.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message,
        })));
      } else {
        req.body = result.data;
      }
    }

    if (schema.query) {
      const result = schema.query.safeParse(req.query);
      if (!result.success) {
        errors.push(...result.error.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message,
        })));
      } else {
        req.query = result.data;
      }
    }

    if (schema.params) {
      const result = schema.params.safeParse(req.params);
      if (!result.success) {
        errors.push(...result.error.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message,
        })));
      } else {
        req.params = result.data;
      }
    }

    if (schema.cookies) {
      const result = schema.cookies.safeParse(req.cookies);
      if (!result.success) {
        errors.push(...result.error.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message,
        })));
      } else {
        req.cookies = { ...req.cookies, ...result.data };
      }
    }

    if (schema.headers) {
      const headers = Object.fromEntries(
        Object.entries(req.headers).map(([k, v]) => [k.toLowerCase(), v])
      );
      const result = schema.headers.safeParse(headers);
      if (!result.success) {
        errors.push(...result.error.errors.map(e => ({
          field: e.path.join('.'),
          message: e.message,
        })));
      }
    }

    if (errors.length > 0) {
      throw new ValidationError('Validation failed', errors);
    }

    next();
  };
}

module.exports = { validate };