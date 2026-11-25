// Resets the demo organization (Northbridge Logistics) to realistic tickets dated relative to now.
// Only the demo org is deleted and recreated; every other organization is left untouched.
import bcrypt from 'bcryptjs';
import pg from 'pg';
import { DEMO_TICKETS } from '../../db/seeds/demo-tickets.js';
import { DEMO_ORG, DEMO_USERS } from '../../db/seeds/demo-users.js';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SLA_POLICIES,
} from '../../src/modules/organizations/defaults.js';
import { computeDueDates } from '../../src/modules/sla/sla.js';

const BCRYPT_COST = 12;
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const FIRST_TICKET_NUMBER = 1001;

// Matches the name assignment events store when nobody is assigned (tickets.service.js).
const UNASSIGNED = 'Unassigned';

const POLICIES = Object.fromEntries(DEFAULT_SLA_POLICIES.map((p) => [p.priority, p]));

// A small seeded random number generator (mulberry32). The same seed gives the same sequence,
// so every nightly reset produces the same demo, just shifted to the current date.
export function createRandom(seed = 20261125) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// How far into its SLA clock an active ticket is, as a share of that clock's window. Breached
// and at risk follow the rules in src/modules/sla/sla.js (past the deadline; under 25% left).
const ELAPSED_SHARE = {
  breached: [1.15, 1.8],
  at_risk: [0.8, 0.92],
  on_track: [0.1, 0.55],
};

