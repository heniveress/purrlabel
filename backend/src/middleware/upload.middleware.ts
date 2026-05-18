import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import cloudinary from '../lib/cloudinary';

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'purrlabel/cats',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  } as any,
});

const foodStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'purrlabel/foods',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  } as any,
});

export const uploadImage = multer({ storage });
export const uploadFoodImage = multer({ storage: foodStorage });
