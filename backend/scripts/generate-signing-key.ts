import { generateKeyPairSync } from 'crypto';

const { privateKey, publicKey } = generateKeyPairSync('ed25519');

const privateBase64 = privateKey
  .export({ type: 'pkcs8', format: 'der' })
  .toString('base64');
const publicBase64 = publicKey
  .export({ type: 'spki', format: 'der' })
  .toString('base64');

console.log(`SIGNING_PRIVATE_KEY=${privateBase64}`);
console.log(`Public key (safe to share): ${publicBase64}`);
