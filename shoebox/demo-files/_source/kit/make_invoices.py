"""Makes the sample invoices of the kit: HTML -> PDF and PNG (headless Chrome), then 'phone photo' versions (Pillow).
All companies, people, addresses and numbers are made up (example domains, 555 phone numbers).
Every line is set by hand: quantity x unit price = amount, lines add up to the subtotal, tax is 8% of the subtotal,
and the total equals the record in the example project (collection office_invoices). Run: python3 make_invoices.py"""
import os, subprocess, random, json, math
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.dirname(HERE)
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
random.seed(26)
SUP={ # supplier: (legal name, address, phone, email, look)
 "Northside Tyres":("Northside Tyres LLC","14 Mill Lane, Unit 3, Springfield","(217) 555-0190","accounts@northsidetyres.example","a"),
 "Harbor Fuel Co.":("Harbor Fuel Co.","2 Dock Road, Springfield","(217) 555-0111","billing@harborfuel.example","c"),
 "Oakfield Timber":("Oakfield Timber Inc.","Oakfield Yard, Route 9, Springfield","(217) 555-0156","sales@oakfieldtimber.example","b"),
 "Greenleaf Wholesale":("Greenleaf Wholesale Foods","88 Market Street, Springfield","(217) 555-0134","orders@greenleafwholesale.example","d"),
 "Brightline Energy":("Brightline Energy","PO Box 410, Springfield","(217) 555-0100","service@brightlineenergy.example","d"),
 "Westway Insurance":("Westway Insurance Agency","5 Westway Plaza, Springfield","(217) 555-0177","policies@westwayinsurance.example","b"),
 "Apex Tool Hire":("Apex Tool Hire","Trade Park 7, Springfield","(217) 555-0162","hire@apextoolhire.example","a"),
 "Salon Essentials":("Salon Essentials Supply","31 Kings Row, Springfield","(217) 555-0149","hello@salonessentials.example","d"),
 "Cable & Co. Wholesale":("Cable & Co. Wholesale","12 Industrial Way, Springfield","(217) 555-0183","trade@cableandco.example","c"),
 "Homeware Trade Center":("Homeware Trade Center","200 Commerce Drive, Springfield","(217) 555-0128","orders@homewaretrade.example","a"),
 "Andes Green Coffee":("Andes Green Coffee Importers","Pier 4, Warehouse B, Springfield","(217) 555-0105","trade@andesgreencoffee.example","b"),
 "Canal Print Shop":("Canal Print Shop","9 Canal Street, Springfield","(217) 555-0171","print@canalprint.example","d"),
}
R=None  # the last line takes what is left of the subtotal
# supplier, client person, client company, date or None, total (as in the project), invoice no, customer no, lines (description, qty, unit, unit price or R)
INV=[
("Northside Tyres","Marcus Reed","Reed Deliveries",None,318.00,"NT-20418","C-0612",[("Tyre 215/65 R16 C, all season",2,"ea",118.00),("Fitting and balancing",2,"ea",18.50),("Valve",2,"ea",3.50),("Tyre disposal fee",1,"",R)]),
("Harbor Fuel Co.","Marcus Reed","Reed Deliveries","2026-11-26",412.35,"HF-118204","40771",[("Diesel, truck 1, 11/24",62.418,"gal",3.689),("Diesel, truck 2, 11/25",36.105,"gal",3.689),("Diesel exhaust fluid 2.5 gal",1,"ea",R)]),
("Harbor Fuel Co.","Marcus Reed","Reed Deliveries","2026-11-09",461.58,"HF-117350","40771",[("Diesel, truck 1, 11/05",58.240,"gal",3.649),("Diesel, truck 2, 11/06",51.870,"gal",3.649),("Truck wash",1,"ea",R)]),
("Westway Insurance","Marcus Reed","Reed Deliveries","2026-11-13",340.06,"WW-5530912","POL-88204",[("Commercial vehicle cover, November 2026",2,"vehicle",149.00),("Policy administration fee",1,"",R)]),
("Oakfield Timber","Tom Walker","Walker Carpentry",None,1264.50,"1182","WALK01",[("Oak board 27 mm, planed",12,"ea",58.40),("Birch plywood 18 mm, 4x8 sheet",8,"ea",41.25),("Pine batten 45 x 45, 3 m",20,"ea",4.85),("Delivery",1,"",R)]),
("Apex Tool Hire","Tom Walker","Walker Carpentry","2026-11-21",183.06,"A-30077","2291",[("Floor sander, hire 11/19 to 11/20",2,"day",54.00),("Dust extractor, hire 11/19 to 11/20",2,"day",22.00),("Sanding sheets 80 grit",10,"ea",R)]),
("Greenleaf Wholesale","Sarah Collins","Bright Bakery","2026-11-27",864.21,"GW-88213","BRB-104",[("Butter, unsalted, 10 kg",6,"case",62.40),("Eggs, tray of 180",4,"tray",38.90),("Cream 36%, 5 L",5,"ea",21.75),("Sugar, fine, 25 kg",3,"bag",27.80),("Fresh yeast 1 kg",6,"ea",7.95),("Vanilla extract 1 L",1,"ea",R)]),
("Greenleaf Wholesale","Sarah Collins","Bright Bakery","2026-11-06",1265.89,"GW-87640","BRB-104",[("Butter, unsalted, 10 kg",10,"case",62.40),("Eggs, tray of 180",6,"tray",38.90),("Cream 36%, 5 L",6,"ea",21.75),("Sugar, fine, 25 kg",4,"bag",27.80),("Fresh yeast 1 kg",4,"ea",7.95),("Baking paper, box of 500",1,"box",R)]),
("Brightline Energy","Sarah Collins","Bright Bakery","2026-11-06",194.63,"BE-2611-0457","7730-2218",[("Electricity, Oct 4 to Nov 3, meter 58201",1142,"kWh",0.1432),("Standing charge, 31 days",1,"",R)]),
("Salon Essentials","Grace Mitchell","Mitchell Hair Studio","2026-11-24",342.80,"SE-7741","MHS",[("Colour developer 6%, 1 L",6,"ea",11.90),("Shampoo, salon size 5 L",3,"ea",38.50),("Foils, box of 500",4,"box",14.25),("Nitrile gloves M, box of 100",5,"box",8.90),("Towels, black, pack of 12",1,"pack",R)]),
("Cable & Co. Wholesale","Ryan Foster","Foster Electrical","2026-11-24",882.66,"CC-061288","FOS-0098",[("Cable 3 x 2.5 mm, 100 m drum",3,"drum",96.40),("Socket outlet, double, white",40,"ea",4.85),("Consumer unit, 10 way",2,"ea",118.00),("Conduit 20 mm, 3 m",30,"ea",2.95),("Cable clips, box of 100",1,"box",R)]),
("Homeware Trade Center","Sofia Ramos","Ramos Home Store","2026-11-27",1128.00,"HT-40219","RHS-311",[("Stoneware bowl, set of 6",12,"set",34.50),("Linen napkin, pack of 12",10,"pack",22.80),("Storage basket, medium",15,"ea",16.40),("Glass jar with lid, 1 L",36,"ea",3.65),("Freight",1,"",R)]),
("Andes Green Coffee","Noah Carter","Carter Coffee Roasters","2026-11-18",1251.14,"AGC-2217","CCR",[("Green coffee, Peru, washed, 60 kg bag",2,"bag",432.00),("Green coffee, Colombia, 30 kg bag",1,"bag",236.00),("Freight, pallet",1,"",R)]),
("Brightline Energy","Noah Carter","Carter Coffee Roasters","2026-11-28",287.45,"BE-2611-0932","7730-4096",[("Electricity, Oct 26 to Nov 25, meter 61077",1728,"kWh",0.1432),("Standing charge, 31 days",1,"",R)]),
("Canal Print Shop","Lotte Jansen","Jansen Bikes","2026-11-08",66.99,"CP-3309","",[("Flyers A5, 500, full colour",1,"job",38.00),("Shop window poster A1",1,"ea",R)]),
]
LOOK={ # plain looks, as small suppliers' invoices are: black and grey, one of them with a thin rule
"a":"body{font-family:Arial,Helvetica,sans-serif}h1{font-size:22px;margin:0}.lh{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:44px}.word{font-size:26px;letter-spacing:3px;color:#444}.t th{border-bottom:1.5px solid #111;border-top:1.5px solid #111}",
"b":"body{font-family:Georgia,'Times New Roman',serif}h1{font-size:25px;font-weight:normal;margin:0}.lh{border-bottom:1px solid #111;padding-bottom:16px;margin-bottom:38px;display:flex;justify-content:space-between;align-items:flex-end}.word{font-size:15px;letter-spacing:2px}.t th{border-bottom:1px solid #111}",
"c":"body{font-family:'Courier New',Courier,monospace;font-size:13px}h1{font-size:19px;margin:0;text-transform:uppercase}.lh{margin-bottom:34px;display:flex;justify-content:space-between}.word{font-size:19px;font-weight:bold}.t th{border-bottom:1px dashed #111;border-top:1px dashed #111}.t td{border-bottom:none}",
"d":"body{font-family:Helvetica,Arial,sans-serif}h1{font-size:20px;margin:0}.lh{margin-bottom:40px;display:flex;justify-content:space-between;flex-direction:row-reverse}.word{font-size:30px;font-weight:bold;color:#111}.t th{background:#eee}"}
BASE="@page{size:Letter;margin:0}*{box-sizing:border-box}html,body{width:816px;height:1056px}body{margin:0;padding:60px 62px;color:#111;font-size:13.5px;line-height:1.45;background:#fff;position:relative}.sub{color:#333;font-size:12px;margin-top:5px;line-height:1.5}.meta{display:flex;justify-content:space-between;margin-bottom:30px}.meta table{border-collapse:collapse}.meta td{padding:1px 0 1px 18px;font-size:13px}.meta td:first-child{padding-left:0;color:#444}.bt b{display:block;font-size:11px;text-transform:uppercase;color:#444;margin-bottom:3px;font-weight:normal;letter-spacing:.5px}.t{width:100%;border-collapse:collapse;margin-bottom:22px}.t th{text-align:left;padding:7px 8px;font-size:12px}.t td{padding:7px 8px;border-bottom:1px solid #ddd;vertical-align:top}.r{text-align:right!important;white-space:nowrap}.tot{margin-left:auto;width:290px}.tot div{display:flex;justify-content:space-between;padding:4px 8px}.tot .g{font-weight:bold;font-size:15.5px;border-top:1.5px solid #111;margin-top:5px;padding-top:8px}.pay{margin-top:34px;font-size:12px;color:#222;width:60%}.foot{position:absolute;left:62px;right:62px;bottom:46px;font-size:11px;color:#444;border-top:1px solid #bbb;padding-top:8px;display:flex;justify-content:space-between}"
MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
def money(x): return f"{x:,.2f}"
def us(d,plus=0):
    import datetime; t=datetime.date.fromisoformat(d)+datetime.timedelta(days=plus); return f"{MON[t.month-1]} {t.day}, {t.year}"
