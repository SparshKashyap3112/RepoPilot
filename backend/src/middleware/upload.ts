import multer from 'multer';
import { Request, Response, NextFunction } from 'express';
import { config } from '../config/env';

// In-memory buffer storage for safe processing
const storage = multer.memoryStorage();

const zipFileFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  const isZipExt = file.originalname.toLowerCase().endsWith('.zip');

  if (!isZipExt) {
    return cb(new Error('Only ZIP archive files (.zip) are allowed for repository import.'));
  }

  cb(null, true);
};

export const uploadZipMiddleware = multer({
  storage,
  limits: {
    fileSize: config.storage.maxUploadSizeBytes, // 100 MB
    files: 1,
  },
  fileFilter: zipFileFilter,
}).single('file');

/**
 * Express wrapper that catches Multer errors and returns user-friendly 400 responses.
 */
export const handleZipUpload = (req: Request, res: Response, next: NextFunction): void => {
  uploadZipMiddleware(req, res, (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            status: 'error',
            statusCode: 400,
            message: `File size exceeds the 100 MB upload limit.`,
          });
        }
        return res.status(400).json({
          status: 'error',
          statusCode: 400,
          message: `Upload error: ${err.message}`,
        });
      }

      if (err instanceof Error) {
        return res.status(400).json({
          status: 'error',
          statusCode: 400,
          message: err.message,
        });
      }

      return res.status(400).json({
        status: 'error',
        statusCode: 400,
        message: 'Unknown error occurred while processing the uploaded file.',
      });
    }

    next();
  });
};

