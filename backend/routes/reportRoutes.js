import { Router } from 'express';
import { getApprovedReports, getReportById } from '../controllers/reportController.js';

const router = Router();
router.get('/', getApprovedReports);
router.get('/:id', getReportById);

export default router;
