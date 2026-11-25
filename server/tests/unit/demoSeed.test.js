// Unit tests for the demo seed's ticket plans: status mix, SLA states, and a workflow-valid history.
import { describe, expect, it } from 'vitest';
import { DEMO_TICKETS } from '../../db/seeds/demo-tickets.js';
import { DEMO_USERS } from '../../db/seeds/demo-users.js';
import { createRandom, planDemoTickets, planTicket } from '../../scripts/lib/seedDemo.js';
import { DEFAULT_CATEGORIES } from '../../src/modules/organizations/defaults.js';
import { slaSummary } from '../../src/modules/sla/sla.js';
import { TRANSITIONS } from '../../src/modules/tickets/workflow.js';

const NOW = new Date('2026-11-25T08:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const ACTIVE = ['open', 'in_progress', 'on_hold'];

const plans = planDemoTickets({ now: NOW });

// The plan in the snake_case shape slaSummary reads from a ticket row.
function slaOf(plan, now = NOW) {
  return slaSummary(
    {
      created_at: plan.createdAt,
      response_due_at: plan.responseDueAt,
      resolution_due_at: plan.resolutionDueAt,
      first_response_at: plan.firstResponseAt,
      resolved_at: plan.resolvedAt,
    },
    now,
  ).overall;
}

const count = (items, predicate) => items.filter(predicate).length;

describe('demo users', () => {
  it('has 1 admin, 3 technicians and 8 end users with @northbridge.test emails', () => {
    const users = Object.values(DEMO_USERS);
    expect(count(users, (u) => u.role === 'admin')).toBe(1);
    expect(count(users, (u) => u.role === 'technician')).toBe(3);
    expect(count(users, (u) => u.role === 'end_user')).toBe(8);
    for (const u of users) expect(u.email).toMatch(/^[a-z.]+@northbridge\.test$/);
  });
});

describe('planDemoTickets', () => {
  it('plans about 45 tickets with the planned status mix', () => {
    expect(plans).toHaveLength(45);
    const byStatus = Object.fromEntries(
      ['closed', 'resolved', 'in_progress', 'on_hold', 'open'].map((s) => [
        s,
        count(plans, (p) => p.status === s),
      ]),
    );
    // About 30% closed, 20% resolved, 25% in progress, 10% on hold, 15% open.
    expect(byStatus).toEqual({ closed: 13, resolved: 9, in_progress: 11, on_hold: 5, open: 7 });
    expect(count(plans, (p) => p.status === 'open' && p.assignee === null)).toBe(5);
  });

  it('gives 5 active tickets a breached SLA and 3 an at-risk one; the rest are on track', () => {
    const active = plans.filter((p) => ACTIVE.includes(p.status));
    expect(count(active, (p) => slaOf(p) === 'breached')).toBe(5);
    expect(count(active, (p) => slaOf(p) === 'at_risk')).toBe(3);
    expect(count(active, (p) => slaOf(p) === 'on_track')).toBe(active.length - 8);
  });

  it("matches each template's sla label, and finished tickets are met unless marked late", () => {
    const planned = DEMO_TICKETS.map((t) => planTicket(t, { now: NOW, random: createRandom() }));
    DEMO_TICKETS.forEach((t, i) => {
      const expected = { late: 'breached', breached: 'breached', at_risk: 'at_risk' }[t.sla];
      const fallback = ACTIVE.includes(t.status) ? 'on_track' : 'met';
      expect(slaOf(planned[i]), t.title).toBe(expected ?? fallback);
    });
  });

  it('spreads creation over the last 30 days, mostly recent', () => {
    for (const p of plans) {
      expect(p.createdAt.getTime()).toBeLessThan(NOW.getTime());
      expect(p.createdAt.getTime()).toBeGreaterThan(NOW.getTime() - 30 * DAY);
    }
    const lastWeek = count(plans, (p) => p.createdAt > new Date(NOW.getTime() - 7 * DAY));
    expect(lastWeek).toBeGreaterThan(plans.length / 2);
  });

  it('is the same every run for the same moment', () => {
    expect(planDemoTickets({ now: NOW })).toEqual(plans);
  });

  it('uses only known people and categories', () => {
    for (const p of plans) {
      expect(DEMO_USERS[p.requester].role).toBe('end_user');
      if (p.assignee !== null) expect(DEMO_USERS[p.assignee].role).toBe('technician');
      if (p.category !== null) expect(DEFAULT_CATEGORIES).toContain(p.category);
      for (const c of p.comments) expect([p.requester, p.assignee]).toContain(c.author);
    }
  });

  it('gives every worked ticket 1 to 5 comments, with internal notes among them', () => {
    const worked = plans.filter((p) => p.assignee !== null);
    for (const p of worked) {
      expect(p.comments.length).toBeGreaterThanOrEqual(1);
      expect(p.comments.length).toBeLessThanOrEqual(5);
    }
    expect(count(worked, (p) => p.comments.some((c) => c.isInternal))).toBeGreaterThan(10);
  });

  it('writes a history that follows the workflow and ends at the ticket status', () => {
    for (const p of plans) {
      const [created, ...rest] = p.events;
      expect(created).toMatchObject({ field: 'created', newValue: 'open', actor: p.requester });

      let status = 'open';
      let previousAt = created.at;
      for (const e of rest) {
        expect(e.at >= previousAt, p.title).toBe(true);
        expect(e.at <= NOW).toBe(true);
        previousAt = e.at;
        if (e.field !== 'status') continue;
        expect(e.oldValue).toBe(status);
        expect(TRANSITIONS[status]).toContain(e.newValue);
        status = e.newValue;
      }
      expect(status, p.title).toBe(p.status);
      expect(p.updatedAt).toEqual(
        previousAt > (p.firstResponseAt ?? 0) ? previousAt : p.firstResponseAt,
      );
    }
  });

  it('records the first public staff reply as the first response', () => {
    for (const p of plans.filter((plan) => plan.assignee !== null)) {
      const firstReply = p.comments.find((c) => !c.isInternal && c.author === p.assignee);
      expect(p.firstResponseAt).toEqual(firstReply.at);
      for (const c of p.comments) expect(c.at >= p.createdAt).toBe(true);
    }
    for (const p of plans.filter((plan) => plan.assignee === null)) {
      expect(p.firstResponseAt).toBeNull();
    }
  });

  it('has no requester reply after a ticket goes on hold (that would take it off hold)', () => {
    for (const p of plans.filter((plan) => plan.status === 'on_hold')) {
      const heldAt = p.events.find((e) => e.newValue === 'on_hold').at;
      const laterReplies = p.comments.filter((c) => c.author === p.requester && c.at > heldAt);
      expect(laterReplies, p.title).toEqual([]);
    }
  });

  it('records each breach once, as the SLA job would, with a system event', () => {
    for (const p of plans) {
      const breaches = p.events.filter((e) => e.field === 'sla_breach');
      expect(breaches.every((e) => e.actor === null)).toBe(true);
      expect(count(breaches, (e) => e.newValue === 'response')).toBe(p.responseBreachedAt ? 1 : 0);
      expect(count(breaches, (e) => e.newValue === 'resolution')).toBe(
        p.resolutionBreachedAt ? 1 : 0,
      );
      if (p.resolutionBreachedAt) expect(p.resolutionBreachedAt > p.resolutionDueAt).toBe(true);
    }
  });

  it('keeps reopened tickets assigned, with resolved_at cleared, inside the reopen window', () => {
    const reopened = plans.filter((p) => p.status === 'open' && p.assignee !== null);
    expect(reopened).toHaveLength(2);
    for (const p of reopened) {
      expect(p.resolvedAt).toBeNull();
      const resolvedAt = p.events.find((e) => e.newValue === 'resolved').at;
      const reopenedAt = p.events.find((e) => e.oldValue === 'resolved').at;
      expect(reopenedAt - resolvedAt).toBeLessThan(7 * DAY);
      expect(p.comments.at(-1)).toMatchObject({ author: p.requester, at: reopenedAt });
    }
  });

  it('refuses a template whose first comment is not a technician reply', () => {
    const template = { ...DEMO_TICKETS[0], comments: [['requester', 'Hello?']] };
    expect(() => planTicket(template, { now: NOW, random: createRandom() })).toThrow(/tech/);
  });
});
