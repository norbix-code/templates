"""The made-up demo data: four upcoming projects and 30 candidates.

Nobody here is a real person. Companies, schools and clients are invented;
emails use example.com / example.net / example.org; phone numbers are in the
ranges set aside for fiction (UK 07700 900xxx, US 555-01xx, NL 06 1234 56xx is
not used: the Dutch ones are +31 20 555 0xxx).

The `aim` of a candidate says what the CV was written to show (strong /
possible / weak for a project). It is only for checking the demo; the
workflow never sees it.
"""

# start dates are YYYY-MM-DD; reset.mjs turns them into unix seconds
PROJECTS = [
    {
        "key": "bank",
        "name": "Mobile banking onboarding",
        "client": "Rijnland Bank (made up)",
        "summary": "A new onboarding flow in the bank's mobile app: identity check, account opening and the first card in "
                   "under ten minutes. Native modules for the ID scan, an accessible design (WCAG 2.2 AA) and the bank's "
                   "open banking APIs.",
        "skills": ["React Native", "TypeScript", "iOS", "Android", "Accessibility (WCAG)", "REST APIs"],
        "start": "2027-01-11", "weeks": 16, "people": 3, "lead": "joost", "stage": "signed",
    },
    {
        "key": "rota",
        "name": "Hospital rota planner",
        "client": "Westbrook Health Group (made up)",
        "summary": "A web app that plans the shifts of 1,200 nurses across three hospitals, with the rules of the labour "
                   "agreement, swaps between colleagues and a manager's approval. Runs on Azure.",
        "skills": ["C#", ".NET", "Azure", "SQL Server", "Blazor", "Scheduling algorithms"],
        "start": "2027-02-01", "weeks": 24, "people": 4, "lead": "priya", "stage": "upcoming",
    },
    {
        "key": "freight",
        "name": "Freight data platform",
        "client": "Harbourline Logistics (made up)",
        "summary": "Collect the tracking events of 4,000 containers a day into one data platform, with clean tables for "
                   "the planners and the customer portal. Streaming in, batch out.",
        "skills": ["Python", "Apache Kafka", "AWS", "dbt", "Terraform", "SQL"],
        "start": "2027-03-01", "weeks": 20, "people": 2, "lead": "michael", "stage": "upcoming",
    },
    {
        "key": "shop",
        "name": "Loyalty web shop",
        "client": "Morrow & Daughters (made up)",
        "summary": "A new web shop for a family-run outdoor clothing chain, with a points-based loyalty programme, "
                   "online payments and a fast mobile checkout.",
        "skills": ["Next.js", "TypeScript", "Node.js", "Stripe", "Tailwind CSS", "Figma"],
        "start": "2027-01-25", "weeks": 12, "people": 2, "lead": "joost", "stage": "upcoming",
    },
]

# (name, city, country, email domain, years, headline, skills, jobs, education, aim, layout, note)
# jobs: (title, company, from, to, [bullets])
C = []


def cand(name, city, country, dom, years, headline, skills, jobs, edu, aim, layout, note=""):
    C.append(dict(name=name, city=city, country=country, email=name.lower().replace(" ", ".").replace("'", "")
                  .replace("é", "e").replace("ö", "o").replace("ü", "u") + "@" + dom,
                  years=years, headline=headline, skills=skills, jobs=jobs, edu=edu, aim=aim, layout=layout, note=note))


# ── Mobile banking onboarding ────────────────────────────────────────────
cand("Sanne de Graaf", "Utrecht", "Netherlands", "example.com", 8, "Senior mobile developer (React Native)",
     ["React Native", "TypeScript", "iOS (Swift)", "Android (Kotlin)", "WCAG 2.2", "Jest", "Detox", "GraphQL"],
     [("Senior mobile developer", "Kanaal Digital", "2021", "now",
       ["Lead developer of a React Native app for a Dutch insurer, 1.4 million users",
        "Built native modules for passport NFC scanning on iOS and Android",
        "Made the app pass a WCAG 2.2 AA audit; screen reader and dynamic type support"]),
      ("Mobile developer", "Tulip Payments", "2018", "2021",
       ["Payment screens and card management in React Native", "Worked with the bank's PSD2 open banking APIs"])],
     "BSc Computer Science, Hogeschool Utrecht (made up)", "bank:strong", "classic",
     "I saw you build for banks. I have done the ID-scan part twice.")
