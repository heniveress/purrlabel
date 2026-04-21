import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  createCat,
  deleteCat,
  getCat,
  getCatKcal,
  getCats,
  updateCat,
} from '../controllers/cat.controller';
import { uploadImage } from '../middleware/upload.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/', getCats);
router.get('/:id/kcal', getCatKcal);
router.get('/:id', getCat);
router.post('/', uploadImage.single('image'), createCat);
router.patch('/:id', uploadImage.single('image'), updateCat);
router.delete('/:id', deleteCat);

export default router;
