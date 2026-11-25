// Loads and validates environment variables once at startup, so bad config fails fast and clearly.
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const file = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';

// Real environment variables win over the file (dotenv doesn't override by default),
// which is how Render, CI and one-off PowerShell commands supply values.
dotenv.config({ path: fileURLToPath(new URL(`../../${file}`, import.meta.url)), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32),
  CLIENT_ORIGIN: z.url(),
  // How many proxies sit in front of the API (Render's load balancer, plus Vercel's rewrite in
  // production). req.ip, and so rate limiting, depends on it. See docs/deployment.md.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(1),
  // When true, GET /api/health logs the client IP the app sees, to check TRUST_PROXY_HOPS.
  LOG_CLIENT_IP: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  // Slug of the public demo org (shared, published password). Its accounts can't change their
  // password or be locked out. Unset (the default) means no org is treated as the demo.
  DEMO_ORG_SLUG: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  // Only key names and rule messages are printed, never the values, so secrets stay out of logs.
  // console is used because the logger itself depends on this config.
  console.error(`Invalid environment configuration (check server/${file}):`);
  for (const [key, messages] of Object.entries(z.flattenError(result.error).fieldErrors)) {
    console.error(`  ${key}: ${messages.join('; ')}`);
  }
  process.exit(1);
}

export const env = result.data;
export const isProd = env.NODE_ENV === 'production';