cand("Liam O'Connor", "Manchester", "United Kingdom", "example.net", 6, "Mobile engineer, fintech",
     ["React Native", "TypeScript", "Swift", "Kotlin", "Accessibility", "REST APIs", "Firebase"],
     [("Mobile engineer", "Northgate Money", "2022", "now",
       ["Rebuilt the account opening journey of a UK challenger bank in React Native",
        "Integrated an identity-verification SDK and open banking account linking",
        "Ran accessibility tests with VoiceOver and TalkBack every sprint"]),
      ("iOS developer", "Brightside Apps", "2019", "2022", ["Native iOS apps for retail clients in Swift"])],
     "BSc Software Engineering, University of Leeds (made up programme)", "bank:strong", "sidebar")
cand("Emily Carter", "Austin", "United States", "example.org", 10, "Lead mobile developer",
     ["React Native", "TypeScript", "Objective-C", "Swift", "Android", "WCAG", "CI/CD", "App Store releases"],
     [("Lead mobile developer", "Lonestar Credit Union (made up)", "2020", "now",
       ["Leads four developers on the member app (React Native)", "Owns accessibility: VPAT and WCAG AA reports",
        "Secure storage, biometrics and device binding"]),
      ("Mobile developer", "Pixel Ranch", "2016", "2020", ["Hybrid and native apps for 20+ clients"])],
     "BS Computer Science, Texas State (made up programme)", "bank:strong", "modern",
     "Happy to work remotely from Austin with European hours in the morning.")
cand("Daan Mulder", "Rotterdam", "Netherlands", "example.com", 4, "Front-end developer moving to mobile",
     ["React", "TypeScript", "React Native (side projects)", "CSS", "Storybook"],
     [("Front-end developer", "Havenweb", "2021", "now",
       ["React web apps for a port authority", "Started a React Native companion app (internal pilot)"])],
     "MSc Information Science, made-up university", "bank:possible", "plain")
cand("Aisha Rahman", "Birmingham", "United Kingdom", "example.net", 5, "Android developer",
     ["Kotlin", "Jetpack Compose", "Android", "Accessibility", "REST APIs", "Java"],
     [("Android developer", "Midland Mutual (made up)", "2020", "now",
       ["Native Android banking app, 300k users", "TalkBack and large-font support across all screens"])],
     "BSc Computer Science, made-up university", "bank:possible", "classic")

# ── Hospital rota planner ─────────────────────────────────────────────────
cand("Thomas Wright", "Leeds", "United Kingdom", "example.com", 12, "Senior .NET developer, health care",
     ["C#", ".NET 8", "Azure", "SQL Server", "Blazor", "Entity Framework", "Optimisation (OR-Tools)"],
     [("Senior developer", "CarePlan Systems (made up)", "2017", "now",
       ["Built the shift planner used by 14 care homes: rules engine for rest hours and skills",
        "Moved the product from on-premise to Azure App Service and Azure SQL",
        "Blazor front end for managers and a mobile view for staff"]),
      ("Developer", "Yorkshire Data Works", "2012", "2017", ["ASP.NET MVC line-of-business apps"])],
     "BSc Mathematics, made-up university", "rota:strong", "sidebar",
     "Rostering is my favourite problem. I'd love to talk.")
cand("Femke Jansen", "Eindhoven", "Netherlands", "example.org", 7, "Full-stack .NET developer",
     ["C#", ".NET", "Blazor", "Azure Functions", "SQL Server", "Azure DevOps"],
     [("Full-stack developer", "Kempen Software", "2019", "now",
       ["Planning tool for a regional hospital's operating rooms", "Blazor Server, Azure SQL, Azure AD sign-in"]),
      ("Developer", "Brainport Apps", "2017", "2019", ["Internal tools in C# and WPF"])],
     "HBO-ICT, made-up hogeschool", "rota:strong", "modern")
