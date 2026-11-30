import { readFileSync } from 'node:fs';
import path from 'node:path';

const base64Cache = new Map();

export const base64 = (filePath) => {
  const fullPath = path.resolve(filePath);
  const cached = base64Cache.get(fullPath);
  if (cached !== undefined) {
    return cached;
  }

  try {
    const encoded = readFileSync(fullPath).toString('base64');
    base64Cache.set(fullPath, encoded);
    return encoded;
  } catch (err) {
    console.error(`🚨 Error converting to base64: ${filePath}`, err);
    return '';
  }
};