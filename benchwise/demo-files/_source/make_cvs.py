"""Makes the 30 made-up CVs as PDFs (Chrome headless prints HTML), in four layouts,
and seed.json for `npm run reset`. Run: python3 demo-files/_source/make_cvs.py
Writes demo-files/cvs/<name>.pdf and demo-files/seed.json. Nobody in them is real."""
import html
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from people import C, PROJECTS, SAMPLES  # noqa: E402

ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "cvs")
TMP = os.path.join(HERE, ".build")
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
e = html.escape

PHONES = {"Netherlands": "+31 20 555 0{:03d}", "United Kingdom": "+44 7700 900{:03d}", "United States": "+1 312 555 01{:02d}"}


def phone(c, i):
    return PHONES[c["country"]].format(i + 10)


def jobs_html(c):
    out = ""
    for title, company, a, b, bullets in c["jobs"]:
        lis = "".join(f"<li>{e(x)}</li>" for x in bullets)
        out += f"<div class='job'><div class='jt'><b>{e(title)}</b>, {e(company)}<span>{a} – {b}</span></div><ul>{lis}</ul></div>"
    return out


CSS = {
    "classic": """body{font-family:Georgia,serif;margin:48px 56px;color:#222}h1{font-size:30px;margin:0}
      .sub{color:#555;margin:4px 0 18px}h2{font-size:15px;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid #999;
      padding-bottom:3px;margin-top:22px}.jt span{float:right;color:#666}ul{margin:4px 0 10px}li{margin:2px 0}""",
    "sidebar": """body{font-family:Helvetica,Arial,sans-serif;margin:0;color:#1f2933;display:flex;min-height:100vh}
      aside{width:32%;background:#1e3a5f;color:#e6eef7;padding:40px 24px}main{padding:40px 32px;width:68%}
      h1{font-size:26px;margin:0 0 6px;color:#fff}aside h2{color:#9fc3e7;font-size:13px;text-transform:uppercase;margin-top:24px}
      main h2{color:#1e3a5f;font-size:16px;margin-top:0}.jt span{display:block;color:#7b8794;font-size:13px}
      .tag{display:inline-block;background:#2f5583;border-radius:3px;padding:2px 6px;margin:2px;font-size:12px}""",
    "modern": """body{font-family:'Helvetica Neue',Arial,sans-serif;margin:0;color:#111}header{background:#0f766e;color:#fff;
      padding:36px 48px}h1{margin:0;font-size:32px;font-weight:800}.sub{opacity:.9}section{padding:6px 48px}
      h2{color:#0f766e;font-size:17px;margin:20px 0 6px}.jt span{color:#6b7280;margin-left:8px;font-size:13px}
      .tag{display:inline-block;border:1px solid #0f766e;color:#0f766e;border-radius:12px;padding:1px 9px;margin:2px;font-size:12px}""",
    "plain": """body{font-family:Arial,sans-serif;margin:40px;color:#000;font-size:14px}h1{font-size:22px;margin:0 0 4px}
      h2{font-size:15px;margin:18px 0 4px}.jt span{margin-left:6px}""",
}


def cv_html(c, i):
    tags = "".join(f"<span class='tag'>{e(s)}</span> " for s in c["skills"])
    contact = f"{e(c['city'])}, {e(c['country'])} · {e(c['email'])} · {phone(c, i)}"
    profile = (f"{c['years']} years of experience. {e(c['headline'])}." if c["years"] > 1 else f"{e(c['headline'])}.")
    if c["layout"] == "sidebar":
        body = (f"<aside><h1>{e(c['name'])}</h1><div>{e(c['headline'])}</div><h2>Contact</h2><div>{e(c['city'])}, "
                f"{e(c['country'])}<br>{e(c['email'])}<br>{phone(c, i)}</div><h2>Skills</h2>{tags}<h2>Education</h2>"
                f"<div>{e(c['edu'])}</div></aside><main><h2>Profile</h2><p>{profile}</p><h2>Experience</h2>{jobs_html(c)}</main>")
    elif c["layout"] == "modern":
        body = (f"<header><h1>{e(c['name'])}</h1><div class='sub'>{e(c['headline'])} · {contact}</div></header>"
                f"<section><h2>About</h2><p>{profile}</p><h2>Skills</h2>{tags}<h2>Experience</h2>{jobs_html(c)}"
                f"<h2>Education</h2><p>{e(c['edu'])}</p></section>")
    else:
        skills = ", ".join(e(s) for s in c["skills"])
        body = (f"<h1>{e(c['name'])}</h1><div class='sub'>{contact}</div><h2>Profile</h2><p>{profile}</p>"
                f"<h2>Experience</h2>{jobs_html(c)}<h2>Skills</h2><p>{skills}</p><h2>Education</h2><p>{e(c['edu'])}</p>"
                f"<h2>Languages</h2><p>English{', Dutch' if c['country'] == 'Netherlands' else ''}</p>")
    return f"<!doctype html><html><head><meta charset='utf-8'><style>@page{{size:A4;margin:0}}{CSS[c['layout']]}</style></head><body>{body}</body></html>"


def file_name(c):
    first, last = c["name"].split(" ", 1)
    styles = [f"CV {c['name']}.pdf", f"{last.replace(' ', '_')}_{first}_CV.pdf", f"{first} {last} - Resume.pdf",
              f"cv-{first.lower()}-{last.lower().replace(' ', '-')}.pdf"]
    return styles[sum(map(ord, c["email"])) % 4].replace("'", "")


seed = {"projects": PROJECTS, "candidates": []}
for i, c in enumerate(C):
    name = file_name(c)
    src = os.path.join(TMP, f"{i:02d}.html")
    open(src, "w").write(cv_html(c, i))
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--user-data-dir={TMP}/.chrome",
                    f"--print-to-pdf={os.path.join(OUT, name)}", "file://" + src],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    seed["candidates"].append({"name": c["name"], "email": c["email"], "phone": phone(c, i), "city": c["city"],
                               "country": c["country"], "note": c["note"], "file": name, "aim": c["aim"]})
    print("cv", name)
json.dump(seed, open(os.path.join(ROOT, "seed.json"), "w"), indent=2, ensure_ascii=False)

# The live demo's sample candidates, served with the app (public/demo-cvs).
DEMO = os.path.join(os.path.dirname(ROOT), "public", "demo-cvs")
os.makedirs(DEMO, exist_ok=True)
samples = []
for i, c in enumerate(SAMPLES):
    name = c["name"].lower().replace(" ", "-") + "-cv.pdf"
    src = os.path.join(TMP, f"s{i:02d}.html")
    open(src, "w").write(cv_html(c, 40 + i))
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--user-data-dir={TMP}/.chrome",
                    f"--print-to-pdf={os.path.join(DEMO, name)}", "file://" + src],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    samples.append({"name": c["name"], "email": c["email"], "city": c["city"], "country": c["country"],
                    "headline": c["headline"], "file": name})
    print("sample", name)
json.dump(samples, open(os.path.join(DEMO, "samples.json"), "w"), indent=2, ensure_ascii=False)
print("seed.json:", len(seed["candidates"]), "candidates,", len(PROJECTS), "projects")
