// Recognizes the public demo organization (DEMO_ORG_SLUG), whose accounts share a published password.
//
// Why the demo org needs its own rules: everyone knows its password, so the protections that
// guard a secret password do nothing there, while the same features let one visitor lock
// everyone else out until the nightly reset:
// - Changing the password would take the account away from every other visitor.
// - Lockout after 5 wrong passwords protects against guessing a secret. The demo password
//   isn't secret, so a lockout only blocks visitors. The per-IP login rate limit still applies.
// Real organizations are never affected: the check is an exact match on one configured slug,
// and with DEMO_ORG_SLUG unset no org is the demo. Sign-up refuses that slug, so nobody can
// register an org that would get these rules.
import { env } from '../../config/env.js';
import { withOrg } from '../../db/withOrg.js';
import { findCurrentOrganization } from '../auth/auth.queries.js';

// Read on every call (not copied at startup), so tests can switch the demo org on and off.
export function isDemoSlug(slug) {
  return env.DEMO_ORG_SLUG !== undefined && slug === env.DEMO_ORG_SLUG;
}

// Inside a withOrg transaction: is the current org the demo org?
export async function isCurrentOrgDemo(client) {
  if (env.DEMO_ORG_SLUG === undefined) return false;
  const org = await findCurrentOrganization(client);
  return isDemoSlug(org?.slug);
}

// For code that has an org id but no transaction (login runs before any org is set).
export function isDemoOrgId(orgId) {
  if (env.DEMO_ORG_SLUG === undefined) return false;
  return withOrg(orgId, isCurrentOrgDemo);
}
