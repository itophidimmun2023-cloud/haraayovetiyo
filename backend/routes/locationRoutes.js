import { Router } from 'express';
import { getProvinces, searchLocations } from '../controllers/locationController.js';

const router = Router();
router.get('/provinces', getProvinces);
router.get('/search', searchLocations);

export default router;
