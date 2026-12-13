# PurrLabel

A mobile app that helps cat owners figure out what is actually in their cat's food. Take a photo of the ingredient list, get a score and a plain explanation of every ingredient, and get a daily feeding portion calculated for your cat.

## Why

Most cat food on supermarket shelves is heavily advertised and full of grain, which cats (as obligate carnivores) don't need. Better products exist, but finding them means reading forums, comparing ingredient lists and learning what labels like "meat by-products" really mean. PurrLabel does that part for you.

## Screenshots

<p align="center">
  <img src="docs/screenshots/home.jpeg" alt="Home" height="450" />
  <img src="docs/screenshots/scan_result_2.jpeg" alt="Scan result" height="450" />
  <img src="docs/screenshots/diet_planner.jpeg" alt="Diet planner" height="450" />
</p>

<p align="center">
  <img src="docs/screenshots/my_cats.jpeg" alt="My Cats" height="450" />
  <img src="docs/screenshots/brand_catalog.jpeg" alt="Brand catalogue" height="450" />
  <img src="docs/screenshots/product_detail.jpeg" alt="Product detail" height="450" />
</p>

## Features

- **Ingredient scanner**: photograph the ingredient list (or pick an image from the gallery), rotate it if needed, and the text is read on the device with Google ML Kit. It works offline, and you can correct the recognised text before analysis.
- **AI analysis**: the ingredients are sent to Claude with a detailed system prompt built from cat nutrition sources and personal experince. You get an overall score, a rating for each ingredient (GOOD, OK, BAD, DANGEROUS, NEUTRAL), an explanation, and diet tags such as grain-free.
- **Cat-specific warnings**: allergies and health notes saved on a cat's profile are taken into account during the analysis.
- **Multiple cat profiles**: name, birth date, weight, activity level and neutered status. Age is calculated from the birth date, and the active cat is switched with one tap.
- **Daily calorie needs**: calculated with the veterinary RER formula (70 x weight^0.75) multiplied by a factor for age, sex and activity.
- **Diet planner**: choose wet, dry or combined feeding, pick products from the catalogue, and the app calculates the daily portion in grams. You can adjust it by hand, and a progress bar shows how close you are to the calorie target.
- **Brand catalogue**: browse every scanned product, filter by diet type or price, add products manually, upload photos, and re-run the analysis on an existing product.
- **Romanian product names**: a translate button turns Romanian product names into English before analysis.
- **Accounts**: email and password sign-up, short-lived access tokens, hashed and rotated refresh tokens with reuse detection, and full account deletion.

## Tech stack

**Mobile**
- React Native with Expo and Expo Router
- TypeScript
- React Native Paper
- Zustand
- Axios
- Google ML Kit (on-device OCR)

**Backend**
- Node.js, Express, TypeScript
- PostgreSQL with Prisma ORM
- JWT authentication, Argon2id password hashing with a server-side pepper
- Multer and Cloudinary for image uploads
- Claude API (Anthropic)

**Tooling**
- EAS Build for Android builds
- ESLint and Prettier
- GitHub Projects and Issues for planning

## Architecture

The app is a monorepo with a React Native client and a REST API. The client talks to the backend, and the backend talks to PostgreSQL, Cloudinary and the Claude API. OCR runs on the device, so the photo never has to be uploaded for text recognition.

The backend is split into routes, controllers and the Prisma data layer. On the mobile side, screens only render, the logic lives in custom hooks, and Zustand stores hold the global state (auth, cats, diet plan).

```
.
├── backend
│   ├── prisma          # schema and migrations
│   └── src
│       ├── routes
│       ├── controllers
│       ├── middleware  # JWT auth, image upload
│       ├── lib         # Prisma and Cloudinary clients, password and token helpers
│       └── types
└── mobile
    ├── app             # Expo Router screens
    │   ├── (auth)
    │   ├── (tabs)      # Home, My Cats, Brands, Diet, Scan
    │   └── scan        # camera, edit, confirm, loading, result
    ├── components
    ├── hooks
    ├── services        # Axios instance
    ├── store           # Zustand stores
    ├── utils
    └── constants       # colors, fonts, theme
```

