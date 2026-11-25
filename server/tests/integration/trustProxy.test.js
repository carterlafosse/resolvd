// TRUST_PROXY_HOPS decides which X-Forwarded-For entry becomes req.ip, and so what the rate limits count.
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePools, createUser, nextTestIp } from '../helpers.js';

afterAll(closePools);

// The login limiter allows 10 attempts per IP per 15 minutes, so the 11th from the same
// req.ip is refused. Wrong passwords on a fresh user keep it from locking anything that matters.
function appWithHops(hops) {
  const original = env.TRUST_PROXY_HOPS;
  env.TRUST_PROXY_HOPS = hops;
  try {
    return createApp();
  } finally {
    env.TRUST_PROXY_HOPS = original;
  }
}

async function tenLogins(app, email, forwardedFor) {
  for (let i = 0; i < 10; i += 1) {
    await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', forwardedFor)
      .send({ email, password: 'Wrongpassw0rd' });
  }
}

function loginStatus(app, email, forwardedFor) {
  return request(app)
    .post('/api/auth/login')
    .set('X-Forwarded-For', forwardedFor)
    .send({ email, password: 'Wrongpassw0rd' })
    .then((res) => res.status);
}

describe('TRUST_PROXY_HOPS', () => {
  it('defaults to 1 hop', () => {
    expect(env.TRUST_PROXY_HOPS).toBe(1);
  });

  // Production with Vercel in front: browser -> Vercel (adds the browser's IP) -> Render's
  // load balancer (adds Vercel's IP) -> API. Supertest's own address plays the load balancer.
  it('with 2 hops, counts the client before the last proxy, whichever Vercel edge it came through', async () => {
    const app = appWithHops(2);
    const { email } = await createUser();
    const client = nextTestIp();
    const otherClient = nextTestIp();

    await tenLogins(app, email, `${client}, 198.51.100.1`);
    // Same client through a different Vercel address: still the same req.ip, still limited.
    expect(await loginStatus(app, email, `${client}, 198.51.100.2`)).toBe(429);
    // A different client through the same Vercel address has its own limit.
    expect(await loginStatus(app, email, `${otherClient}, 198.51.100.1`)).toBe(401);
  });

  it('with 1 hop, takes the last address, so everyone behind one proxy shares a limit', async () => {
    const app = appWithHops(1);
    const { email } = await createUser();
    const proxy = nextTestIp();

    await tenLogins(app, email, `203.0.113.10, ${proxy}`);
    // A different visitor through the same proxy is counted as the same IP. This is the
    // failure LOG_CLIENT_IP is there to spot after deploying.
    expect(await loginStatus(app, email, `203.0.113.11, ${proxy}`)).toBe(429);
  });
});
