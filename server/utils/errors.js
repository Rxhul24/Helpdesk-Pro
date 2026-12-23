class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.status = statusCode;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, 401);
    this.name = 'UnauthorizedError';
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, 403);
    this.name = 'ForbiddenError';
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource conflict') {
    super(message, 409);
    this.name = 'ConflictError';
  }
}

class ValidationError extends AppError {
  constructor(message = 'Validation failed', details = null) {
    super(message, 400);
    this.name = 'ValidationError';
    // Support both Mongoose-like errors array and custom details
    this.details = details;
    if (details) {
      if (Array.isArray(details)) {
        this.errors = Object.fromEntries(
          details.map((d, i) => [i, { message: d }])
        );
      } else if (typeof details === 'object' && details !== null) {
        this.errors = Object.fromEntries(
          Object.entries(details).map(([key, value]) => [
            key,
            typeof value === 'object' && value !== null && 'message' in value
              ? { message: value.message }
              : { message: value }
          ])
        );
      } else {
        this.errors = {};
      }
    } else {
      this.errors = {};
    }
  }
}

module.exports = {
  AppError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ValidationError,
};