// What the thank-you email needs, before the AI step runs.
var rec = Trigger.New;
string name = Nbf.IsEmpty(rec.candidate_name) ? "" : ((string)rec.candidate_name).Trim();
string first = name;
int space = name.IndexOf(" ");
if (space > 0) { first = name.Substring(0, space); }
string file = Nbf.IsEmpty(rec.cv_file_name) ? "your CV" : (string)rec.cv_file_name;
// What the candidate agreed to on the careers form.
bool keep = !Nbf.IsEmpty(rec.keep_cv) && (bool)rec.keep_cv;
string later = keep
  ? "Otherwise we keep your CV for 12 months, as you agreed, and look again when new projects come in."
  : "Otherwise we delete your CV after this round, as you asked.";
return Nbf.Record("first_name", first, "candidate_name", name, "file_name", file, "later", later);
