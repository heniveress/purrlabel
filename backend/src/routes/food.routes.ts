import { Router } from 'express';
import { createFood, getFoods } from '../controllers/food.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { createFoodManual, getBrands } from '../controllers/brand.controller';

const router = Router();

router.get('/brands', authMiddleware, getBrands);
router.post('/', authMiddleware, createFood);
router.get('/', authMiddleware, getFoods);
router.post('/manual', authMiddleware, createFoodManual);

export default router;
