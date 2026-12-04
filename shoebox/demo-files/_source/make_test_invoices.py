"""Makes the round-2 test invoices for the invoice inbox: varied layouts, languages, currencies,
several tax rates, a credit note, a multi-page invoice, a phone-photo receipt.
All companies, people and numbers are made up (example domains, 555 phone numbers).
Every document's lines add up: net per rate, tax per rate, total. Run: python3 make_test_invoices.py
Writes ../sarah/*.pdf|jpg (Chrome headless + sips)."""
import os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(os.path.dirname(HERE), "sarah")
os.makedirs(OUT, exist_ok=True)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

def r2(x): return round(x + 1e-9, 2)
def sums(lines):
    """lines: (desc, qty, unit, price, rate%) -> per-rate net and tax, totals"""
    by = {}
    out = []
    for d, q, u, p, rate in lines:
        amt = r2(q * p); out.append((d, q, u, p, rate, amt))
        by.setdefault(rate, 0); by[rate] = r2(by[rate] + amt)
    taxes = {rate: r2(net * rate / 100) for rate, net in by.items()}
    net = r2(sum(by.values())); tax = r2(sum(taxes.values()))
    return out, by, taxes, net, tax, r2(net + tax)

def eu(x): return f"{x:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
def fr(x): return f"{x:,.2f}".replace(",", " ").replace(".", ",")
def us(x): return f"{x:,.2f}"
def se(x): return f"{x:,.2f}".replace(",", " ").replace(".", ",")

def pdf(name, html):
    p = os.path.join(HERE, name + ".html"); open(p, "w").write(html)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", f"--user-data-dir={HERE}/.chrome",
                    f"--print-to-pdf={OUT}/{name}.pdf", "file://" + p], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

def photo(name, html, w, h, out_name):
    p = os.path.join(HERE, name + ".html"); open(p, "w").write(html)
    png = os.path.join(HERE, name + ".png")
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={HERE}/.chrome",
                    f"--window-size={w},{h}", "--force-device-scale-factor=2", f"--screenshot={png}", "file://" + p],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
    subprocess.run(["sips", "-s", "format", "jpeg", "-s", "formatOptions", "78", png, "--out", os.path.join(OUT, out_name)],
                   stdout=subprocess.DEVNULL, check=True)

TOTALS = {}

# 1. German, 2 pages, MwSt 19% and 7%, dates DD.MM.YYYY, number format 1.234,56
L = [("Weizenmehl Type 550, 25 kg", 12, "Sack", 18.90, 7), ("Roggenmehl Type 1150, 25 kg", 6, "Sack", 21.40, 7),
     ("Butter, Süßrahm, 10 kg Block", 4, "Block", 68.50, 7), ("Trockenhefe, 500 g", 20, "Pck", 4.35, 7),
     ("Backpapier, 60 x 40 cm, 500 Bl.", 6, "Karton", 24.90, 19), ("Gärkörbe, rund, 1 kg", 12, "Stk", 9.80, 19),
     ("Teigschaber, Edelstahl", 10, "Stk", 6.45, 19), ("Bäckerkittel, weiß, Gr. M", 4, "Stk", 34.00, 19),
     ("Kühlschrankthermometer", 3, "Stk", 12.90, 19), ("Lieferung und Fracht", 1, "pauschal", 45.00, 19)]
