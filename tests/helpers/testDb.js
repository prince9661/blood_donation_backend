import { db } from '../../src/config/database.js';

export async function resetTestDatabase() {
  await db.migrate.rollback(undefined, true);
  await db.migrate.latest();
  await db.seed.run();
}

export async function closeTestDb() {
  await db.destroy();
}

