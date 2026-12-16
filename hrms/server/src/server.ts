import http from 'http';
import { App } from './app';
import { Config } from './config/Config';
import { Container } from './container';
import { Seeder } from './seed/Seeder';
import { Logger } from './utils/Logger';

export class Server {
  private httpServer: http.Server | null = null;
  private readonly logger = new Logger('Server');

  constructor(
    private readonly app: App,
    private readonly container: Container,
    private readonly port: number = Config.port,
  ) {}

  async start(): Promise<void> {
    await this.app.connectDatabase();
    await this.seedIfRequested();
    this.httpServer = this.app.express.listen(this.port, () => {
      this.logger.info(`HRMS API listening on http://localhost:${this.port}/api`);
    });
    this.registerShutdownHooks();
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve) => (this.httpServer ? this.httpServer.close(() => resolve()) : resolve()));
    await this.app.disconnectDatabase();
  }

  private async seedIfRequested(): Promise<void> {
    if (!Config.seedOnStart) return;
    const users = await this.container.repositories.users.count();
    if (users > 0) {
      this.logger.info('SEED_ON_START: database already has data, skipping seed');
      return;
    }
    this.logger.info('SEED_ON_START: empty database detected, seeding...');
    await new Seeder(this.container).run();
  }

  private registerShutdownHooks(): void {
    const shutdown = async (signal: string) => {
      this.logger.info(`${signal} received, shutting down`);
      await this.stop();
      process.exit(0);
    };
    process.once('SIGINT', () => void shutdown('SIGINT'));
    process.once('SIGTERM', () => void shutdown('SIGTERM'));
  }
}

if (require.main === module) {
  const container = new Container();
  const server = new Server(new App(container.createRouters()), container);
  server.start().catch((error) => {
    new Logger('Server').error('Failed to start', error);
    process.exit(1);
  });
}
