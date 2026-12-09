import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import { ALLOWED_UPLOAD_MIMES } from '../constants';
import { evidenceController } from '../controllers/evidence.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { BadRequestError } from '../utils/errors';
import { asyncHandler } from '../utils/pagination';
import { idParamsSchema } from '../validators/masterData.validator';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_UPLOAD_MIMES.has(file.mimetype)) {
      cb(
        new BadRequestError(
          'Unsupported image MIME type. Allowed: image/jpeg, image/png, image/webp',
          'INVALID_FILE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});

export const evidenceRoutes = Router();

evidenceRoutes.use(authenticate);

evidenceRoutes.post('/upload', upload.single('file'), asyncHandler(evidenceController.upload));

evidenceRoutes.get(
  '/:id/file',
  validate({ params: idParamsSchema }),
  asyncHandler(evidenceController.downloadFile)
);
