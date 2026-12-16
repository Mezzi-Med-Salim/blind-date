import { Database } from '../database/Database';
import { Container } from '../container';
import { Seeder } from './Seeder';
import { Logger } from '../utils/Logger';

async function main(): Promise<void> {
  const database = Database.getInstance();
  await database.connect();
  try {
    await new Seeder(new Container()).run();
  } finally {
    await database.disconnect();
  }
}

main().catch((error) => {
  new Logger('Seed').error('Seeding failed', error);
  process.exit(1);
});
