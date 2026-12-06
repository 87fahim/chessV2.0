import { afterEach, describe, expect, it } from 'vitest';
import { readSessionSidebarExpanded, resolveSidebarOpen, writeSessionSidebarExpanded } from './sidebarPref';

describe('sidebarPref', () => {
  afterEach(() => {
    sessionStorage.removeItem('chess.sidebarExpanded');
  });

  it('returns null when the user has not chosen yet', () => {
    expect(readSessionSidebarExpanded()).toBeNull();
  });

  it('persists expand and collapse for the session', () => {
    writeSessionSidebarExpanded(true);
    expect(readSessionSidebarExpanded()).toBe(true);
    writeSessionSidebarExpanded(false);
    expect(readSessionSidebarExpanded()).toBe(false);
  });
});

describe('resolveSidebarOpen', () => {
  it('opens on a wide screen when the user has not chosen yet', () => {
    expect(resolveSidebarOpen(true, null, false)).toBe(true);
  });

  it('keeps a saved collapse on a wide screen', () => {
    expect(resolveSidebarOpen(true, false, false)).toBe(false);
  });

  it('auto-closes on a narrow screen even if the saved choice is open', () => {
    expect(resolveSidebarOpen(false, true, false)).toBe(false);
  });

  it('stays open on a narrow screen after the user expands it', () => {
    expect(resolveSidebarOpen(false, true, true)).toBe(true);
  });
});