def sums(i):
    total=i[4]; net=round(total/1.08,2); tax=round(net*0.08,2); assert round(net+tax,2)==total,(i[5],net,tax,total)
    out=[]; left=net
    for desc,q,unit,p in i[7]:
        if p is R: amt=round(left,2); p=round(amt/q,2); assert round(p*q,2)==amt and amt>0,(i[5],desc,amt)
        else: amt=round(q*p,2)
        left=round(left-amt,2); out.append((desc,q,unit,p,amt))
    assert left==0,(i[5],left)
    return net,tax,total,out
def qfmt(q): return f"{q:,.3f}" if isinstance(q,float) else f"{q:,}"
def pfmt(p): return f"{p:.4f}" if p<1 else (f"{p:.3f}" if round(p,2)!=p else money(p))
def html(i):
    sup,person,comp,date,total,no,cust,_=i; legal,addr,ph,em,look=SUP[sup]; net,tax,total,ls=sums(i)
    rows="".join(f"<tr><td>{a}</td><td class=r>{qfmt(q)} {u}</td><td class=r>{pfmt(p)}</td><td class=r>{money(t)}</td></tr>" for a,q,u,p,t in ls)
    m=[("Invoice no.",no),("Invoice date",us(date) if date else ""),("Due date",us(date,14) if date else "14 days from invoice date")]
    if cust: m.append(("Customer no.",cust))
    meta="".join(f"<tr><td>{a}</td><td>{b}</td></tr>" for a,b in m)
    return f"""<!doctype html><meta charset=utf-8><title>Invoice {no} (sample for a demo, not a real company)</title><style>{BASE}{LOOK[look]}</style>
<div class=lh><div><h1>{legal}</h1><div class=sub>{addr}<br>{ph} · {em}</div></div><div class=word>INVOICE</div></div>
<div class=meta><div class=bt><b>Bill to</b>{comp}<br>Attn. {person}<br>Springfield</div><table>{meta}</table></div>
<table class=t><tr><th>Description</th><th class=r>Quantity</th><th class=r>Unit price</th><th class=r>Amount</th></tr>{rows}</table>
<div class=tot><div><span>Subtotal</span><span>{money(net)}</span></div><div><span>Sales tax 8%</span><span>{money(tax)}</span></div><div class=g><span>Total due, USD</span><span>{money(total)}</span></div></div>
<div class=pay>Payment within 14 days by bank transfer or check. Please quote invoice no. {no} with your payment.</div>
<div class=foot><span>{legal} · {addr}</span><span>Page 1 of 1</span></div>"""
def chrome(*a): subprocess.run([CHROME,"--headless=new","--disable-gpu","--hide-scrollbars",f"--user-data-dir={HERE}/.chrome",*a],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=True)
slugs=[]
for i in INV:
    slug=f"{i[0].lower().replace(' & ','-').replace('.','').replace(' ','-')}-{i[5]}"; slugs.append(slug)
    hp=f"{HERE}/{slug}.html"; open(hp,"w").write(html(i))
    chrome("--window-size=816,1056","--force-device-scale-factor=2",f"--screenshot={OUT}/clean/{slug}.png","file://"+hp)
    chrome("--no-pdf-header-footer",f"--print-to-pdf={OUT}/clean/{slug}.pdf","file://"+hp)
