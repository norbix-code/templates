// The defects an end-to-end test of another Norbix shop found (5 December
// 2026), checked on Electron's own setup files and code so a re-apply keeps
// the fixes. docs/rutina-defects-check.md has the findings.

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
// @ts-expect-error js-yaml ships no types (the setup scripts use it untyped too).
import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { securityHeaders } from '../server/http.ts';
import { paymentLabel } from '../server/payments.ts';
import { settings } from '../server/config.ts';
import { isExpired, shownStatus } from '../src/domain/orders.ts';
import { countOf } from '../src/i18n.ts';

const NORBIX = path.resolve(import.meta.dirname, '../setup/norbix');
type Step = {
  id: string;
  kind: string;
  next?: string;
  then?: string;
  else?: string;
  uses?: string[];
  config?: Record<string, unknown>;
  action?: { templateId?: string };
};
type Workflow = { name: string; steps: Step[] };

const workflows: Record<string, Workflow> = Object.fromEntries(
  readdirSync(path.join(NORBIX, 'workflows')).map((f) => [
    f.replace('.yaml', ''),
    yaml.load(
      readFileSync(path.join(NORBIX, 'workflows', f), 'utf8'),
    ) as Workflow,
  ]),
);
const step = (wf: string, id: string) =>
  workflows[wf].steps.find((s) => s.id === id)!;
const expression = (wf: string, id: string) =>
  String(step(wf, id).config?.expression ?? '');

/** Every {key: value} pair anywhere in a value, with its key. */
function* pairs(value: unknown): Generator<[string, unknown]> {
  if (Array.isArray(value)) for (const v of value) yield* pairs(v);
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) {
      yield [k, v];
      yield* pairs(v);
    }
}

describe('A. the payment confirmation email chain', () => {
  it('A1: $oid only ever filters an _id (a reference field is a string)', () => {
    for (const [name, wf] of Object.entries(workflows))
      for (const s of wf.steps)
        for (const [key, value] of pairs(s.config))
          if (value && typeof value === 'object' && '$oid' in value)
            expect(`${name}.${s.id}.${key}`).toMatch(/\._id$/);
    // The order's cart reminders are found by the order id as a plain string.
    expect(
      (step('order-paid', 'stopReminders').config as { filter: unknown })
        .filter,
    ).toEqual({ order: '@Model.Request.orderId', state: 'active' });
  });

  it('A2: numbers are written through a transform-built object, never a per-field binding', () => {
    for (const [name, wf] of Object.entries(workflows))
      for (const s of wf.steps.filter((x) =>
        ['database.update', 'database.insert'].includes(x.kind),
      )) {
        const body = s.config?.update ?? s.config?.document;
        if (typeof body === 'string')
          expect(body, `${name}.${s.id}`).toMatch(
            /^@Model\.Steps\.\w+\.Output(\.\w+)?$/,
          );
        else
          for (const [field, value] of Object.entries(
            body as Record<string, unknown>,
          ))
            expect(
              typeof value === 'string' && value.startsWith('@Model'),
              `${name}.${s.id}.${field} is bound one value at a time`,
            ).toBe(false);
      }
  });

  it('A3: every value a template uses is printed as an @Model token, so Norbix collects it', () => {
    const dir = path.join(NORBIX, 'templates');
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.mjml'))) {
      const text = readFileSync(path.join(dir, f), 'utf8');
      const printed = new Set(
        [...text.matchAll(/@Model\.([\w.]+)/g)].map((m) => m[1]),
      );
      for (const m of text.matchAll(/(?<![@\w.])Model\.([\w.]+)/g))
        expect(printed.has(m[1]), `${f}: Model.${m[1]}`).toBe(true);
    }
  });

  it('A3: the reminder transform makes every value its templates print', () => {
    const who = expression('cart-reminder', 'who');
    for (const f of ['cart-reminder.mjml', 'cart-reminder-code.lt.mjml']) {
      const text = readFileSync(path.join(NORBIX, 'templates', f), 'utf8');
      for (const m of text.matchAll(/@Model\.Steps\.who\.Output\.(\w+)/g))
        expect(who, `${f}: ${m[1]}`).toContain(`"${m[1]}"`);
    }
  });

  it('A4: no workflow stores an email campaign id (email.send may answer campaignId: null)', () => {
    for (const [name, wf] of Object.entries(workflows)) {
      const text = JSON.stringify(wf);
      expect(text, name).not.toMatch(/campaignId|cmp_/);
    }
  });
});

