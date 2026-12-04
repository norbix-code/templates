import { describe, expect, it } from 'vitest';
import { roleOf } from './useWho';

describe('roleOf', () => {
  const ids = { organiserRoleId: 'pr_x_nr_org', speakerRoleId: 'pr_x_nr_spk' };

  it('reads role names and role ids', () => {
    expect(roleOf(['Organiser'], {})).toBe('organiser');
    expect(roleOf(['Authenticated', 'pr_x_nr_spk'], ids)).toBe('speaker');
  });

  it('an organiser who also speaks gets the organiser pages', () => {
    expect(roleOf(['pr_x_nr_spk', 'pr_x_nr_org'], ids)).toBe('organiser');
  });

  it('everyone else is an attendee', () => {
    expect(roleOf(['Authenticated'], ids)).toBe('attendee');
    expect(roleOf([], ids)).toBe('attendee');
  });
});
