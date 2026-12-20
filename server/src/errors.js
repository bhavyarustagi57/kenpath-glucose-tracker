/**
 * An error we expect to happen and know how to describe to the client.
 * Anything else that reaches the error handler is treated as a bug and
 * reported as a generic 500 without leaking internals.
 */
export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.fields = fields;
  }
}

/**
 * Wraps an async route handler so a rejected promise is passed to Express's
 * error handler instead of becoming an unhandled rejection.
 */
export function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
