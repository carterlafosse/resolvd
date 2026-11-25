// Resets the dev/test database to two known organizations (Acme Corp and Globex) with users and defaults.
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { SEED_ORGS, USERS } from '../../db/seeds/users.js';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SLA_POLICIES,
} from '../../src/modules/organizations/defaults.js';

const BCRYPT_COST = 12;

// The only hosts the seed may run against. It truncates every organization, so a hosted
// database (Neon) must never qualify, whatever NODE_ENV says.
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

// Throws unless `url` is a connection string whose host is local. `name` is the setting it
// came from, so the message says which one to fix. The URL itself is never printed: it may
// hold a password.
export function assertLocalDatabase(name, url) {
  if (!url) {
    throw new Error(
      `Refusing to seed: ${name} is not set. The seed only runs when both database URLs ` +
        'point at localhost or 127.0.0.1.',
    );
  }
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error(`Refusing to seed: ${name} is not a valid connection string.`);
  }
  if (!LOCAL_HOSTS.includes(host)) {
    throw new Error(
      `Refusing to seed: ${name} points at "${host}", not localhost or 127.0.0.1. ` +
        'This script deletes every organization. For the hosted demo use npm run seed:demo.',
    );
  }
}

export async function seed(
  connectionString,
  {
    password = process.env.SEED_PASSWORD,
    appDatabaseUrl = process.env.DATABASE_URL,
    log = console.log,
    table = console.table,
  } = {},
) {
  if (!connectionString) {
    throw new Error('MIGRATION_DATABASE_URL is not set. Add it to server/.env (see .env.example).');
  }
  // Both URLs, so a shell variable pointing one of them at Neon is caught even when the
  // other still says localhost.
  assertLocalDatabase('MIGRATION_DATABASE_URL', connectionString);
  assertLocalDatabase('DATABASE_URL', appDatabaseUrl);
  if (!password) {
    throw new Error(
      'SEED_PASSWORD is not set. Add it to server/.env; every seed user signs in with it.',
    );
  }
  // TRUNCATE wipes every org, so never let this near production by accident.
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed: NODE_ENV is production. This script deletes all data.');
  }

  // Every seed user shares the demo password, so one hash (one slow bcrypt run) is enough.
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  // Connects as the owner role, which bypasses RLS, so no org needs to be set.
  const client = new pg.Client({ connectionString });
  await client.connect();
  const created = [];

  try {
    await client.query('BEGIN');
    await client.query(`
      TRUNCATE organizations, users, categories, sla_policies, tickets, ticket_comments, ticket_events
      RESTART IDENTITY CASCADE
    `);

    for (const [orgKey, org] of Object.entries(SEED_ORGS)) {
      const { rows } = await client.query(
        'INSERT INTO organizations (name, slug) VALUES ($1, $2) RETURNING id',
        [org.name, org.slug],
      );
      const orgId = rows[0].id;

      for (const user of Object.values(USERS[orgKey])) {
        await client.query(
          `INSERT INTO users (organization_id, name, email, password_hash, role, department)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [orgId, user.name, user.email, passwordHash, user.role, user.department],
        );
        created.push({
          organization: org.name,
          name: user.name,
          email: user.email,
          role: user.role,
        });
      }

      await client.query(
        'INSERT INTO categories (organization_id, name) SELECT $1, unnest($2::text[])',
        [orgId, DEFAULT_CATEGORIES],
      );

      for (const policy of DEFAULT_SLA_POLICIES) {
        await client.query(
          `INSERT INTO sla_policies (organization_id, priority, response_minutes, resolution_minutes)
           VALUES ($1, $2, $3, $4)`,
          [orgId, policy.priority, policy.responseMinutes, policy.resolutionMinutes],
        );
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    await client.end();
  }

  log(`Seeded ${Object.keys(SEED_ORGS).length} organizations and ${created.length} users.`);
  log('Every seed user signs in with SEED_PASSWORD from server/.env.');
  table(created);
  return created;
}
