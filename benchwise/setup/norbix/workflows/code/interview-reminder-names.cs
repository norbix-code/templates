var r = Request;
string name = Nbf.IsEmpty(r.candidate_name) ? "" : ((string)r.candidate_name).Trim();
int space = name.IndexOf(" ");
return Nbf.Record("first_name", space > 0 ? name.Substring(0, space) : name);
