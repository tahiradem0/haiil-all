import re, markdown

md_file = r"c:\Tahir\Haiil\haiil-business-plan\competitor-analysis\competitors.md"
out_file = r"c:\Tahir\Haiil\haiil-business-plan\competitor-analysis\competitors.html"

with open(md_file, "r", encoding="utf-8") as f:
    text = f.read()

# --- PARSE MARKDOWN INTO STRUCTURED DATA ---
sectors = []
sector_blocks = re.split(r'\n## ', '\n' + text)[1:]
for block in sector_blocks:
    if "Opportunity Map" in block: continue
    title = block.split('\n')[0].strip()
    comps = []
    for cb in re.split(r'\n#### ', block)[1:]:
        lines = cb.strip().split('\n')
        nm = re.search(r'\[(.*?)\]\((.*?)\)', lines[0])
        name = nm.group(1) if nm else lines[0].split(' ',1)[-1]
        url = nm.group(2) if nm else "#"
        c = {"name":name,"url":url,"stats":[],"marketing":"","good":"","bad":"","ui":"","products":[]}
        for line in lines[1:]:
            l = line.strip()
            if not l: continue
            if "Years on Market" in l:
                c["stats"] = [p.strip().replace("**","") for p in l.lstrip("- ").split("|")]
            elif "Marketing Strategy" in l: c["marketing"] = l.split(":**",1)[-1].strip()
            elif "Good Parts" in l: c["good"] = l.split(":**",1)[-1].strip()
            elif "Bad Parts" in l: c["bad"] = l.split(":**",1)[-1].strip()
            elif "UI/UX" in l and "Comprehensive" not in l: c["ui"] = l.lstrip("- ").replace("**","")
            elif l.startswith("- `") or ("`" in l and ":" in l):
                m = re.search(r'`(.*?)`\s*(.*)', l)
                if m: c["products"].append({"cat":m.group(1).rstrip(':'),"desc":m.group(2).lstrip(': ')})
        comps.append(c)
    sectors.append({"title":title,"comps":comps})

# --- BUILD PREMIUM HTML ---
cards_html = ""
for sec in sectors:
    cards_html += f'<section class="sector"><h2 class="sector-head"><span class="sector-line"></span>{sec["title"]}</h2><div class="grid">'
    for c in sec["comps"]:
        stats = "".join(f'<span class="chip">{s}</span>' for s in c["stats"] if s)
        if c["ui"]: stats += f'<span class="chip">{c["ui"]}</span>'
        prods = ""
        for p in c["products"]:
            prods += f'<div class="prod-row"><span class="prod-tag">{p["cat"]}</span><span class="prod-txt">{p["desc"]}</span></div>'
        cards_html += f'''
<article class="card">
  <div class="card-glow"></div>
  <div class="card-inner">
    <div class="card-top">
      <a href="{c["url"]}" target="_blank" class="card-name">{c["name"]}</a>
      <a href="{c["url"]}" target="_blank" class="visit-btn">Visit ↗</a>
    </div>
    <div class="chips">{stats}</div>
    {f'<div class="meta-block"><div class="meta-label">📣 Marketing Strategy</div><div class="meta-val">{c["marketing"]}</div></div>' if c["marketing"] else ""}
    <div class="verdict-grid">
      <div class="verdict good"><div class="verdict-head">✅ Strengths</div><p>{c["good"] or "—"}</p></div>
      <div class="verdict bad"><div class="verdict-head">⚠️ Weaknesses</div><p>{c["bad"] or "—"}</p></div>
    </div>
    {f'<div class="prods-section"><div class="meta-label">🧩 Products & Services</div>{prods}</div>' if prods else ""}
  </div>
</article>'''
    cards_html += '</div></section>'

html = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Haiil — Market Intelligence</title>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<style>
*{{margin:0;padding:0;box-sizing:border-box}}

/* === DEEP SPACE DARK THEME === */
body{{
  font-family:'Inter',sans-serif;
  background:#07070D;
  color:#E4E4ED;
  line-height:1.65;
  -webkit-font-smoothing:antialiased;
  overflow-x:hidden;
}}

