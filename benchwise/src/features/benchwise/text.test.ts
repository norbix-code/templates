import { describe, expect, it } from 'vitest';
import {
  byFitThenNewest,
  careersFormProblem,
  cvFileProblem,
  dayToSeconds,
  matchesFor,
  otherFitLines,
  splitSkills,
  startsIn,
} from './text';
import type { Application, CareersForm, Project } from './types';

const app = (over: Partial<Application>): Application => ({
  _id: Math.random().toString(36),
  candidate_name: 'Test Person',
  candidate_email: 'test@example.com',
  status: 'summarised',
  ...over,
});

describe('byFitThenNewest', () => {
  it('puts CVs being read first, then strong, possible, weak, none', () => {
    const list = [
      app({ _id: 'weak', best_fit: 'weak' }),
      app({ _id: 'strong', best_fit: 'strong' }),
      app({ _id: 'reading', status: 'reading' }),
      app({ _id: 'none', best_fit: 'none' }),
      app({ _id: 'possible', best_fit: 'possible' }),
    ].sort(byFitThenNewest);
    expect(list.map((a) => a._id)).toEqual([
      'reading',
      'strong',
      'possible',
      'weak',
      'none',
    ]);
  });

  it('puts the newest first within the same fit', () => {
    const list = [
      app({ _id: 'old', best_fit: 'strong', received_at: 100 }),
      app({ _id: 'new', best_fit: 'strong', received_at: 200 }),
    ].sort(byFitThenNewest);
    expect(list[0]._id).toBe('new');
  });
});

describe('matchesFor', () => {
  it('counts the applications whose best project is this one, by fit', () => {
    const project = { _id: 'p1', name: 'Bank' } as Project;
    const counts = matchesFor(project, [
      app({ best_project: 'p1', best_fit: 'strong' }),
      app({ best_project: 'p1', best_fit: 'strong' }),
      app({ best_project: 'p1', best_fit: 'possible' }),
      app({ best_project: 'p2', best_fit: 'strong' }),
    ]);
    expect(counts).toEqual({ strong: 2, possible: 1, weak: 0, none: 0 });
  });
});

describe('cvFileProblem', () => {
  it('takes a PDF or a Word file up to 5 MB', () => {
    expect(
      cvFileProblem({ name: 'cv.pdf', size: 1000, type: 'application/pdf' }),
    ).toBeNull();
    expect(cvFileProblem({ name: 'cv.docx', size: 1000, type: '' })).toBeNull();
  });

  it('refuses other types, big files and empty files', () => {
    expect(
      cvFileProblem({ name: 'cv.png', size: 1000, type: 'image/png' }),
    ).toMatch(/PDF or a Word/);
    expect(
      cvFileProblem({
        name: 'cv.pdf',
        size: 6 * 1024 * 1024,
        type: 'application/pdf',
      }),
    ).toMatch(/5 MB/);
    expect(
      cvFileProblem({ name: 'cv.pdf', size: 0, type: 'application/pdf' }),
    ).toMatch(/empty/);
  });
});

describe('careersFormProblem', () => {
  const ok: CareersForm = {
    name: 'Sanne de Graaf',
    email: 'sanne@example.com',
    phone: '+31 20 555 0101',
    city: 'Utrecht',
    country: 'Netherlands',
    note: '',
    keepCv: true,
  };

  it('accepts a filled-in form', () => {
    expect(careersFormProblem(ok)).toBeNull();
  });

  it('asks for a name and a valid email', () => {
    expect(careersFormProblem({ ...ok, name: ' ' })).toMatch(/name/);
    expect(careersFormProblem({ ...ok, email: 'sanne@' })).toMatch(/email/);
  });

  it('refuses a phone number with letters', () => {
    expect(careersFormProblem({ ...ok, phone: 'call me' })).toMatch(/phone/);
  });
});

describe('small formats', () => {
  it('splits skills, drops duplicates and empty ones', () => {
    expect(splitSkills('React, TypeScript;; react ,AWS')).toEqual([
      'React',
      'TypeScript',
      'AWS',
    ]);
  });

  it('turns a day into unix seconds at noon UTC', () => {
    expect(dayToSeconds('2027-01-11')).toBe(Date.UTC(2027, 0, 11, 12) / 1000);
    expect(dayToSeconds('11/01/2027')).toBeNull();
  });

  it('says when a project starts', () => {
    const now = Date.UTC(2026, 11, 2);
    expect(startsIn(now / 1000 + 3 * 86400, now)).toBe('in 3 days');
    expect(startsIn(now / 1000 + 35 * 86400, now)).toBe('in 5 weeks');
    expect(startsIn(now / 1000 - 86400, now)).toBe('started');
  });

  it('reads the AI lines one per project', () => {
    expect(otherFitLines('Bank: strong. Good.\n\n Shop: weak. No.\n')).toEqual([
      'Bank: strong. Good.',
      'Shop: weak. No.',
    ]);
  });
});
