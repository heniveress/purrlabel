import { Router } from 'express';
import {
  createFood,
  deleteFood,
  getFoodById,
  getFoods,
  updateFood,
} from '../controllers/food.controller';
import { authMiddleware } from '../middleware/auth.middleware';
import { uploadFoodImage } from '../middleware/upload.middleware';
import { createFoodManual, getBrands } from '../controllers/brand.controller';

const router = Router();

router.get('/brands', authMiddleware, getBrands);
router.post('/', authMiddleware, createFood);
router.get('/', authMiddleware, getFoods);
router.post(
  '/manual',
  authMiddleware,
  uploadFoodImage.single('image'),
  createFoodManual,
);
router.get('/:id', authMiddleware, getFoodById);
router.put('/:id', authMiddleware, uploadFoodImage.single('image'), updateFood);
router.delete('/:id', authMiddleware, deleteFood);

export default router;