describe('C/F. expired orders and late payments', () => {
  const now = Date.parse('2026-12-05T12:00:00Z');
  const past = now - 1;
  const future = now + 3_600_000;

  it('an unpaid order past its hold is expired, before and after the sweep', () => {
    expect(isExpired('awaiting-payment', past, 'held', now)).toBe(true);
    expect(isExpired('cancelled', past, 'released', now)).toBe(true);
  });

  it('fails safe: paid, shipped, still on hold, no hold time, or a monthly box', () => {
    expect(isExpired('paid', past, 'sold', now)).toBe(false);
    expect(isExpired('shipped', past, 'sold', now)).toBe(false);
    expect(isExpired('awaiting-payment', future, 'held', now)).toBe(false);
    expect(isExpired('awaiting-payment', 0, 'held', now)).toBe(false);
    expect(isExpired('awaiting-payment', NaN, 'held', now)).toBe(false);
    expect(isExpired('awaiting-payment', past, 'none', now)).toBe(false);
    // Cancelled from "Back to my cart" before the hold ran out: just cancelled.
    expect(isExpired('cancelled', future, 'released', now)).toBe(false);
  });

  it('the pages show "expired" over the stored status', () => {
    expect(shownStatus({ status: 'cancelled', expired: true })).toBe('expired');
    expect(shownStatus({ status: 'paid', expired: false })).toBe('paid');
  });

  it('"Order paid" notes a payment for a cancelled order instead of dropping it', () => {
    expect(step('order-paid', 'isOpen').else).toBe('late');
    expect(step('order-paid', 'late').then).toBe('markLate');
    const markLate = step('order-paid', 'markLate').config!;
    expect(markLate.filter).toEqual({ status: 'cancelled' });
    expect(markLate.update).toBe('@Model.Steps.who.Output.latePaid');
    expect(expression('order-paid', 'who')).toContain('"late_payment_at", now');
    // The stock is not touched: no stock step on that branch.
    expect(step('order-paid', 'markLate').next).toBe('lateLog');
    expect(step('order-paid', 'lateLog').next).toBeUndefined();
    const schema = JSON.parse(
      readFileSync(path.join(NORBIX, 'schemas/orders.json'), 'utf8'),
    ) as { schema: { properties: Record<string, { type?: string }> } };
    expect(schema.schema.properties.late_payment_at.type).toBe('integer');
  });
});

describe('E. copy and formatting', () => {
  it('emails print Lithuanian money as "3,00 €" and English as "€3.00"', () => {
    for (const [wf, id] of [
      ['order-paid', 'who'],
      ['cart-reminder', 'who'],
      ['box-order', 'plan'],
    ]) {
      const code = expression(wf, id);
      expect(code, wf).toContain('.Replace(".", ",") + " €"');
      expect(code, wf).not.toMatch(/"€" \+ \(/);
    }
    expect(expression('order-paid', 'who')).toContain('"nemokamai"');
  });

  it('every cart reminder carries a stop link (one click on the page behind it)', () => {
    expect(expression('cart-reminder', 'who')).toContain(
      '"stop_link", ((string)r.link).Replace("/recover#", "/recover?stop=1#")',
    );
    for (const f of [
      'cart-reminder.mjml',
      'cart-reminder.lt.mjml',
      'cart-reminder-code.mjml',
      'cart-reminder-code.lt.mjml',
    ])
      expect(
        readFileSync(path.join(NORBIX, 'templates', f), 'utf8'),
        f,
      ).toContain('href="@Model.Steps.who.Output.stop_link"');
  });

  it('says "test mode" only while the payments are in test mode', () => {
    const base = { ...settings, payments: 'norbix' as const };
    expect(paymentLabel({ ...base, paymentTestMode: true })).toBe(
      `${base.paymentProvider} (test mode)`,
    );
    expect(paymentLabel({ ...base, paymentTestMode: false })).toBe(
      base.paymentProvider,
    );
    expect(paymentLabel({ ...settings, payments: 'simulated' })).toBe(
      'Simulated',
    );
    // The workflow's label comes from the same switch (setup/apply.mjs).
    expect(JSON.stringify(workflows['payment-received'])).toContain(
      'provider":"${paymentLabel}"',
    );
    const apply = readFileSync(
      path.resolve(import.meta.dirname, '../setup/apply.mjs'),
      'utf8',
    );
    expect(apply).toMatch(
      /ids\.paymentLabel =\s+settings\.PAYMENT_TEST_MODE === 'false'\s+\? 'Norbix Payments'\s+: 'Norbix Payments \(test mode\)'/,
    );
  });

  it('counts with the right word form', () => {
    const lt: [string, string, string] = ['prekė', 'prekės', 'prekių'];
    const en: [string, string] = ['product', 'products'];
    expect(countOf('en', 1, en, lt)).toBe('1 product');
    expect(countOf('en', 0, en, lt)).toBe('0 products');
    expect(countOf('en', 2, en, lt)).toBe('2 products');
    expect(
      [1, 2, 9, 10, 11, 12, 19, 20, 21, 22, 101, 111].map((n) =>
        countOf('lt', n, en, lt),
      ),
    ).toEqual([
      '1 prekė',
      '2 prekės',
      '9 prekės',
      '10 prekių',
      '11 prekių',
      '12 prekių',
      '19 prekių',
      '20 prekių',
      '21 prekė',
      '22 prekės',
      '101 prekė',
      '111 prekių',
    ]);
  });

  it('sends HSTS when served over https in production, not on localhost', () => {
    expect(
      securityHeaders('https://shop.example.com', true)[
        'Strict-Transport-Security'
      ],
    ).toBe('max-age=31536000; includeSubDomains');
    expect(
      securityHeaders('http://localhost:3215', true)[
        'Strict-Transport-Security'
      ],
    ).toBeUndefined();
    expect(
      securityHeaders('https://shop.example.com', false)[
        'Strict-Transport-Security'
      ],
    ).toBeUndefined();
    expect(securityHeaders('http://localhost:3215', false)).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
    });
  });
});