rows, by, taxes, net, tax, total = sums(L)
TOTALS["mueller"] = (net, tax, total)
trs = "".join(f"<tr><td>{i+1}</td><td>{d}</td><td class=r>{q}</td><td>{u}</td><td class=r>{eu(p)}</td><td class=r>{rate} %</td><td class=r>{eu(a)}</td></tr>" for i, (d, q, u, p, rate, a) in enumerate(rows))
filler = "".join(f"<p class=agb>{i}. Die Ware bleibt bis zur vollständigen Bezahlung unser Eigentum. Beanstandungen sind innerhalb von 8 Tagen nach Erhalt der Ware schriftlich mitzuteilen. Es gelten unsere Allgemeinen Geschäftsbedingungen.</p>" for i in range(1, 7))
pdf("mueller-RE-2026-11184", f"""<!doctype html><meta charset=utf-8><title>Rechnung RE-2026-11184 (sample)</title>
<style>@page{{size:A4;margin:18mm}}body{{font-family:Helvetica,Arial,sans-serif;font-size:10.5pt;color:#222}}h1{{font-size:20pt;margin:0;color:#7a1f1f}}
.top{{display:flex;justify-content:space-between}}.small{{font-size:8.5pt;color:#555}}table{{width:100%;border-collapse:collapse;margin-top:14px}}
th{{text-align:left;border-bottom:2px solid #7a1f1f;padding:5px;font-size:9pt}}td{{padding:5px;border-bottom:1px solid #ddd}}.r{{text-align:right}}
.sum td{{border:none}}.agb{{font-size:8.5pt;color:#444}}.pb{{page-break-before:always}}</style>
<div class=top><div><h1>Bäckereibedarf Müller GmbH</h1><div class=small>Industriestraße 14 · 50735 Köln · Deutschland<br>USt-IdNr. DE 287 445 913 · Tel. +49 221 555 0147</div></div>
<div class=small style="text-align:right">Rechnung<br><b style="font-size:14pt;color:#222">RE-2026-11184</b></div></div>
<p style="margin-top:28px">Bright Bakery<br>Attn. Sarah Collins<br>412 Main Street<br>Springfield, IL 62701, USA</p>
<table style="width:auto"><tr><td>Rechnungsdatum:</td><td><b>03.11.2026</b></td></tr><tr><td>Lieferdatum:</td><td>30.10.2026</td></tr><tr><td>Kundennummer:</td><td>K-20418</td></tr><tr><td>Zahlbar bis:</td><td>17.11.2026</td></tr></table>
<p>Sehr geehrte Frau Collins, wir berechnen Ihnen folgende Lieferung:</p>
<table><tr><th>Pos.</th><th>Artikel</th><th class=r>Menge</th><th>Einheit</th><th class=r>Einzelpreis</th><th class=r>MwSt</th><th class=r>Betrag EUR</th></tr>{trs}</table>
<div class=pb></div><p class=small>Rechnung RE-2026-11184 · Seite 2 von 2</p>
<table class=sum style="width:55%;margin-left:auto">
<tr><td>Nettobetrag 7 %</td><td class=r>{eu(by[7])} EUR</td></tr><tr><td>MwSt 7 %</td><td class=r>{eu(taxes[7])} EUR</td></tr>
<tr><td>Nettobetrag 19 %</td><td class=r>{eu(by[19])} EUR</td></tr><tr><td>MwSt 19 %</td><td class=r>{eu(taxes[19])} EUR</td></tr>
<tr><td>Summe netto</td><td class=r>{eu(net)} EUR</td></tr><tr><td>Summe MwSt</td><td class=r>{eu(tax)} EUR</td></tr>
<tr><td style="border-top:2px solid #222"><b>Rechnungsbetrag</b></td><td class=r style="border-top:2px solid #222"><b>{eu(total)} EUR</b></td></tr></table>
<p>Bitte überweisen Sie den Betrag bis zum 17.11.2026 auf das unten genannte Konto. Bei Zahlung innerhalb von 7 Tagen gewähren wir 2 % Skonto.</p>
<p class=small>Bankverbindung: Beispielbank Köln · IBAN DE00 0000 0000 0000 0000 00 · BIC EXAMPLEXX</p>{filler}""")

# 2. Dutch credit note, BTW 21 %
L = [("Retour: taartdozen 30 x 30 cm, beschadigd", 200, "st", 0.85, 21), ("Retour: broodzakken kraft, 1 kg", 500, "st", 0.12, 21),
     ("Correctie transportkosten", 1, "", 18.50, 21)]
