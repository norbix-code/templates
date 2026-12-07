// The one line under a buy button in the live demo (DEMO_MODE), where the
// purchase is imitated: no payment provider is called and no money moves.

export function DemoPaymentNote() {
  return (
    <p className="mt-2 text-xs text-fg-muted" data-testid="demo-payment-note">
      Demo: no money moves. Buying marks the ticket paid right away.
    </p>
  );
}
