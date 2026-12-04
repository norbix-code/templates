// The confirmed interviews that start in the next 24 hours, without a reminder yet.
// Dates are unix seconds; the sandbox counts from a parsed 1970 date.
long now = Nbf.HoursBetween(DateTime.Parse("1970-01-01T00:00:00Z"), DateTime.UtcNow) * 3600;
return Nbf.Record(
  "status", "confirmed",
  "reminder_sent", false,
  "starts_at", Nbf.Record("$gt", now, "$lte", now + 24 * 3600));
