import dotenv from 'dotenv';
dotenv.config({ override: true });
import express, { NextFunction, Request, Response } from 'express';
import authRoutes from './routes/auth.routes';
import catRoutes from './routes/cat.routes';
import userRoutes from './routes/user.routes';
import scanRoutes from './routes/scan.routes';
import foodRoutes from './routes/food.routes';
import dietRoutes from './routes/diet.routes';
import { getPepper } from './lib/password';
import { getEncryptionKey } from './lib/crypto';
import { getSigningKey } from './lib/signing';

getPepper();
getEncryptionKey();
getSigningKey();

const app = express();
const PORT = 3000;

app.use(express.json());

app.get('/', (req, res) => {
  res.json({ message: 'PurrLabel API is running!' });
});

app.use('/api/auth', authRoutes);
app.use('/api/cats', catRoutes);
app.use('/api/users', userRoutes);
app.use('/api/scan', scanRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/diet-plan', dietRoutes);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