rows, by, taxes, net, tax, total = sums(L)
TOTALS["vandijk"] = (net, tax, total)
trs = "".join(f"<tr><td>{d}</td><td class=r>{q}</td><td class=r>€ {eu(p)}</td><td class=r>€ {eu(a)}</td></tr>" for d, q, u, p, rate, a in rows)
pdf("vandijk-CN-26-0412", f"""<!doctype html><meta charset=utf-8><title>Creditnota CN-26-0412 (sample)</title>
<style>@page{{size:A4;margin:20mm}}body{{font-family:Georgia,serif;font-size:11pt;color:#111}}.bar{{background:#0b5e55;color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center}}
.bar h1{{margin:0;font-size:18pt;font-weight:normal}}table{{width:100%;border-collapse:collapse;margin-top:18px}}th,td{{padding:6px;border-bottom:1px solid #ccc;text-align:left}}.r{{text-align:right}}.box{{border:1px solid #0b5e55;padding:10px;margin-top:18px}}</style>
<div class=bar><h1>Van Dijk Verpakkingen B.V.</h1><div style="font-size:20pt;letter-spacing:2px">CREDITNOTA</div></div>
<p style="font-size:9pt">Havenweg 22, 3011 AB Rotterdam, Nederland · BTW-nr. NL 8614.22.391.B01 · KvK 55519274</p>
<table style="width:auto;margin-top:6px"><tr><td>Creditnotanummer</td><td><b>CN-26-0412</b></td></tr><tr><td>Datum</td><td>12-11-2026</td></tr><tr><td>Betreft factuur</td><td>F-26-3307 van 21-10-2026</td></tr></table>
<p><b>Aan:</b> Bright Bakery, t.a.v. Sarah Collins, 412 Main Street, Springfield IL 62701, USA</p>
<table><tr><th>Omschrijving</th><th class=r>Aantal</th><th class=r>Prijs</th><th class=r>Bedrag</th></tr>{trs}</table>
<table style="width:45%;margin-left:auto"><tr><td>Subtotaal</td><td class=r>€ {eu(net)}</td></tr><tr><td>BTW 21%</td><td class=r>€ {eu(tax)}</td></tr><tr><td><b>Totaal te crediteren</b></td><td class=r><b>€ {eu(total)}</b></td></tr></table>
<div class=box>Het bedrag van € {eu(total)} wordt binnen 14 dagen teruggestort of verrekend met uw volgende factuur.</div>""")

# 3. UK VAT invoice, 20 % and 0 % (zero-rated food), phone photo
L = [("Catering cling film, 450 mm x 300 m", 6, "roll", 11.95, 20), ("Disposable piping bags, 100", 8, "box", 7.40, 20),
     ("Glacé cherries, 1 kg", 5, "tub", 6.20, 0), ("Ground almonds, 1 kg", 6, "bag", 9.85, 0), ("Delivery (London to Felixstowe)", 1, "", 24.00, 20)]
rows, by, taxes, net, tax, total = sums(L)
TOTALS["thames"] = (net, tax, total)
trs = "".join(f"<tr><td>{d}</td><td class=r>{q}</td><td class=r>{p:.2f}</td><td class=r>{rate}%</td><td class=r>{a:.2f}</td></tr>" for d, q, u, p, rate, a in rows)
photo("thames-TCS-55821", f"""<!doctype html><meta charset=utf-8><style>html,body{{margin:0;background:#8a7a68}}.paper{{background:#fbfaf6;margin:40px 34px;padding:30px 30px 40px;transform:rotate(-1.6deg);box-shadow:8px 12px 24px rgba(0,0,0,.35);font-family:Arial,sans-serif;font-size:13px;color:#1a1a1a}}
h1{{font-size:21px;margin:0}}table{{width:100%;border-collapse:collapse;margin-top:12px}}td,th{{padding:5px 3px;border-bottom:1px solid #ddd;text-align:left}}.r{{text-align:right}}.muted{{color:#555;font-size:11px}}</style>
<div class=paper><h1>Thames Catering Supplies Ltd</h1><div class=muted>Unit 9, Riverside Trading Estate, London SE16 4XY · VAT Reg. No. GB 284 7731 06</div>
<h2 style="font-size:16px;margin:18px 0 6px">TAX INVOICE</h2>
<table style="width:auto"><tr><td>Invoice no.</td><td><b>TCS-55821</b></td></tr><tr><td>Tax point / date</td><td>18 November 2026</td></tr><tr><td>Account</td><td>BRIGHT01</td></tr></table>
<p>Invoice to: <b>Bright Bakery</b>, Sarah Collins, 412 Main Street, Springfield IL, USA</p>
<table><tr><th>Item</th><th class=r>Qty</th><th class=r>Price £</th><th class=r>VAT</th><th class=r>Net £</th></tr>{trs}</table>
<table style="width:62%;margin-left:auto"><tr><td>Net at 20%</td><td class=r>£{by[20]:.2f}</td></tr><tr><td>Net at 0% (zero-rated)</td><td class=r>£{by[0]:.2f}</td></tr><tr><td>VAT at 20%</td><td class=r>£{taxes[20]:.2f}</td></tr><tr><td><b>Total due</b></td><td class=r><b>£{total:,.2f}</b></td></tr></table>
<p class=muted>Payment terms 30 days. Thank you for your custom.</p></div>""", 620, 900, "IMG_5102.jpg")