cand("Marcus Bell", "Chicago", "United States", "example.net", 9, "Software engineer, scheduling",
     ["C#", ".NET", "Azure", "SQL Server", "Constraint solving", "React"],
     [("Software engineer", "ShiftWise (made up)", "2018", "now",
       ["Scheduling engine for 300 clinics, constraint programming in C#", "Azure Service Bus, SQL Server tuning"])],
     "BS Computer Engineering, made-up university", "rota:strong", "classic")
cand("Olivia Hughes", "Bristol", "United Kingdom", "example.com", 3, "Junior .NET developer",
     ["C#", ".NET", "SQL", "Azure (AZ-900)", "Git"],
     [("Junior developer", "Avon Digital", "2023", "now", ["Bug fixes and small features in an ASP.NET Core API"])],
     "BSc Computing, made-up university", "rota:possible", "plain")
cand("Ruben Smit", "Groningen", "Netherlands", "example.com", 6, "Java developer with scheduling experience",
     ["Java", "Spring Boot", "OptaPlanner", "PostgreSQL", "Kubernetes"],
     [("Developer", "Noorderzon IT", "2019", "now",
       ["Vehicle routing and staff planning with OptaPlanner", "Spring Boot services on Kubernetes"])],
     "MSc Computing Science, made-up university", "rota:possible", "sidebar")

# ── Freight data platform ────────────────────────────────────────────────
cand("Jasper van Dijk", "Rotterdam", "Netherlands", "example.org", 9, "Data engineer, logistics",
     ["Python", "Apache Kafka", "AWS (MSK, S3, Glue)", "dbt", "Terraform", "SQL", "Airflow"],
     [("Lead data engineer", "Maasvlakte Data (made up)", "2020", "now",
       ["Streams 2 million container events a day from Kafka into S3 and Redshift",
        "dbt models for planners; data tests and documentation", "All infrastructure in Terraform"]),
      ("Data engineer", "Portline", "2016", "2020", ["Python ETL jobs and Airflow DAGs"])],
     "MSc Data Science, made-up university", "freight:strong", "modern",
     "I live 10 minutes from the port and know the container data well.")
cand("Grace Thompson", "Seattle", "United States", "example.com", 7, "Senior data engineer",
     ["Python", "Kafka", "AWS", "dbt", "Snowflake", "Terraform", "Spark"],
     [("Senior data engineer", "Cascade Freight (made up)", "2021", "now",
       ["Real-time shipment tracking pipeline on Kafka and AWS Lambda", "dbt project with 300 models, CI checks"]),
      ("Data engineer", "Rainier Retail", "2018", "2021", ["Spark jobs on EMR, Terraform modules"])],
     "BS Statistics, made-up university", "freight:strong", "classic")
cand("Harry Patel", "London", "United Kingdom", "example.net", 6, "Data platform engineer",
     ["Python", "Apache Kafka", "AWS", "Terraform", "SQL", "dbt", "Docker"],
     [("Data platform engineer", "Thamesway Shipping (made up)", "2021", "now",
       ["Kafka Connect and Flink jobs for vessel positions", "Self-service dbt for analysts"])],
     "BEng Computer Systems, made-up university", "freight:strong", "sidebar")
cand("Noor Hendriks", "Amsterdam", "Netherlands", "example.com", 3, "BI developer",
     ["SQL", "Power BI", "Python (pandas)", "Azure Data Factory"],
     [("BI developer", "Amstel Analytics", "2022", "now", ["Dashboards and SQL models for a wholesaler"])],
     "BSc Business Analytics, made-up university", "freight:possible", "plain")
cand("Ethan Brooks", "Denver", "United States", "example.org", 5, "Back-end developer (Python)",
     ["Python", "Django", "PostgreSQL", "AWS", "Celery", "Redis"],
     [("Back-end developer", "Front Range Labs", "2020", "now", ["APIs and background jobs for a parcel startup"])],
     "BS Computer Science, made-up university", "freight:possible", "classic")

