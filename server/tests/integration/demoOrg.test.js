// Demo org protections (DEMO_ORG_SLUG): no password changes, no lockout, reserved slug; real orgs unchanged.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';
import {
  app,
  closePools,
  createUser,
  findUserRow,
  login,
  loginAs,
  nextTestIp,
  registerOrg,
  TEST_PASSWORD,
  uniqueEmail,
} from '../helpers.js';

const WRONG = 'Wrongpassw0rd';
let demoSlug;

beforeAll(async () => {
  // A fresh org stands in for the demo org; switching DEMO_ORG_SLUG to its slug makes it one.
  ({
    org: { slug: demoSlug },
  } = await registerOrg());
});

afterEach(() => {
  env.DEMO_ORG_SLUG = undefined;
});

afterAll(closePools);

async function failLogins(email, times) {
  const statuses = [];
  for (let i = 0; i < times; i += 1) {
    const res = await login(email, WRONG);
    statuses.push(`${res.status} ${res.body.error.code}`);
  }
  return statuses;
}

describe('password changes', () => {
  it('refuses a demo account with 403 DEMO_ACCOUNT and keeps the old password', async () => {
    const user = await createUser({ orgSlug: demoSlug });
    const agent = await loginAs(user.email, user.password);
    const before = await findUserRow(user.id);
    env.DEMO_ORG_SLUG = demoSlug;

    const res = await agent
      .patch('/api/users/me')
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'Brandnewpassw0rd' });

    expect(res.status).toBe(403);
    expect(res.body.error).toEqual({
      code: 'DEMO_ACCOUNT',
      message: "Demo accounts can't change their password. The demo resets every night.",
    });
    expect((await findUserRow(user.id)).password_hash).toBe(before.password_hash);
    expect((await login(user.email, TEST_PASSWORD)).status).toBe(200);
  });

  it('refuses it even with a wrong current password, so the answer reveals nothing', async () => {
    const user = await createUser({ orgSlug: demoSlug });
    const agent = await loginAs(user.email, user.password);
    env.DEMO_ORG_SLUG = demoSlug;

    const res = await agent
      .patch('/api/users/me')
      .send({ currentPassword: WRONG, newPassword: 'Brandnewpassw0rd' });
    expect(res.status).toBe(403);
  });

  it('still lets a demo account change its name', async () => {
    const user = await createUser({ orgSlug: demoSlug });
    const agent = await loginAs(user.email, user.password);
    env.DEMO_ORG_SLUG = demoSlug;

    const res = await agent.patch('/api/users/me').send({ name: 'Renamed Visitor' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Renamed Visitor');
  });

  it('still lets accounts in other orgs change their password while a demo org is set', async () => {
    const user = await createUser();
    const agent = await loginAs(user.email, user.password);
    env.DEMO_ORG_SLUG = demoSlug;

    const res = await agent
      .patch('/api/users/me')
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'Brandnewpassw0rd' });
    expect(res.status).toBe(200);
    expect((await login(user.email, 'Brandnewpassw0rd')).status).toBe(200);
  });
});

describe('lockout', () => {
  it('never locks a demo account, and the right password still works after many wrong ones', async () => {
    const user = await createUser({ orgSlug: demoSlug });
    env.DEMO_ORG_SLUG = demoSlug;

    const statuses = await failLogins(user.email, 7);
    expect(statuses).toEqual(Array(7).fill('401 INVALID_CREDENTIALS'));
    const row = await findUserRow(user.id);
    expect(row).toMatchObject({ failed_login_attempts: 0, locked_until: null });
    expect((await login(user.email, TEST_PASSWORD)).status).toBe(200);
  });

  it('still locks accounts in other orgs after 5 failures while a demo org is set', async () => {
    const user = await createUser();
    env.DEMO_ORG_SLUG = demoSlug;

    await failLogins(user.email, 5);
    expect((await findUserRow(user.id)).locked_until).not.toBeNull();
    const res = await login(user.email, TEST_PASSWORD);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('locks the same org normally when DEMO_ORG_SLUG is not set', async () => {
    const user = await createUser({ orgSlug: demoSlug });

    await failLogins(user.email, 5);
    expect((await findUserRow(user.id)).locked_until).not.toBeNull();
  });

  it('keeps the per-IP login rate limit for demo accounts', async () => {
    const user = await createUser({ orgSlug: demoSlug });
    env.DEMO_ORG_SLUG = demoSlug;
    const ip = nextTestIp();

    const statuses = [];
    for (let i = 0; i < 11; i += 1) statuses.push((await login(user.email, WRONG, ip)).status);
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(401));
    expect(statuses[10]).toBe(429);
  });
});

describe('sign-up', () => {
  it('reserves the demo slug, answering like any taken slug', async () => {
    const reserved = `demo-${randomUUID().slice(0, 8)}`;
    env.DEMO_ORG_SLUG = reserved;

    const res = await request(app)
      .post('/api/auth/register-organization')
      .set('X-Forwarded-For', nextTestIp())
      .send({
        organizationName: 'Pretend Demo',
        slug: reserved,
        name: 'Someone',
        email: uniqueEmail('admin'),
        password: TEST_PASSWORD,
      });
    expect(res.status).toBe(409);
    expect(res.body.error.details.fieldErrors.slug).toEqual(['That URL name is taken']);
  });
});
