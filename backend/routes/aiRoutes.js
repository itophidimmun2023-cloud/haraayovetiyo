import { Router } from 'express';
import { handleAIMatch, handleSmartReport } from '../controllers/aiController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { aiLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();
router.post('/match', aiLimiter, requireAuth, handleAIMatch);
router.post('/smart-report', aiLimiter, requireAuth, handleSmartReport);

export default router;