# ── Loyalty web shop ──────────────────────────────────────────────────────
cand("Lotte Kuipers", "Haarlem", "Netherlands", "example.net", 7, "Full-stack web developer (Next.js)",
     ["Next.js", "TypeScript", "Node.js", "Stripe", "Tailwind CSS", "Figma", "Vercel"],
     [("Full-stack developer", "Spaarne Studio", "2020", "now",
       ["Built six web shops in Next.js with Stripe payments", "Loyalty points and gift cards for a fashion chain",
        "Works from Figma designs; ships Lighthouse scores above 95"]),
      ("Front-end developer", "Webwinkel Werk", "2017", "2020", ["Shopify themes and custom apps"])],
     "HBO Communication & Multimedia Design, made-up hogeschool", "shop:strong", "modern")
cand("Jack Robinson", "Brighton", "United Kingdom", "example.com", 5, "Web developer, e-commerce",
     ["Next.js", "React", "TypeScript", "Stripe", "Tailwind CSS", "PostgreSQL"],
     [("Web developer", "Seaside Commerce", "2021", "now",
       ["Headless commerce sites in Next.js; Stripe Checkout and subscriptions", "Rewards programme for a coffee chain"])],
     "BSc Web Development, made-up university", "shop:strong", "classic")
cand("Sophia Martinez", "San Diego", "United States", "example.net", 8, "Senior front-end engineer",
     ["Next.js", "TypeScript", "Node.js", "Stripe", "Figma", "Accessibility", "GraphQL"],
     [("Senior front-end engineer", "Coastline Outfitters (made up)", "2019", "now",
       ["Rebuilt the outdoor-gear web shop in Next.js: conversion up 18%", "Stripe and Apple Pay checkout, loyalty tiers"])],
     "BA Interaction Design, made-up university", "shop:strong", "sidebar",
     "Outdoor clothing is close to my heart!")
cand("Bram Visser", "Leiden", "Netherlands", "example.org", 2, "Junior front-end developer",
     ["React", "JavaScript", "CSS", "Figma"],
     [("Junior developer", "Sleutelstad Web", "2024", "now", ["Landing pages and small React components"])],
     "Associate degree Software Development, made-up school", "shop:possible", "plain")
cand("Chloe Evans", "Cardiff", "United Kingdom", "example.net", 6, "PHP developer, web shops",
     ["PHP", "Laravel", "WooCommerce", "Stripe", "Vue.js", "MySQL"],
     [("Developer", "Taff Digital", "2019", "now", ["WooCommerce shops and Laravel back offices"])],
     "BSc Computer Science, made-up university", "shop:possible", "classic")

# ── Not a fit for these projects (yet) ─────────────────────────────────────
cand("Isabel Kok", "Delft", "Netherlands", "example.com", 4, "UX designer",
     ["Figma", "User research", "Prototyping", "Design systems"],
     [("UX designer", "Delfts Blauw Design (made up)", "2021", "now", ["Research and prototypes for public-sector apps"])],
     "MSc Design for Interaction, made-up university", "none", "modern")
cand("George Clarke", "Edinburgh", "United Kingdom", "example.org", 11, "Project manager, IT",
     ["PRINCE2", "Scrum", "Stakeholder management", "Budgeting"],
     [("Project manager", "Forth Systems", "2015", "now", ["Delivered ERP roll-outs for three councils"])],
     "MA History, made-up university", "none", "classic")
cand("Megan Foster", "Portland", "United States", "example.com", 3, "QA tester (manual)",
     ["Manual testing", "Test plans", "Jira", "Exploratory testing"],
     [("QA tester", "Willamette Games", "2022", "now", ["Manual test passes for mobile games"])],
     "BA English, made-up university", "weak", "plain")
cand("Pieter de Boer", "Zwolle", "Netherlands", "example.net", 9, "Accountant moving into IT",
     ["Excel", "SQL (course)", "Financial reporting"],
     [("Accountant", "IJssel Accountants", "2016", "now", ["Year-end reports for SMEs"])],
     "Bachelor Accountancy, made-up hogeschool", "none", "sidebar",
     "I just finished an SQL course and would like a junior data role.")
cand("Holly Lewis", "Cambridge", "United Kingdom", "example.com", 1, "Bootcamp graduate, web",
     ["JavaScript", "React", "HTML", "CSS", "Node.js (basics)"],
     [("Bootcamp project", "Code Camp (made up)", "2026", "2026", ["Built a recipe app in React and Express"])],
     "BA Music, made-up university", "weak", "plain")
