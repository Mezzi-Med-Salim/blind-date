import mongoose from 'mongoose';
import { Config } from '../config/Config';
import { Logger } from '../utils/Logger';

/** Singleton wrapper around the Mongoose connection. */
export class Database {
  private static instance: Database | null = null;
  private readonly logger = new Logger('Database');
  private connected = false;

  private constructor(private readonly uri: string) {}

  static getInstance(uri: string = Config.mongoUri): Database {
    if (!Database.instance) {
      Database.instance = new Database(uri);
    }
    return Database.instance;
  }

  async connect(): Promise<void> {
    if (this.connected) return;
    mongoose.set('strictQuery', true);
    await mongoose.connect(this.uri);
    this.connected = true;
    this.logger.info(`Connected to MongoDB at ${this.uri.replace(/\/\/.*@/, '//***@')}`);
  }

  async disconnect(): Promise<void> {
    if (!this.connected) return;
    await mongoose.disconnect();
    this.connected = false;
    this.logger.info('Disconnected from MongoDB');
  }

  isConnected(): boolean {
    return this.connected;
  }
}
