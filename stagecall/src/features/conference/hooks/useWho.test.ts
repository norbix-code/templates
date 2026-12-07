import { describe, expect, it } from 'vitest';
import { canOf, demoLoginOf, roleOf } from './useWho';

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

describe('the live demo logins', () => {
  const ids = {
    demoViewerRoleId: 'pr_x_nr_dv',
    demoManagerRoleId: 'pr_x_nr_dm',
  };

  it('are found by role name or id', () => {
    expect(demoLoginOf(['pr_x_nr_dv'], ids)).toBe('viewer');
    expect(demoLoginOf(['demo-manager'], {})).toBe('manager');
    expect(demoLoginOf(['Organiser'], ids)).toBeUndefined();
  });

  it('the viewer gets no buttons, the manager no invitations', () => {
    expect(canOf('organiser', 'viewer')).toEqual({
      review: false,
      move: false,
      invite: false,
      sell: false,
    });
    expect(canOf('organiser', 'manager')).toMatchObject({
      review: true,
      move: true,
      invite: false,
      sell: true,
    });
    expect(canOf('organiser')).toMatchObject({
      review: true,
      move: true,
      invite: true,
    });
    expect(canOf('attendee').review).toBe(false);
  });
});
