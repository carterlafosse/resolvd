// Command-line runner: resets only the demo organization (Northbridge Logistics) using MIGRATION_DATABASE_URL.
import './lib/loadEnv.js';
import { seedDemo } from './lib/seedDemo.js';

await seedDemo(process.env.MIGRATION_DATABASE_URL).catch((err) => {
  console.error(err.message);
  process.exit(1);
});
