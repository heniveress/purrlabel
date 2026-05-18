import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import {
  getDietPlan,
  upsertDietPlan,
  deleteDietPlan,
} from '../controllers/diet.controller';

const router = Router();

router.use(authMiddleware);

router.get('/:catId', getDietPlan);
router.put('/:catId', upsertDietPlan);
router.delete('/:catId', deleteDietPlan);

export default router;
