import { describe, expect, it } from 'vitest';

import { getDatabaseName, isSecurityDatabase } from './db-guard';

describe('getDatabaseName', () => {
  it('extracts the path segment as the database name', () => {
    expect(
      getDatabaseName(
        'postgresql://user:pass@localhost:5433/purrlabel_security',
      ),
    ).toBe('purrlabel_security');
  });

  it('returns null for a malformed URL', () => {
    expect(getDatabaseName('not-a-url')).toBeNull();
  });

  it('returns null when the value is undefined', () => {
    expect(getDatabaseName(undefined)).toBeNull();
  });

  it('returns null for an empty path', () => {
    expect(
      getDatabaseName('postgresql://user:pass@localhost:5433/'),
    ).toBeNull();
  });
});

describe('isSecurityDatabase', () => {
  it('accepts a database name ending in _security', () => {
    expect(
      isSecurityDatabase(
        'postgresql://user:pass@localhost:5433/purrlabel_security',
      ),
    ).toBe(true);
  });

  it('rejects the plain dev database', () => {
    expect(
      isSecurityDatabase('postgresql://user:pass@localhost:5433/purrlabel'),
    ).toBe(false);
  });

  it('rejects a name that merely contains _security instead of ending with it', () => {
    expect(
      isSecurityDatabase(
        'postgresql://user:pass@localhost:5433/purrlabel_security_old',
      ),
    ).toBe(false);
  });

  it('rejects a malformed URL (failure path)', () => {
    expect(isSecurityDatabase('not-a-url')).toBe(false);
  });

  it('rejects an empty or missing value (failure path)', () => {
    expect(isSecurityDatabase('')).toBe(false);
    expect(isSecurityDatabase(undefined)).toBe(false);
  });
});
