import { Request, Response, NextFunction } from 'express';

export class HttpError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(message: string, statusCode: number = 500, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export const errorHandler = (
  err: Error | HttpError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = (err as HttpError).statusCode;
  const message = err.message || 'Internal Server Error';

  if (!statusCode) {
    // Detect common validation patterns
    const lower = message.toLowerCase();
    if (
      lower.includes('invalid url') ||
      lower.includes('must belong to github.com') ||
      lower.includes('contains invalid characters') ||
      lower.includes('url must contain') ||
      lower.includes('malformed') ||
      lower.includes('zip') ||
      lower.includes('path traversal') ||
      lower.includes('empty')
    ) {
      statusCode = 400;
    } else if (lower.includes('not found') || lower.includes('was not found')) {
      statusCode = 404;
    } else if (lower.includes('rate limit')) {
      statusCode = 429;
    } else {
      statusCode = 500;
    }
  }

  console.error(`[Error] ${statusCode} - ${message}`);

  res.status(statusCode).json({
    status: 'error',
    statusCode,
    message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
};