cand("Kevin Nguyen", "Houston", "United States", "example.org", 12, "Embedded C++ engineer",
     ["C++", "Embedded Linux", "RTOS", "CAN bus"],
     [("Embedded engineer", "Gulf Controls", "2014", "now", ["Firmware for industrial pumps"])],
     "MS Electrical Engineering, made-up university", "weak", "classic")

# ── A few more, so the lists look like a real year ─────────────────────────
cand("Mila Vos", "Nijmegen", "Netherlands", "example.com", 6, "iOS developer",
     ["Swift", "SwiftUI", "iOS", "Accessibility", "Combine"],
     [("iOS developer", "Waal Apps", "2020", "now", ["SwiftUI apps for a health insurer; VoiceOver first"])],
     "HBO-ICT, made-up hogeschool", "bank:possible", "modern")
cand("Oliver Grant", "Glasgow", "United Kingdom", "example.net", 8, "Cloud engineer (AWS)",
     ["AWS", "Terraform", "Python", "Kubernetes", "CI/CD"],
     [("Cloud engineer", "Clyde Cloud", "2018", "now", ["AWS landing zones and data lakes in Terraform"])],
     "BSc Computing, made-up university", "freight:possible", "sidebar")
cand("Ava Mitchell", "Boston", "United States", "example.com", 7, "Full-stack engineer (.NET and React)",
     ["C#", ".NET", "React", "Azure", "SQL Server"],
     [("Full-stack engineer", "Beacon Health IT (made up)", "2019", "now", ["Patient portal on Azure; .NET APIs, React front end"])],
     "BS Computer Science, made-up university", "rota:possible", "classic")
cand("Sem Peters", "Arnhem", "Netherlands", "example.org", 5, "Node.js developer",
     ["Node.js", "TypeScript", "Express", "MongoDB", "Stripe"],
     [("Back-end developer", "Gelre Commerce", "2021", "now", ["Order and payment services for web shops"])],
     "HBO-ICT, made-up hogeschool", "shop:possible", "plain")

assert len(C) == 30, len(C)

# ── Sample candidates for the live demo's careers page ───────────────────
# Not part of the 30: a visitor of the hosted demo sends one of these instead
# of a file of their own (no real person's CV can reach the shared demo).
SAMPLES = []
_before = len(C)
cand("Yuki Tanaka", "Amsterdam", "Netherlands", "example.org", 7, "Mobile developer, payments",
     ["React Native", "TypeScript", "iOS", "Android", "Accessibility (WCAG)", "REST APIs"],
     [("Mobile developer", "Grachten Pay (made up)", "2020", "now",
       ["Card onboarding flow in React Native with document scanning", "Accessibility audits with VoiceOver and TalkBack"])],
     "BSc Informatics, made-up university", "bank:strong", "modern", "Sample candidate for the live demo.")
cand("Mateo Garcia", "Utrecht", "Netherlands", "example.net", 5, "Data engineer",
     ["Python", "Apache Kafka", "AWS", "dbt", "SQL"],
     [("Data engineer", "Vecht Logistics (made up)", "2021", "now",
       ["Kafka streams for parcel scans", "dbt models for the planning team"])],
     "MSc Data Science, made-up university", "freight:strong", "classic", "Sample candidate for the live demo.")
cand("Amara Okafor", "London", "United Kingdom", "example.com", 4, "Full-stack .NET developer",
     ["C#", ".NET", "Azure", "SQL Server", "React"],
     [("Developer", "Greenwich Care Tech (made up)", "2022", "now", ["Booking system for community nurses on Azure"])],
     "BSc Software Engineering, made-up university", "rota:possible", "sidebar", "Sample candidate for the live demo.")
cand("Lars Eriksen", "Rotterdam", "Netherlands", "example.org", 6, "Graphic designer",
     ["Illustrator", "Photoshop", "Brand identity", "Print"],
     [("Graphic designer", "Maas Studio (made up)", "2019", "now", ["Packaging and brand identities for local food makers"])],
     "BA Graphic Design, made-up academy", "none", "plain", "Sample candidate for the live demo.")
SAMPLES = C[_before:]
del C[_before:]
