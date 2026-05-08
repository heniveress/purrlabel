import { Router } from 'express';
import { createFood, getFoods } from '../controllers/food.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.post('/', authMiddleware, createFood);
router.get('/', authMiddleware, getFoods);

export default router;
