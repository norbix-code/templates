// Triage rules: turn the model's answer into the application's fields, and
// decide whether to propose an interview. The model only suggests: nothing
// here rejects a candidate, and hr_decision stays Hannah's.
var a = Steps.readCv.Output.json;
var items = Steps.findProjects.Output.items;
var rec = Trigger.New;
var f = Steps.facts.Output;

// The project the model named must be one of the projects it was given.
string bestId = Nbf.IsEmpty(a.best_project_id) ? "" : (string)a.best_project_id;
string projectName = "";
string leadId = "";
string leadName = "";
foreach (var p in items) {
  if (Nbf.ToText(p._id) == bestId) {
    projectName = (string)p.name;
    // expandReferences gives the lead as { id, display }
    if (!Nbf.IsEmpty(p.lead)) {
      leadId = Nbf.ToText(p.lead.id);
      leadName = Nbf.IsEmpty(p.lead.display) ? "" : (string)p.lead.display;
    }
  }
}
bool known = projectName != "";
string fit = known ? (string)a.best_fit : "none";
if (!(bool)a.is_cv) { fit = "none"; }

// One line per project, for Hannah and the lead.
string lines = "";
foreach (var x in a.projects) {
  lines = lines + (string)x.project_name + ": " + (string)x.fit + ". " + (string)x.reason + "\n";
}

// A proposed time: the second working day from now, 10:00 Amsterdam time
// (09:00 UTC in winter; the sandbox has no time zones).
var day = DateTime.UtcNow.Date.AddDays(2);
while (day.DayOfWeek == "Saturday" || day.DayOfWeek == "Sunday") { day = day.AddDays(1); }
var slot = day.AddHours(9);
long startsAt = Nbf.HoursBetween(DateTime.Parse("1970-01-01T00:00:00Z"), slot) * 3600;
string startsText = Nbf.FormatDate(slot, "dddd d MMMM") + ", 10:00 to 10:45 (Amsterdam time)";

var update = Nbf.Record(
  "status", "summarised",
  "summary", (string)a.summary,
  "years_experience", a.years_experience,
  "skills", a.skills,
  "best_project", known ? bestId : null,
  "best_fit", fit,
  "fit_reasons", (string)a.fit_reasons,
  "missing", (string)a.missing,
  "other_fits", lines,
  "read_error", null);

bool propose = fit == "strong" && leadId != "";
var interview = Nbf.Record(
  "application", Nbf.ToText(rec._id),
  "project", bestId,
  "candidate_name", (string)f.candidate_name,
  "candidate_email", (string)rec.candidate_email,
  "project_name", projectName,
  "lead", leadId,
  "starts_at", startsAt,
  "starts_text", startsText,
  "status", "proposed",
  "reminder_sent", false,
  "run_id", Nbf.ToText(Run.Id));

return Nbf.Record(
  "update", update, "propose", propose, "interview", interview, "lead", leadId,
  "first_name", (string)f.first_name, "candidate_name", (string)f.candidate_name,
  "project_name", projectName, "lead_name", leadName == "" ? "Our project lead" : leadName, "starts_text", startsText,
  "summary", (string)a.summary, "fit_reasons", (string)a.fit_reasons,
  "missing", Nbf.IsEmpty(a.missing) ? "Nothing named." : (string)a.missing);
