import { Router } from 'express';
import { handleImageUpload } from '../controllers/uploadController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.post('/', requireAuth, handleImageUpload);

export default router;