// Turns one template into a dated ticket with its comments and events. Pure (no database), so
// the timeline rules are unit tested. Times are Date objects; people are user handles.
//
// The timeline follows the real workflow:
//   created -> assigned (open -> in_progress) -> first public reply (the first response)
//   -> more comments -> on_hold | resolved -> closed (requester confirms) | open (reopened)
// Comments and events are spaced across the ticket's life, and every time is before `now`.
export function planTicket(template, { now, random, assignedByAdmin = false }) {
  const between = (lo, hi) => lo + (hi - lo) * random();
  const policy = POLICIES[template.priority];
  const responseWindow = policy.responseMinutes * MINUTE;
  const resolutionWindow = policy.resolutionMinutes * MINUTE;
  const nowMs = now.getTime();
  const { status, assignee, comments } = template;
  const reopened = status === 'open' && assignee !== null;
  const finished = status === 'resolved' || status === 'closed';

  if (assignee === null && comments.length > 0) {
    throw new Error(`Demo ticket "${template.title}" has comments but nobody assigned`);
  }
  if (assignee !== null && comments[0]?.[0] !== 'tech') {
    throw new Error(`Demo ticket "${template.title}" must start with a 'tech' reply`);
  }

  // ----- When it was created, resolved and closed -----
  let createdMs;
  let resolvedMs = null;
  let closedMs = null;
  if (finished) {
    const late = template.sla === 'late';
    const timeToResolve = resolutionWindow * (late ? between(1.2, 1.6) : between(0.15, 0.8));
    if (status === 'closed') {
      // Squaring the random number weights ages towards recent days (most tickets are new).
      const closeLag = between(4 * HOUR, 2 * DAY);
      const age = Math.max(timeToResolve + closeLag + HOUR, DAY * (1 + 29 * random() ** 2));
      createdMs = nowMs - age;
      resolvedMs = createdMs + timeToResolve;
      closedMs = resolvedMs + closeLag;
    } else {
      // Resolved in the last few days, so the requester can still confirm or reopen it.
      resolvedMs = nowMs - (2 * HOUR + 5 * DAY * random() ** 2);
      createdMs = resolvedMs - timeToResolve;
    }
  } else {
    // An unassigned ticket's deciding clock is the response; once someone has replied, it's
    // the resolution.
    const window = assignee === null ? responseWindow : resolutionWindow;
    const [lo, hi] = ELAPSED_SHARE[template.sla ?? 'on_track'];
    createdMs = nowMs - window * between(lo, hi);
  }
  const { responseDueAt, resolutionDueAt } = computeDueDates(new Date(createdMs), policy);

  const events = [{ actor: template.requester, field: 'created', newValue: 'open', at: createdMs }];
  const planned = [];
  let firstResponseMs = null;
  let reopenMs = null;

  if (assignee !== null) {
    // The first reply comes well inside the response window, before anything else happens.
    const workEnd = resolvedMs ?? nowMs;
    const replyDelay = Math.min(responseWindow * between(0.15, 0.7), (workEnd - createdMs) * 0.4);
    firstResponseMs = createdMs + replyDelay;
    const assignedMs = createdMs + replyDelay * between(0.3, 0.7);
    const assignedBy = assignedByAdmin ? 'admin' : assignee;
    events.push(
      {
        actor: assignedBy,
        field: 'assignee',
        oldValue: UNASSIGNED,
        newValue: DEMO_USERS[assignee].name,
        at: assignedMs,
      },
      {
        actor: assignedBy,
        field: 'status',
        oldValue: 'open',
        newValue: 'in_progress',
        at: assignedMs,
      },
    );

    // A reopened ticket was resolved part way through, then the requester's last reply
    // reopened it. Its other comments come before the resolution.
    if (reopened) {
      resolvedMs = firstResponseMs + (nowMs - firstResponseMs) * between(0.4, 0.6);
      reopenMs = resolvedMs + (nowMs - resolvedMs) * between(0.4, 0.8);
    }
    const conversation = reopened ? comments.slice(0, -1) : comments;
    // Comments after the first reply are spaced evenly up to the end of the work.
    const spanEnd = resolvedMs ?? firstResponseMs + (nowMs - firstResponseMs) * between(0.6, 0.9);
    const step = (spanEnd - firstResponseMs) / conversation.length;
    conversation.forEach(([author, body], i) => {
      planned.push({ author, body, at: firstResponseMs + step * i });
    });

    if (status === 'on_hold') {
      // Put on hold straight after the first reply, which asks the requester for something.
      events.push({
        actor: assignee,
        field: 'status',
        oldValue: 'in_progress',
        newValue: 'on_hold',
        at: firstResponseMs + Math.min(2 * MINUTE, step / 2),
      });
    }
    if (finished || reopened) {
      events.push({
        actor: assignee,
        field: 'status',
        oldValue: 'in_progress',
        newValue: 'resolved',
        at: resolvedMs,
      });
    }
    if (status === 'closed') {
      events.push({
        actor: template.requester,
        field: 'status',
        oldValue: 'resolved',
        newValue: 'closed',
        at: closedMs,
      });
    }
    if (reopened) {
      const [author, body] = comments.at(-1);
      planned.push({ author, body, at: reopenMs });
      events.push({
        actor: template.requester,
        field: 'status',
        oldValue: 'resolved',
        newValue: 'open',
        at: reopenMs,
      });
      // Reopening clears resolved_at, as the status service does.
      resolvedMs = null;
    }
  }

  // ----- Breach marks, as the SLA job would have recorded them -----
  // A clock is breached when it was completed after its deadline or is still running past it
  // (clockState in sla.js). The job runs every 5 minutes, so it records a breach a few
  // minutes after the deadline, or after the reopen that set the clock running again.
  const breachAt = (dueMs, completedMs) => {
    if ((completedMs ?? nowMs) <= dueMs) return null;
    return Math.min(nowMs, Math.max(dueMs, reopenMs ?? 0) + between(1, 5) * MINUTE);
  };
  const responseBreachedMs = breachAt(responseDueAt.getTime(), firstResponseMs);
  const resolutionBreachedMs = breachAt(resolutionDueAt.getTime(), resolvedMs);
  if (responseBreachedMs !== null) {
    events.push({ actor: null, field: 'sla_breach', newValue: 'response', at: responseBreachedMs });
  }
  if (resolutionBreachedMs !== null) {
    events.push({
      actor: null,
      field: 'sla_breach',
      newValue: 'resolution',
      at: resolutionBreachedMs,
    });
  }
  events.sort((a, b) => a.at - b.at);

  const toDate = (ms) => (ms === null ? null : new Date(ms));
  // updated_at moves whenever the ticket row changes: its events and the first response.
  const updatedMs = Math.max(...events.map((e) => e.at), firstResponseMs ?? 0);

  return {
    title: template.title,
    description: template.description,
    category: template.category,
    priority: template.priority,
    status,
    requester: template.requester,
    assignee,
    createdAt: new Date(createdMs),
    updatedAt: new Date(updatedMs),
    responseDueAt,
    resolutionDueAt,
    firstResponseAt: toDate(firstResponseMs),
    resolvedAt: toDate(resolvedMs),
    closedAt: toDate(closedMs),
    responseBreachedAt: toDate(responseBreachedMs),
    resolutionBreachedAt: toDate(resolutionBreachedMs),
    comments: planned.map(({ author, body, at }) => ({
      author: author === 'requester' ? template.requester : assignee,
      body,
      isInternal: author === 'note',
      at: new Date(at),
    })),
    events: events.map((e) => ({ ...e, at: new Date(e.at) })),
  };
}

// Every demo ticket, planned and sorted by creation time (ticket numbers follow that order).
export function planDemoTickets({ now = new Date(), random = createRandom() } = {}) {
  return DEMO_TICKETS.map((template, i) =>
    // An admin hands out every fourth ticket; technicians pick up the rest themselves.
    planTicket(template, { now, random, assignedByAdmin: i % 4 === 0 }),
  ).sort((a, b) => a.createdAt - b.createdAt);
}

