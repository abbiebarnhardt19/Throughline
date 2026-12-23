
// 404 handler, let the user know what they can do
const notFoundHandler = (apiRoutes) => (req, res) => {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    availableRoutes: apiRoutes
  });
}

//general error handler
const errorHandler = (err, req, res, next) => {
  console.error('ERROR:', err);

  //default error message
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details;

  // input is wrong type
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid value "${err.value}" for field "${err.path}"`;
  }

  // data structure validation
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => e.message);
  }

  // duplicated value that should be unique
  if (err.code === 11000) {
    statusCode = 400;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value for "${field}": ${err.keyValue[field]}`;
  }

  //new errors for authentication
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
  }

  // messed up JSON
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    statusCode = 400;
    message = 'Request body contains invalid JSON';
  }

  //detailed error information
  const payload = { success: false, error: message };
  if (details) payload.details = details;
  if (process.env.NODE_ENV === 'development') payload.stack = err.stack;

  res.status(statusCode).json(payload);
};

module.exports = { notFoundHandler, errorHandler };