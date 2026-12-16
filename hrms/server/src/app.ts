import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { Config } from './config/Config';
import { Database } from './database/Database';
import { ErrorHandler } from './middlewares/ErrorHandler';
import { BaseRouter } from './routes/BaseRouter';

export class App {
  readonly express: Application = express();

  constructor(
    private readonly routers: BaseRouter[],
    private readonly database: Database = Database.getInstance(),
    private readonly errorHandler: ErrorHandler = new ErrorHandler(),
  ) {
    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  async connectDatabase(): Promise<void> {
    await this.database.connect();
  }

  async disconnectDatabase(): Promise<void> {
    await this.database.disconnect();
  }

  private initializeMiddlewares(): void {
    this.express.disable('x-powered-by');
    this.express.use(helmet());
    this.express.use(cors({ origin: Config.clientUrl.split(','), credentials: true }));
    this.express.use(express.json({ limit: '1mb' }));
    this.express.use(express.urlencoded({ extended: true }));
    if (Config.nodeEnv !== 'test') this.express.use(morgan(Config.isProduction ? 'combined' : 'dev'));
  }

  private initializeRoutes(): void {
    this.express.get('/api/health', (_req, res) => {
      res.json({ success: true, data: { status: 'ok', database: this.database.isConnected(), time: new Date().toISOString() } });
    });
    this.routers.forEach((r) => this.express.use(`/api${r.path}`, r.build()));
  }

  private initializeErrorHandling(): void {
    this.express.use(this.errorHandler.notFound);
    this.express.use(this.errorHandler.handle);
  }
}
