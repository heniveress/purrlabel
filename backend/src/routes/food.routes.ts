import { Router } from 'express';
import { createFood, getFoods, getBrands } from '../controllers/food.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.get('/brands', authMiddleware, getBrands);
router.post('/', authMiddleware, createFood);
router.get('/', authMiddleware, getFoods);

export default router;
