export class AppError extends Error {
  constructor(message, statusCode = 400, code = 'APP_ERROR', data = null, errors = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.data = data;
    this.errors = errors;
  }
}

export function sendSuccess(res, { status = 200, message = 'Success', data = null } = {}) {
  return res.status(status).json({
    success: true,
    message,
    data,
  });
}
