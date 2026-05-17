import { Router } from 'express';
import {
  scanIngredients,
  translateFoodName,
  getScanHistory,
  getScanDetail,
  analyzeFood,
  deleteScan,
} from '../controllers/scan.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.get('/history', authMiddleware, getScanHistory);
router.get('/history/:id', authMiddleware, getScanDetail);
router.post('/', authMiddleware, scanIngredients);
router.post('/translate', authMiddleware, translateFoodName);
router.post('/food/:foodId/analyze', authMiddleware, analyzeFood);
router.delete('/history/:id', authMiddleware, deleteScan);

export default router;
