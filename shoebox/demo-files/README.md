# Demo files

Every file here is made up and generated: no photo, scan or invoice comes from
the web or from a real company. Companies, people, addresses and numbers are
invented (`.example` domains, 555 phone numbers).

| Folder | What | Made by |
|---|---|---|
| `sarah/` | invoices in German, Dutch (credit note), French, English (UK, US two pages) and a Swedish receipt; two of them as "phone photos" | `_source/make_test_invoices.py` (HTML → PDF / PNG with headless Chrome, then `sips`) |
| `marcus/`, `tom/` | US invoices as clients send them: PDFs, scans and "phone photos" | `_source/kit/make_invoices.py` (HTML → PDF / PNG with headless Chrome, "photo" look with Pillow). `tom/IMG_4830.jpg` is a cropped copy, so the total cannot be read |
| `marcus-bank/`, `sarah-bank/` | a bank statement PDF and an online bank's CSV export | `_source/make_test_statements.py` |
| `edge/` | a `.txt` the app refuses; `big scan.pdf` (11 MB, git-ignored) for the size check: `mkfile -n 11m "demo-files/edge/big scan.pdf"` | by hand |

`_source/expected-totals.json` holds what a correct reading gives.
