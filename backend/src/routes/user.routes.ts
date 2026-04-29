import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { deleteMe, getMe, updateMe } from '../controllers/user.controller';

const router = Router();

router.use(authMiddleware);

router.get('/me', getMe);
router.patch('/me', updateMe);
router.delete('/me', deleteMe);

export default router;
