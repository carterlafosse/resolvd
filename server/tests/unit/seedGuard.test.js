// npm run seed wipes every organization, so it must refuse any database that isn't on this machine.
// npm run seed:demo must not: the Neon setup and the nightly reset run it against a hosted database.
import { describe, expect, it } from 'vitest';
import { assertLocalDatabase, seed } from '../../scripts/lib/seed.js';
import { seedDemo } from '../../scripts/lib/seedDemo.js';

const LOCAL = 'postgres://resolvd_owner:placeholder@localhost:5432/resolvd_dev';
const LOOPBACK = 'postgres://resolvd_app:placeholder@127.0.0.1:5432/resolvd_dev';
const HOSTED = 'postgres://resolvd_owner:placeholder@hosted-db.example.com/resolvd';
const quiet = () => {};

describe('assertLocalDatabase', () => {
  it('accepts localhost and 127.0.0.1', () => {
    expect(() => assertLocalDatabase('DATABASE_URL', LOCAL)).not.toThrow();
    expect(() => assertLocalDatabase('DATABASE_URL', LOOPBACK)).not.toThrow();
  });

  it.each([
    ['a hosted database', HOSTED],
    ['a look-alike host', 'postgres://u:p@localhost.example.com/db'],
    ['another 127.x host name', 'postgres://u:p@127.0.0.1.nip.io/db'],
  ])('refuses %s, naming the setting and the host but never the password', (_, url) => {
    let message;
    try {
      assertLocalDatabase('MIGRATION_DATABASE_URL', url);
    } catch (err) {
      message = err.message;
    }
    expect(message).toMatch(
      /^Refusing to seed: MIGRATION_DATABASE_URL points at ".+", not localhost/,
    );
    expect(message).not.toContain('placeholder');
    expect(message).not.toMatch(/:p@/);
  });

  it('refuses a missing or unreadable URL', () => {
    expect(() => assertLocalDatabase('DATABASE_URL', undefined)).toThrow(/DATABASE_URL is not set/);
    expect(() => assertLocalDatabase('DATABASE_URL', 'not a url')).toThrow(/not a valid/);
  });
});

describe('seed', () => {
  // Each call would truncate everything if the guard let it through to the database. The
  // hosted address doesn't exist, so even a broken guard couldn't reach a real server; the
  // message proves the refusal came from the guard, not from a failed connection.
  it('refuses when the owner URL points at a hosted database', async () => {
    await expect(
      seed(HOSTED, { password: 'unused', appDatabaseUrl: LOCAL, log: quiet, table: quiet }),
    ).rejects.toThrow(/Refusing to seed: MIGRATION_DATABASE_URL points at "hosted-db.example.com/);
  });

  it('refuses when only the app URL points at a hosted database', async () => {
    await expect(
      seed(LOCAL, { password: 'unused', appDatabaseUrl: HOSTED, log: quiet, table: quiet }),
    ).rejects.toThrow(/Refusing to seed: DATABASE_URL points at "hosted-db.example.com/);
  });

  it('refuses when the app URL is missing', async () => {
    await expect(
      seed(LOCAL, { password: 'unused', appDatabaseUrl: '', log: quiet, table: quiet }),
    ).rejects.toThrow(/DATABASE_URL is not set/);
  });
});

describe('seedDemo', () => {
  // The .invalid top-level domain never resolves (RFC 6761), so the call can't reach a real
  // server. A DNS error proves seedDemo got past its own checks and tried to connect; a
  // "Refusing to seed" error would mean someone added the localhost guard to it.
  it('is not limited to localhost, so the hosted demo can be reset', async () => {
    const error = await seedDemo(
      'postgres://resolvd_owner:placeholder@hosted-db.invalid:5432/resolvd',
      {
        password: 'unused',
        log: quiet,
        table: quiet,
      },
    ).catch((err) => err);

    expect(error).toBeInstanceOf(Error);
    expect(error.message).not.toMatch(/Refusing to seed/);
    expect(['ENOTFOUND', 'EAI_AGAIN']).toContain(error.code);
  });
});
