import { Router } from 'express';
import { scanIngredients } from '../controllers/scan.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.post('/', authMiddleware, scanIngredients);

export default router;