# 4. French invoice, TVA 5,5 % and 20 %
L = [("Farine de meule T80, sac 25 kg", 8, "sac", 26.40, 5.5), ("Sucre de canne roux, 10 kg", 3, "sac", 17.90, 5.5),
     ("Moules à cannelés cuivre, lot de 6", 2, "lot", 54.00, 20), ("Location chambre de pousse, novembre", 1, "mois", 120.00, 20)]
rows, by, taxes, net, tax, total = sums(L)
TOTALS["moulins"] = (net, tax, total)
trs = "".join(f"<tr><td>{d}</td><td class=r>{q}</td><td class=r>{fr(p)} €</td><td class=r>{str(rate).replace('.', ',')} %</td><td class=r>{fr(a)} €</td></tr>" for d, q, u, p, rate, a in rows)
pdf("moulins-FA2611-087", f"""<!doctype html><meta charset=utf-8><title>Facture FA2611-087 (sample)</title>
<style>@page{{size:A4;margin:16mm}}body{{font-family:'Trebuchet MS',sans-serif;font-size:10.5pt}}.head{{border-left:6px solid #c27c0e;padding-left:12px}}h1{{margin:0;font-size:19pt}}
table{{width:100%;border-collapse:collapse;margin-top:14px}}th{{background:#f3ead9;text-align:left;padding:6px}}td{{padding:6px;border-bottom:1px dotted #bbb}}.r{{text-align:right}}</style>
<div class=head><h1>Les Moulins de Provence SARL</h1><div style="font-size:9pt">Chemin des Meuniers, 13100 Aix-en-Provence, France · TVA intracom. FR 41 512 993 806 · SIRET 512 993 806 00027</div></div>
<div style="display:flex;justify-content:space-between;margin-top:24px"><div><b>FACTURE N° FA2611-087</b><br>Date : 24/11/2026<br>Échéance : 24/12/2026</div>
<div>Client : <b>Bright Bakery</b><br>Mme Sarah Collins<br>412 Main Street<br>Springfield, IL 62701 — États-Unis</div></div>
<table><tr><th>Désignation</th><th class=r>Qté</th><th class=r>P.U. HT</th><th class=r>TVA</th><th class=r>Montant HT</th></tr>{trs}</table>
<table style="width:50%;margin-left:auto"><tr><td>Total HT</td><td class=r>{fr(net)} €</td></tr><tr><td>TVA 5,5 %</td><td class=r>{fr(taxes[5.5])} €</td></tr><tr><td>TVA 20 %</td><td class=r>{fr(taxes[20])} €</td></tr><tr><td><b>Total TTC</b></td><td class=r><b>{fr(total)} €</b></td></tr></table>
<p style="font-size:9pt">Pénalités de retard : trois fois le taux d'intérêt légal. Indemnité forfaitaire pour frais de recouvrement : 40 €.</p>""")

# 5. Swedish receipt (kvitto), moms 25 % and 12 %, narrow phone photo
L = [("Espressobönor 1 kg", 2, "st", 289.00, 12), ("Havredryck barista 1 l", 12, "st", 29.90, 12), ("Mjölkkanna 600 ml", 1, "st", 349.00, 25)]
rows, by, taxes, net, tax, total = sums(L)
# receipts print gross prices; compute gross lines so they add up
TOTALS["kaffe"] = (net, tax, total)
lines_html = "".join(f"<div class=l><span>{d}<br><small>{q} x {se(r2(p*(1+rate/100)))}</small></span><span>{se(r2(a*(1+rate/100)))}</span></div>" for d, q, u, p, rate, a in rows)
photo("kaffe-kvitto-8841", f"""<!doctype html><meta charset=utf-8><style>html,body{{margin:0;background:#3c3631}}.r{{background:#fff;width:300px;margin:30px 40px;padding:22px 18px 30px;transform:rotate(2.2deg);font-family:'Courier New',monospace;font-size:12.5px;color:#222;box-shadow:6px 10px 20px rgba(0,0,0,.5)}}
.c{{text-align:center}}.l{{display:flex;justify-content:space-between;margin:6px 0}}hr{{border:none;border-top:1px dashed #555}}</style>
<div class=r><div class=c><b style="font-size:16px">KAFFEGROSSISTEN AB</b><br>Sveavägen 41, 113 59 Stockholm<br>Org.nr 556712-4410<br>Momsreg.nr SE556712441001</div><hr>
<div>KVITTO nr 8841<br>2026-11-21 14:32</div><hr>{lines_html}<hr>
<div class=l><b>TOTALT SEK</b><b>{se(total)}</b></div><div class=l><span>Varav moms 25%</span><span>{se(taxes[25])}</span></div><div class=l><span>Varav moms 12%</span><span>{se(taxes[12])}</span></div>
<div class=l><span>Netto</span><span>{se(net)}</span></div><hr><div>Kund: Bright Bakery<br>Betalt med kort ****4417</div><div class=c style="margin-top:10px">Tack för ditt köp!</div></div>""", 460, 760, "IMG_5117.jpg")

