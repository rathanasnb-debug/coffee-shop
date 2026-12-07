import { prisma } from '../src/lib/config.js';
import { seedDatabase } from '../src/lib/seedData.js';

const wipe = process.argv.includes('--reset');

seedDatabase(prisma, { wipe })
  .then(() => console.log(wipe ? 'Database reset and seeded.' : 'Seed completed.'))
  .catch(err => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