// Deletes the demo org and everything in it, children first (the foreign keys require it).
// Only rows of that one org are touched.
export async function deleteDemoOrg(client, slug = DEMO_ORG.slug) {
  const { rows } = await client.query('SELECT id FROM organizations WHERE slug = $1 FOR UPDATE', [
    slug,
  ]);
  if (rows.length === 0) return false;
  const orgId = rows[0].id;
  for (const table of [
    'ticket_events',
    'ticket_comments',
    'tickets',
    'sla_policies',
    'categories',
    'users',
  ]) {
    // Table names come from the fixed list above, never from input.
    await client.query(`DELETE FROM ${table} WHERE organization_id = $1`, [orgId]);
  }
  await client.query('DELETE FROM organizations WHERE id = $1', [orgId]);
  return true;
}

export async function seedDemo(
  connectionString,
  {
    password = process.env.SEED_PASSWORD,
    now = new Date(),
    log = console.log,
    table = console.table,
  } = {},
) {
  if (!connectionString) {
    throw new Error('MIGRATION_DATABASE_URL is not set. Add it to server/.env (see .env.example).');
  }
  if (!password) {
    throw new Error('SEED_PASSWORD is not set. Every demo user signs in with it.');
  }

  const tickets = planDemoTickets({ now });
  const random = createRandom(7);
  // Every demo user shares the demo password, so one hash (one slow bcrypt run) is enough.
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  // Connects as the owner role, which bypasses RLS, so no org needs to be set.
  const client = new pg.Client({ connectionString });
  await client.connect();

  try {
    // One transaction: visitors see either yesterday's demo or today's, never half of one.
    await client.query('BEGIN');
    await deleteDemoOrg(client);

    const { rows: orgRows } = await client.query(
      `INSERT INTO organizations (name, slug, next_ticket_number, created_at)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [
        DEMO_ORG.name,
        DEMO_ORG.slug,
        FIRST_TICKET_NUMBER + tickets.length,
        new Date(now.getTime() - 60 * DAY),
      ],
    );
    const orgId = orgRows[0].id;

    const userIds = {};
    for (const [handle, user] of Object.entries(DEMO_USERS)) {
      const { rows } = await client.query(
        `INSERT INTO users (organization_id, name, email, password_hash, role, department,
                            last_login_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [
          orgId,
          user.name,
          user.email,
          passwordHash,
          user.role,
          user.department,
          // So the admin's user list shows recent sign-ins rather than "Never".
          new Date(now.getTime() - (HOUR + 4 * DAY * random())),
          new Date(now.getTime() - 60 * DAY),
        ],
      );
      userIds[handle] = rows[0].id;
    }
    const idOf = (handle) => (handle === null ? null : userIds[handle]);

    const { rows: categoryRows } = await client.query(
      `INSERT INTO categories (organization_id, name) SELECT $1, unnest($2::text[])
       RETURNING id, name`,
      [orgId, DEFAULT_CATEGORIES],
    );
    const categoryIds = Object.fromEntries(categoryRows.map((c) => [c.name, c.id]));

    for (const policy of DEFAULT_SLA_POLICIES) {
      await client.query(
        `INSERT INTO sla_policies (organization_id, priority, response_minutes, resolution_minutes)
         VALUES ($1, $2, $3, $4)`,
        [orgId, policy.priority, policy.responseMinutes, policy.resolutionMinutes],
      );
    }

    for (const [i, t] of tickets.entries()) {
      const { rows } = await client.query(
        `INSERT INTO tickets (organization_id, ticket_number, title, description, status, priority,
           category_id, requester_id, assignee_id, response_due_at, resolution_due_at,
           first_response_at, resolved_at, closed_at, response_breached_at,
           resolution_breached_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
         RETURNING id`,
        [
          orgId,
          FIRST_TICKET_NUMBER + i,
          t.title,
          t.description,
          t.status,
          t.priority,
          t.category === null ? null : categoryIds[t.category],
          idOf(t.requester),
          idOf(t.assignee),
          t.responseDueAt,
          t.resolutionDueAt,
          t.firstResponseAt,
          t.resolvedAt,
          t.closedAt,
          t.responseBreachedAt,
          t.resolutionBreachedAt,
          t.createdAt,
          t.updatedAt,
        ],
      );
      const ticketId = rows[0].id;

      for (const c of t.comments) {
        await client.query(
          `INSERT INTO ticket_comments (organization_id, ticket_id, author_id, body, is_internal,
                                        created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [orgId, ticketId, idOf(c.author), c.body, c.isInternal, c.at],
        );
      }
      for (const e of t.events) {
        await client.query(
          `INSERT INTO ticket_events (organization_id, ticket_id, actor_id, field, old_value,
                                      new_value, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [orgId, ticketId, idOf(e.actor), e.field, e.oldValue ?? null, e.newValue ?? null, e.at],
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

  log(
    `Reset ${DEMO_ORG.name} with ${Object.keys(DEMO_USERS).length} users and ${tickets.length} tickets.`,
  );
  log('Every demo user signs in with SEED_PASSWORD. Other organizations were not changed.');
  table(Object.values(DEMO_USERS).map(({ name, email, role }) => ({ name, email, role })));
  return { tickets };
}