# ---- phone photos ----
def coeffs(dst,src):
    A=[]
    for (x,y),(u,v) in zip(dst,src): A+= [[x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]]
    n=8  # Gauss-Jordan, no numpy needed
    for c in range(n):
        p=max(range(c,n),key=lambda r:abs(A[r][c])); A[c],A[p]=A[p],A[c]
        d=A[c][c]; A[c]=[v/d for v in A[c]]
        for r in range(n):
            if r!=c and A[r][c]:
                f=A[r][c]; A[r]=[a-f*b for a,b in zip(A[r],A[c])]
    return [A[r][n] for r in range(n)]
def table(w,h,tone):
    base=Image.new("RGB",(w,h),tone); r=random.Random(tone[0]); d=ImageDraw.Draw(base)
    for _ in range(90):
        y=r.randint(0,h); c=tuple(max(0,min(255,t+r.randint(-7,7))) for t in tone); d.line([(0,y),(w,y+r.randint(-60,60))],fill=c,width=r.randint(8,40))
    return base.filter(ImageFilter.GaussianBlur(9))
def grain(im,amount=0.07):
    n=Image.effect_noise(im.size,38).convert("RGB"); return Image.blend(im,n,amount)
def photo(slug,name,angle=4,shift=(0,0),tone=(176,138,98),blur=1.1,crop_bottom=0,dark=1.0):
    W,H=1500,2000; doc=Image.open(f"{OUT}/clean/{slug}.png").convert("RGB"); dw,dh=doc.size
    bg=table(W,H,tone); r=random.Random(name)
    cx,cy=W/2+shift[0],H/2+shift[1]; sw,sh=W*0.80,W*0.80*dh/dw; a=math.radians(angle)
    def rot(x,y): return (cx+x*math.cos(a)-y*math.sin(a), cy+x*math.sin(a)+y*math.cos(a))
    k=0.045  # top edge a little narrower: the phone is held at an angle
    quad=[rot(-sw/2*(1-k),-sh/2),rot(sw/2*(1-k),-sh/2),rot(sw/2,sh/2),rot(-sw/2,sh/2)]
    co=coeffs(quad,[(0,0),(dw,0),(dw,dh),(0,dh)])
    warped=doc.transform((W,H),Image.PERSPECTIVE,co,Image.BICUBIC)
    mask=Image.new("L",(dw,dh),255).transform((W,H),Image.PERSPECTIVE,co,Image.BICUBIC)
    sh_=Image.new("L",(W,H),0); ImageDraw.Draw(sh_).polygon([(x+22,y+28) for x,y in quad],fill=150); sh_=sh_.filter(ImageFilter.GaussianBlur(26))
    bg=Image.composite(Image.new("RGB",(W,H),(40,28,18)),bg,sh_)
    bg.paste(warped,(0,0),mask)
    light=Image.new("L",(W,H),0); ld=ImageDraw.Draw(light)
    for y in range(H): ld.line([(0,y),(W,y)],fill=int(40*y/H))
    bg=Image.composite(Image.new("RGB",(W,H),(20,16,12)),bg,light)
    bg=ImageEnhance.Brightness(bg).enhance(dark).filter(ImageFilter.GaussianBlur(blur))
    if crop_bottom: bg=bg.crop((0,0,W,H-crop_bottom)).resize((W,H))
    bg=ImageEnhance.Contrast(grain(bg)).enhance(1.12)
    bg.save(f"{OUT}/as-clients-send-them/{name}",quality=82)
