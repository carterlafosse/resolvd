// Integration tests for npm run seed:demo: builds the demo org, resets only that org, and the API agrees on SLAs.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_ORG, DEMO_USERS } from '../../db/seeds/demo-users.js';
import { deleteDemoOrg, seedDemo } from '../../scripts/lib/seedDemo.js';
import { runSlaCheck } from '../../src/jobs/slaChecker.js';
import { closePools, loginAs, ownerPool, SEED_PASSWORD } from '../helpers.js';

const quiet = () => {};
const runSeed = () => seedDemo(process.env.MIGRATION_DATABASE_URL, { log: quiet, table: quiet });

// Row counts per table for every org except the demo one, to prove a reset leaves them alone.
async function otherOrgsSnapshot() {
  const { rows } = await ownerPool.query(
    `SELECT o.slug,
       (SELECT count(*) FROM users u WHERE u.organization_id = o.id) AS users,
       (SELECT count(*) FROM tickets t WHERE t.organization_id = o.id) AS tickets,
       (SELECT count(*) FROM ticket_events e WHERE e.organization_id = o.id) AS events,
       (SELECT max(updated_at) FROM tickets t WHERE t.organization_id = o.id) AS last_change,
       o.next_ticket_number
     FROM organizations o WHERE o.slug <> $1 ORDER BY o.id`,
    [DEMO_ORG.slug],
  );
  return rows;
}

async function demoOrg() {
  const { rows } = await ownerPool.query('SELECT * FROM organizations WHERE slug = $1', [
    DEMO_ORG.slug,
  ]);
  return rows[0];
}

beforeAll(runSeed);

afterAll(async () => {
  // Leave the shared test database as the other suites expect it.
  const client = await ownerPool.connect();
  try {
    await deleteDemoOrg(client);
  } finally {
    client.release();
  }
  await closePools();
});

describe('npm run seed:demo', () => {
  it('creates the demo org with its users, defaults and 45 consecutively numbered tickets', async () => {
    const org = await demoOrg();
    expect(org.name).toBe('Northbridge Logistics');
    expect(org.next_ticket_number).toBe(1046);

    const { rows: users } = await ownerPool.query(
      'SELECT email, role FROM users WHERE organization_id = $1 ORDER BY id',
      [org.id],
    );
    expect(users).toEqual(Object.values(DEMO_USERS).map(({ email, role }) => ({ email, role })));

    const { rows: numbers } = await ownerPool.query(
      'SELECT ticket_number FROM tickets WHERE organization_id = $1 ORDER BY created_at',
      [org.id],
    );
    expect(numbers.map((r) => r.ticket_number)).toEqual(
      Array.from({ length: 45 }, (_, i) => 1001 + i),
    );

    const { rows: defaults } = await ownerPool.query(
      `SELECT (SELECT count(*) FROM categories WHERE organization_id = $1)::int AS categories,
              (SELECT count(*) FROM sla_policies WHERE organization_id = $1)::int AS policies`,
      [org.id],
    );
    expect(defaults[0]).toEqual({ categories: 6, policies: 4 });
  });

  it('already records every breach the SLA job would find, so the job adds none', async () => {
    const org = await demoOrg();
    const breaches = await runSlaCheck();
    expect(breaches.filter((b) => b.org_id === org.id)).toEqual([]);

    const { rows } = await ownerPool.query(
      `SELECT count(*)::int AS n FROM ticket_events
       WHERE organization_id = $1 AND field = 'sla_breach'`,
      [org.id],
    );
    // 5 active breached tickets plus 2 closed late; the reopened one only breached resolution.
    expect(rows[0].n).toBeGreaterThanOrEqual(7);
  });

  it('lets each demo role sign in with the seed password', async () => {
    for (const handle of ['admin', 'tech1', 'user1']) {
      await expect(loginAs(DEMO_USERS[handle].email, SEED_PASSWORD)).resolves.toBeDefined();
    }
  });

  it('shows 5 breached and 3 at-risk active tickets in the API, like the queue tabs', async () => {
    const tech = await loginAs(DEMO_USERS.tech1.email);
    const active = 'status=open,in_progress,on_hold';
    const breached = await tech.get(`/api/tickets?${active}&sla=breached&pageSize=100`);
    const atRisk = await tech.get(`/api/tickets?${active}&sla=at_risk&pageSize=100`);
    expect(breached.body.pagination.total).toBe(5);
    expect(atRisk.body.pagination.total).toBe(3);
    const unassigned = await tech.get('/api/tickets?status=open&assignee=unassigned&pageSize=100');
    expect(unassigned.body.pagination.total).toBe(5);
  });

  it('hides internal notes and staff-only events from the requester, as for any ticket', async () => {
    const tech = await loginAs(DEMO_USERS.tech1.email);
    const { body: list } = await tech.get('/api/tickets?search=Outlook%20keeps%20asking');
    const ticket = list.data[0];

    const staffView = await tech.get(`/api/tickets/${ticket.id}/activity`);
    expect(staffView.body.data.some((item) => item.is_internal)).toBe(true);

    const requester = await loginAs(DEMO_USERS.user3.email);
    const requesterView = await requester.get(`/api/tickets/${ticket.id}/activity`);
    expect(requesterView.status).toBe(200);
    expect(requesterView.body.data.some((item) => item.is_internal)).toBe(false);
  });

  it('a second run replaces the demo org and leaves every other org untouched', async () => {
    const before = await otherOrgsSnapshot();
    const oldOrg = await demoOrg();

    await runSeed();

    const newOrg = await demoOrg();
    expect(newOrg.id).not.toBe(oldOrg.id);
    const { rows } = await ownerPool.query(
      `SELECT (SELECT count(*) FROM tickets WHERE organization_id = $1)::int AS old_tickets,
              (SELECT count(*) FROM users WHERE organization_id = $1)::int AS old_users,
              (SELECT count(*) FROM tickets WHERE organization_id = $2)::int AS new_tickets`,
      [oldOrg.id, newOrg.id],
    );
    expect(rows[0]).toEqual({ old_tickets: 0, old_users: 0, new_tickets: 45 });
    expect(await otherOrgsSnapshot()).toEqual(before);
    expect(before.map((o) => o.slug)).toEqual(expect.arrayContaining(['acme-corp', 'globex']));
  });

  it('refuses to run without a password, before touching the database', async () => {
    const before = await demoOrg();
    await expect(
      seedDemo(process.env.MIGRATION_DATABASE_URL, { password: '', log: quiet, table: quiet }),
    ).rejects.toThrow(/SEED_PASSWORD/);
    expect((await demoOrg()).id).toBe(before.id);
  });
});