## Getting started

### Prerequisites

- Node.js 18 or newer
- PostgreSQL
- A Cloudinary account
- An Anthropic API key
- Expo Go or an Android/iOS emulator for the mobile app

### Backend

```bash
cd backend
npm install
```

Create a `.env` file in `backend`:

```
DATABASE_URL=postgresql://user:password@localhost:5432/purrlabel
JWT_SECRET=change-me
PEPPER=64-hex-characters
ENCRYPTION_KEY=64-hex-characters
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-key
CLOUDINARY_API_SECRET=your-secret
ANTHROPIC_API_KEY=your-key
```

`PEPPER` is a secret used when hashing passwords, and `ENCRYPTION_KEY` is the key that encrypts cat health data. Each must be 64 hex characters, they must be different, and they stay in `.env` only. Generate each one with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run the migrations and start the server:

```bash
npx prisma migrate dev
npm run dev
```

The API runs on `http://localhost:3000` and every route is under `/api`.

### Mobile app

```bash
cd mobile
npm install
```

Set the backend URL in `mobile/services/api.ts` (use your computer's local IP address if you test on a physical phone), then start Expo:

```bash
npx expo start
```

Scan the QR code with Expo Go, or press `a` / `i` to open an emulator. Note that the camera and OCR need a real device or an emulator with camera support.

To build an Android APK in the cloud:

```bash
eas build --platform android
```

## API overview

Protected routes expect a JWT in the `Authorization: Bearer <token>` header. A few of the main endpoints:

| Method | Route | Description |
| --- | --- | --- |
| POST | `/api/scan` | Analyse an ingredient list and save the product |
| POST | `/api/scan/translate` | Translate a product name before saving |
| POST | `/api/scan/food/:foodId/analyze` | Re-run the analysis for an existing product |
| GET | `/api/cats/:id/kcal` | Daily calorie need for a cat |
| PUT | `/api/diet-plan/:catId` | Create or update a cat's diet plan |

The backend has 30 endpoints in total, covering auth, cats, scanning, the product catalogue and diet plans.

## Security

The backend has a security layer being added module by module for a university course. Modules M1 and M2 are implemented:

- **Passwords**: hashed with Argon2id (64 MiB memory, 3 iterations, 1 lane) plus a server-side pepper from `PEPPER`. Old bcrypt hashes still verify and are upgraded to Argon2id on the next successful login. The pepper does not make a weak password strong, it only means a leaked database alone is not enough to test guesses.
- **Refresh tokens**: only a SHA-256 hash is stored. Each refresh rotates the token, and presenting an already-used token deletes every refresh token of that user and returns the same generic 401.
- **Cat health data (M2)**: `allergies` and `health_notes` are encrypted at rest with AES-256-GCM, using a separate 32 byte key from `ENCRYPTION_KEY` and a new random nonce for every value. The API and the app still work with plaintext. A value that fails to decrypt is never returned, and cleared fields are stored as `null`. Details in [B1: health data read](security-demo/B1-health-data/README.md).

Recorded demos of the before and after states are in [security-demo](security-demo/README.md). Integrity checks on the AI analysis are still open. TLS, rate limiting and input validation are out of scope.

## Status

All the main features are done and the app runs end to end. Still open or planned:

- Google sign-in (the database field is there, the flow is not)
- Better OCR on blurry or badly lit photos
- Suggesting better alternatives when a scanned product scores low
- Weight tracking for cats
- Calorie multipliers for pregnant and nursing cats
- Automated tests (there are none yet)

## Author

Veress Henrietta

Sapientia Hungarian University of Transylvania, Software Development MSc

## License

Copyright (c) 2026 Veress Henrietta. All rights reserved.
