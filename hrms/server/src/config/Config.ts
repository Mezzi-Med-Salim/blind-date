import dotenv from 'dotenv';

dotenv.config();

export class Config {
  static readonly port = Number(process.env.PORT ?? 5000);
  static readonly nodeEnv = process.env.NODE_ENV ?? 'development';
  static readonly mongoUri = process.env.MONGO_URI ?? 'mongodb://localhost:27017/hrms';
  static readonly jwtSecret = process.env.JWT_SECRET ?? 'dev-only-secret-change-me';
  static readonly jwtExpiresIn = process.env.JWT_EXPIRES_IN ?? '1d';
  static readonly clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173';
  static readonly seedOnStart = process.env.SEED_ON_START === 'true';

  static get isProduction(): boolean {
    return Config.nodeEnv === 'production';
  }
}