/* Animated grain texture */
body::after{{
  content:'';position:fixed;top:0;left:0;width:100%;height:100%;
  background:url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.03'/%3E%3C/svg%3E");
  pointer-events:none;z-index:0;
}}

/* === NAV === */
nav{{
  position:fixed;top:0;width:100%;height:64px;z-index:999;
  display:flex;align-items:center;justify-content:space-between;padding:0 48px;
  background:rgba(7,7,13,0.6);backdrop-filter:blur(24px);
  border-bottom:1px solid rgba(255,255,255,0.04);
}}
.logo{{font-family:'Outfit';font-weight:900;font-size:22px;letter-spacing:3px;
  background:linear-gradient(135deg,#60A5FA,#A78BFA,#F472B6);
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;
}}
.nav-links{{display:flex;gap:32px}}
.nav-links a{{color:#71717A;font-size:14px;text-decoration:none;transition:color .2s}}
.nav-links a:hover{{color:#fff}}

/* === HERO === */
.hero{{
  position:relative;padding:200px 48px 120px;text-align:center;overflow:hidden;
}}
/* Animated gradient orb */
.hero-orb{{
  position:absolute;top:50%;left:50%;transform:translate(-50%,-60%);
  width:900px;height:900px;border-radius:50%;
  background:radial-gradient(circle,rgba(96,165,250,0.12) 0%,rgba(167,139,250,0.08) 30%,transparent 70%);
  filter:blur(60px);animation:pulse 8s ease-in-out infinite;pointer-events:none;
}}
@keyframes pulse{{0%,100%{{transform:translate(-50%,-60%) scale(1)}}50%{{transform:translate(-50%,-60%) scale(1.15)}}}}

.hero-pill{{
  display:inline-flex;align-items:center;gap:8px;
  padding:8px 20px;border-radius:100px;font-size:13px;font-weight:500;
  background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);
  color:#A1A1AA;margin-bottom:32px;
}}
.hero-pill .dot{{width:6px;height:6px;border-radius:50%;background:#22C55E;animation:blink 2s infinite}}
@keyframes blink{{0%,100%{{opacity:1}}50%{{opacity:0.3}}}}

.hero h1{{
  font-family:'Outfit';font-weight:900;font-size:clamp(48px,8vw,96px);
  letter-spacing:-3px;line-height:1;margin-bottom:28px;
  background:linear-gradient(180deg,#FFFFFF 0%,#71717A 100%);
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;
}}
.hero p{{font-size:20px;color:#71717A;max-width:640px;margin:0 auto 48px;line-height:1.7}}

/* Hero Stats */
.hero-stats{{
  display:flex;justify-content:center;gap:48px;flex-wrap:wrap;
}}
.hero-stat{{text-align:center}}
.hero-stat .num{{
  font-family:'Outfit';font-size:42px;font-weight:800;
  background:linear-gradient(135deg,#60A5FA,#A78BFA);
  -webkit-background-clip:text;-webkit-text-fill-color:transparent;
}}
.hero-stat .lbl{{font-size:13px;color:#52525B;text-transform:uppercase;letter-spacing:1.5px;margin-top:4px}}

/* === SECTORS === */
.sector{{max-width:1400px;margin:0 auto;padding:0 48px}}
.sector-head{{
  font-family:'Outfit';font-size:28px;font-weight:700;color:#FAFAFA;
  margin:100px 0 40px;display:flex;align-items:center;gap:20px;
}}
.sector-line{{flex:0 0 4px;height:28px;border-radius:2px;background:linear-gradient(180deg,#60A5FA,#A78BFA)}}

/* === CARD GRID === */
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(560px,1fr));gap:20px}}
@media(max-width:640px){{.grid{{grid-template-columns:1fr}}}}

/* === CARD === */
.card{{
  position:relative;border-radius:20px;overflow:hidden;
  background:rgba(255,255,255,0.02);
  border:1px solid rgba(255,255,255,0.05);
  transition:transform .35s cubic-bezier(.4,0,.2,1),border-color .35s,box-shadow .35s;
}}
.card:hover{{
  transform:translateY(-6px);
  border-color:rgba(96,165,250,0.25);
  box-shadow:0 30px 60px -15px rgba(0,0,0,.6),0 0 40px rgba(96,165,250,0.06);
}}

/* Card glow on hover */
.card-glow{{
  position:absolute;top:-50%;left:-50%;width:200%;height:200%;
  background:radial-gradient(circle at 50% 50%,rgba(96,165,250,0.06) 0%,transparent 50%);
  opacity:0;transition:opacity .5s;pointer-events:none;
}}
.card:hover .card-glow{{opacity:1}}

.card-inner{{position:relative;padding:32px;z-index:1}}

.card-top{{display:flex;justify-content:space-between;align-items:center;margin-bottom:20px}}

.card-name{{
  font-family:'Outfit';font-size:26px;font-weight:700;color:#FAFAFA;
  text-decoration:none;transition:color .2s;
}}
.card-name:hover{{color:#60A5FA}}

.visit-btn{{
  font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px;
  padding:8px 18px;border-radius:100px;text-decoration:none;
  background:linear-gradient(135deg,rgba(96,165,250,0.15),rgba(167,139,250,0.15));
  border:1px solid rgba(96,165,250,0.2);color:#60A5FA;
  transition:all .3s;
}}
.visit-btn:hover{{
  background:linear-gradient(135deg,#60A5FA,#A78BFA);color:#fff;
  box-shadow:0 0 20px rgba(96,165,250,0.3);
}}

/* Chips */
.chips{{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:24px;padding-bottom:24px;border-bottom:1px solid rgba(255,255,255,0.05)}}
.chip{{
  padding:5px 14px;border-radius:8px;font-size:12px;font-weight:500;
  background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);
  color:#A1A1AA;white-space:nowrap;
}}

/* Meta Blocks */
.meta-block{{margin-bottom:20px}}
.meta-label{{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1.5px;color:#52525B;margin-bottom:8px}}
.meta-val{{font-size:14px;color:#A1A1AA}}

/* Verdict (Good / Bad) */
.verdict-grid{{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:24px}}
@media(max-width:600px){{.verdict-grid{{grid-template-columns:1fr}}}}
.verdict{{padding:20px;border-radius:14px;font-size:13px;color:#D4D4D8;line-height:1.7}}
.verdict.good{{
  background:linear-gradient(135deg,rgba(34,197,94,0.06),rgba(34,197,94,0.02));
  border:1px solid rgba(34,197,94,0.12);
}}
.verdict.bad{{
  background:linear-gradient(135deg,rgba(239,68,68,0.06),rgba(239,68,68,0.02));
  border:1px solid rgba(239,68,68,0.12);
}}
.verdict-head{{font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:1px;margin-bottom:10px}}
.verdict.good .verdict-head{{color:#4ADE80}}
.verdict.bad .verdict-head{{color:#F87171}}

/* Products */
.prods-section{{padding-top:24px;border-top:1px solid rgba(255,255,255,0.05)}}
.prod-row{{display:flex;gap:16px;align-items:baseline;padding:10px 0;border-bottom:1px solid rgba(255,255,255,0.03)}}
.prod-row:last-child{{border-bottom:none}}
.prod-tag{{
  flex-shrink:0;
  padding:4px 12px;border-radius:6px;font-size:11px;font-weight:600;
  text-transform:uppercase;letter-spacing:.5px;white-space:nowrap;
  background:linear-gradient(135deg,rgba(96,165,250,0.1),rgba(167,139,250,0.1));
  border:1px solid rgba(96,165,250,0.15);
  color:#93C5FD;
}}
.prod-txt{{font-size:13px;color:#A1A1AA;line-height:1.6}}

/* === CHARTS === */
.charts-wrap{{max-width:1400px;margin:100px auto 0;padding:0 48px}}
.charts-title{{font-family:'Outfit';font-size:28px;font-weight:700;color:#FAFAFA;margin-bottom:40px;display:flex;align-items:center;gap:20px}}
.charts-grid{{display:grid;grid-template-columns:1fr 1fr;gap:20px}}
@media(max-width:800px){{.charts-grid{{grid-template-columns:1fr}}}}
.chart-box{{
  background:rgba(255,255,255,0.02);border:1px solid rgba(255,255,255,0.05);
  border-radius:20px;padding:32px;
}}
.chart-box .meta-label{{margin-bottom:20px}}

/* === FOOTER === */
footer{{
  max-width:1400px;margin:120px auto 0;padding:40px 48px;
  border-top:1px solid rgba(255,255,255,0.05);
  text-align:center;color:#3F3F46;font-size:13px;
}}

/* === SCROLLBAR === */
::-webkit-scrollbar{{width:6px;background:transparent}}
::-webkit-scrollbar-thumb{{background:rgba(255,255,255,0.08);border-radius:3px}}

/* === SELECTION === */
::selection{{background:rgba(96,165,250,0.3);color:#fff}}
</style>
</head>
<body>

<nav>
  <div class="logo">HAIIL</div>
  <div class="nav-links">
    <a href="#sectors">Analysis</a>
    <a href="#charts">Charts</a>
  </div>
</nav>

<div class="hero">
  <div class="hero-orb"></div>
  <div class="hero-pill"><span class="dot"></span> Live Market Intelligence</div>
  <h1>Competitor<br>Analysis</h1>
  <p>A comprehensive architectural teardown of the world's most dominant fitness platforms — hardware, software, clothing, and services.</p>
  <div class="hero-stats">
    <div class="hero-stat"><div class="num">40+</div><div class="lbl">Platforms</div></div>
    <div class="hero-stat"><div class="num">7</div><div class="lbl">Sectors</div></div>
    <div class="hero-stat"><div class="num">$5B+</div><div class="lbl">Revenue</div></div>
    <div class="hero-stat"><div class="num">500M+</div><div class="lbl">Users</div></div>
  </div>
</div>

<div id="sectors">
{cards_html}
</div>

<div class="charts-wrap" id="charts">
  <div class="charts-title"><span class="sector-line"></span>Data Visualizations</div>
  <div class="charts-grid">
    <div class="chart-box"><div class="meta-label">Revenue Comparison ($M)</div><canvas id="revChart"></canvas></div>
    <div class="chart-box"><div class="meta-label">UI/UX Quality Benchmark</div><canvas id="uxChart"></canvas></div>
  </div>
</div>

<footer>Haiil Fitness Ecosystem — Confidential Market Intelligence — April 2026</footer>

<script>
Chart.defaults.color='#52525B';
Chart.defaults.font.family='Inter';

new Chart(document.getElementById('revChart'),{{
  type:'bar',
  data:{{
    labels:['Technogym','Life Fitness','iFIT','Mindbody','MyFitnessPal','Tonal','Tempo'],
    datasets:[{{
      data:[1100,1000,1000,345,320,100,80],
      backgroundColor:['#3B82F6','#6366F1','#8B5CF6','#A855F7','#D946EF','#EC4899','#F43F5E'],
      borderRadius:6,borderSkipped:false
    }}]
  }},
  options:{{
    responsive:true,plugins:{{legend:{{display:false}}}},
    scales:{{
      x:{{grid:{{display:false}}}},
      y:{{grid:{{color:'rgba(255,255,255,0.04)'}},ticks:{{callback:v=>'$'+v+'M'}}}}
    }}
  }}
}});

new Chart(document.getElementById('uxChart'),{{
  type:'radar',
  data:{{
    labels:['Visual Design','Ease of Use','Speed','Features','Community','Innovation'],
    datasets:[
      {{label:'Best Competitors',data:[5,4.5,4,4.5,5,4],backgroundColor:'rgba(239,68,68,0.08)',borderColor:'#EF4444',pointBackgroundColor:'#EF4444',borderWidth:2}},
      {{label:'Haiil Target',data:[5,5,5,5,5,5],backgroundColor:'rgba(59,130,246,0.08)',borderColor:'#3B82F6',pointBackgroundColor:'#3B82F6',borderWidth:2,borderDash:[4,4]}}
    ]
  }},
  options:{{
    responsive:true,
    scales:{{r:{{beginAtZero:true,max:5,grid:{{color:'rgba(255,255,255,0.04)'}},angleLines:{{color:'rgba(255,255,255,0.04)'}},ticks:{{display:false}}}}}},
    plugins:{{legend:{{labels:{{usePointStyle:true,pointStyle:'circle'}}}}}}
  }}
}});
</script>
</body></html>'''

with open(out_file, "w", encoding="utf-8") as f:
    f.write(html)
print("Premium dashboard generated!")
