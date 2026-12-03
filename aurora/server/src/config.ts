// Settings for the app. Copy .env.example to .env (in the "server" folder)
// and edit the values there.
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const DEFAULT_SECRET = 'change-this-secret-for-the-class-project';

export const config = {
  port: Number(process.env.PORT) || 3000,
  production: process.env.NODE_ENV === 'production',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || DEFAULT_SECRET,
  usingDefaultSecret: !process.env.JWT_SECRET || process.env.JWT_SECRET === DEFAULT_SECRET,
  jwtExpiresIn: '8h',
} as const;