import shutil
S={i[5]:s for i,s in zip(INV,slugs)}
photo(S["NT-20418"],"IMG_4821.jpg",angle=5,tone=(184,146,104))                       # Northside Tyres, no date
photo(S["HF-118204"],"photo 2026-11-26.jpg",angle=-3,shift=(20,-10),tone=(120,112,104),blur=1.3)
photo(S["HF-117350"],"IMG_4795.jpg",angle=8,shift=(-30,40),tone=(120,112,104))
photo(S["1182"],"IMG_4830.jpg",angle=-6,shift=(0,900),tone=(150,120,90),blur=1.0)     # Oakfield Timber: the total is out of the picture
photo(S["GW-88213"],"IMG_2210.jpg",angle=2,tone=(210,205,196),dark=0.92)
photo(S["SE-7741"],"IMG_0117.jpg",angle=-9,shift=(40,0),tone=(70,64,60),blur=2.6,dark=0.8)   # dark and blurred: hard to read
photo(S["HT-40219"],"photo 2026-11-27.jpg",angle=3,tone=(196,170,132))
photo(S["A-30077"],"IMG_4831.jpg",angle=-2,shift=(-10,20),tone=(150,120,90))
for no,name in [("WW-5530912","scan0003.pdf"),("1182","Invoice 1182 (2).pdf"),("GW-87640","GW-87640.pdf"),("BE-2611-0457","scan0004.pdf"),("CC-061288","Invoice_061288_final.pdf"),("AGC-2217","andes nov.pdf"),("BE-2611-0932","Document.pdf"),("CP-3309","flyers invoice.pdf")]:
    shutil.copy(f"{OUT}/clean/{S[no]}.pdf",f"{OUT}/as-clients-send-them/{name}")
shutil.rmtree(f"{HERE}/.chrome",ignore_errors=True)
print(len(slugs),"invoices;",len(os.listdir(f"{OUT}/as-clients-send-them")),"files as clients send them")
