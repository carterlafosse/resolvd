// Tests for the sign-in page's demo accounts box, which shows the password only when it's configured.
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockSession, renderWithProviders } from '../../test/renderWithProviders.jsx';
import { LoginPage } from './LoginPage.jsx';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('LoginPage demo accounts', () => {
  it('lists one demo account per role and the shared password when VITE_DEMO_PASSWORD is set', () => {
    vi.stubEnv('VITE_DEMO_PASSWORD', 'example-demo-pass');
    vi.stubGlobal('fetch', vi.fn(mockSession(null)));
    renderWithProviders(<LoginPage />, { route: '/login' });

    expect(screen.getByText('Admin: priya.shah@northbridge.test')).toBeTruthy();
    expect(screen.getByText('Technician: marcus.bell@northbridge.test')).toBeTruthy();
    expect(screen.getByText('End user: hannah.cole@northbridge.test')).toBeTruthy();
    expect(screen.getByText('example-demo-pass')).toBeTruthy();
  });

  it('shows a placeholder and no accounts when no demo password is configured', () => {
    vi.stubEnv('VITE_DEMO_PASSWORD', '');
    vi.stubGlobal('fetch', vi.fn(mockSession(null)));
    renderWithProviders(<LoginPage />, { route: '/login' });

    expect(
      screen.getByText('Demo accounts will be listed here when the live demo is set up.'),
    ).toBeTruthy();
    expect(screen.queryByText(/northbridge\.test/)).toBeNull();
  });
});