# 6. US, 3 pages, sales tax 8 %, many lines
items = [("Half sheet pan, aluminum", 24, 9.85), ("Full sheet pan rack, 20 tier", 2, 189.00), ("Bench scraper, stainless", 12, 4.95),
         ("Bread proofing basket, oval 10 in", 24, 11.40), ("Cooling rack, 16 x 25 in", 12, 13.75), ("Digital scale, 15 lb", 2, 64.50),
         ("Pastry brush, silicone", 18, 3.80), ("Cake ring, 8 in", 10, 7.25), ("Dough divider tub, 22 qt", 6, 21.90),
         ("Rolling pin, French tapered", 6, 14.60), ("Bakery boxes 10 x 10 x 5, 100 ct", 8, 38.00), ("Parchment sheets, 1000 ct", 4, 52.30),
         ("Oven mitts, 17 in, pair", 6, 16.95), ("Mixing bowl, 13 qt", 6, 18.40), ("Dough hook replacement", 1, 79.00),
         ("Decorating turntable", 2, 44.90), ("Measuring cups set", 4, 12.10), ("Thermometer, probe", 4, 17.80)]
L = [(d, q, "ea", p, 8) for d, q, p in items]
rows, by, taxes, net, tax, total = sums(L)
TOTALS["midwest"] = (net, tax, total)
trs = "".join(f"<tr style=\"height:44px\"><td>MRS-{1100+i}</td><td>{d}</td><td class=r>{q}</td><td class=r>${us(p)}</td><td class=r>${us(a)}</td></tr>" for i, (d, q, u, p, rate, a) in enumerate(rows))
pdf("midwest-MRS-77310", f"""<!doctype html><meta charset=utf-8><title>Invoice 77310 (sample)</title>
<style>@page{{size:Letter;margin:0.6in}}body{{font-family:Verdana,sans-serif;font-size:9.5pt}}h1{{font-size:16pt;margin:0;color:#1d3c6e}}table{{width:100%;border-collapse:collapse}}
th{{background:#1d3c6e;color:#fff;padding:6px;text-align:left}}td{{padding:6px;border-bottom:1px solid #e2e2e2}}.r{{text-align:right}}thead{{display:table-header-group}}</style>
<div style="display:flex;justify-content:space-between"><div><h1>MIDWEST RESTAURANT SUPPLY CO.</h1>1800 Industrial Pkwy, Peoria, IL 61604 · (309) 555-0186 · orders@midwestrestaurant.example</div>
<div style="text-align:right"><b style="font-size:14pt">INVOICE</b><br>No. 77310<br>Date: 11/26/2026<br>Terms: Net 30</div></div>
<p><b>Bill to:</b> Bright Bakery, Attn. Sarah Collins, 412 Main Street, Springfield, IL 62701<br><b>Ship to:</b> same</p>
<table><thead><tr><th>SKU</th><th>Description</th><th class=r>Qty</th><th class=r>Unit</th><th class=r>Ext.</th></tr></thead>{trs}</table>
<table style="width:40%;margin-left:auto;margin-top:12px"><tr><td>Subtotal</td><td class=r>${us(net)}</td></tr><tr><td>Sales tax 8% (Peoria County)</td><td class=r>${us(tax)}</td></tr><tr><td><b>Balance due</b></td><td class=r><b>${us(total)}</b></td></tr></table>
<p style="font-size:8.5pt">Remit to Midwest Restaurant Supply Co., PO Box 3301, Peoria IL 61601. Please reference invoice number on your check.</p>""")

import json, shutil
json.dump(TOTALS, open(os.path.join(HERE, "expected-totals.json"), "w"), indent=1)
shutil.rmtree(f"{HERE}/.chrome", ignore_errors=True)
for k, v in TOTALS.items(): print(k, v)
