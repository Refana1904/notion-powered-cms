const { AppError } = require('../utils/errors');

function notFoundHandler(req, res, next) {
  next(
    new AppError(
      `API endpoint not found: ${req.method} ${req.originalUrl}`,
      404,
      'ROUTE_NOT_FOUND'
    )
  );
}

function createErrorHandler(config) {
  // Express requires 4 parameters to recognize error-handling middleware.
  // eslint-disable-next-line no-unused-vars
  return function errorHandler(err, req, res, _next) {
    if (err && err.message && err.message.startsWith('CORS policy:')) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'CORS_DENIED',
          message: 'Origin is not permitted to access this API.',
        },
      });
    }

    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_JSON',
          message: 'Request body must be valid JSON.',
        },
      });
    }

    const isOperational = err instanceof AppError && err.isOperational;
    const statusCode = isOperational ? err.statusCode : 500;
    const code = isOperational ? err.code : 'INTERNAL_ERROR';
    const message = isOperational
      ? err.message
      : 'An unexpected server error occurred. Please try again later.';

    if (!isOperational && config.nodeEnv !== 'test') {
      console.error('[ServerError]', err?.name || 'Error', err?.message || err);
    }

    res.status(statusCode).json({
      success: false,
      error: {
        code,
        message,
        ...(isOperational && err.details ? { details: err.details } : {}),
      },
    });
  };
}

module.exports = {
  notFoundHandler,
  createErrorHandler,
};
