import { ZodError } from 'zod';

export function validateBody(schema) {
  return (req, res, next) => {
    try {
      req.body = schema.parse(req.body);
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      message: err.message,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      message: `Invalid ID format for ${err.path}`,
    });
  }

  if (err.code === 11000) {
    return res.status(409).json({
      message: 'Duplicate value violates unique constraint.',
    });
  }

  const status = err.statusCode || 500;
  if (status >= 500) {
    console.error('[Server Error]', err);
  }
  return res.status(status).json({
    message: err.message || 'Internal server error',
  });
}
