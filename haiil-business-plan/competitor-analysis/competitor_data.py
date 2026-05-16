"""
All competitor data for Haiil market analysis.
Each competitor is a dictionary with rich, consistent fields.
"""

SECTORS = [
    {
        "id": "iot-equipment",
        "title": "Smart IoT Gym Equipment",
        "icon": "🏋️",
        "description": "Hardware manufacturers embedding AI, sensors, and connected screens into gym machines and home fitness equipment.",
        "competitors": [
            {
                "name": "Technogym",
                "url": "https://www.technogym.com",
                "founded": 1983,
                "country": "Italy",
                "users": "75M+",
                "revenue": "$1.1B/yr",
                "ui_score": 3.5,
                "user_rating": 4.2,
                "pricing": "Premium B2B contracts ($5K–$15K per machine). Consumer home gym bundles from $2,500. Technogym App subscription ~$19/mo.",
                "target": "Luxury hotels, 5-star commercial gyms, high-net-worth home gym buyers, Olympic training centers.",
                "marketing": "Official supplier to 8 consecutive Olympic Games. Celebrity partnerships. Direct B2B enterprise sales force across 100+ countries.",
                "strengths": [
                    "41 years of engineering expertise — the most trusted name in premium gym hardware worldwide",
                    "AI-powered Checkup station that scans body composition, strength, and mobility in 5 minutes",
                    "Biocircuit system auto-adjusts every machine in a circuit to the user's profile automatically",
                    "Mywellness Cloud gives gym owners a full digital management dashboard with user analytics",
                    "Equipment installed in 100,000+ wellness centers and 500,000+ private homes globally"
                ],
                "weaknesses": [
                    "Prohibitively expensive — a single treadmill can cost $8,000–$12,000",
                    "Consumer app experience is fragmented and feels like an afterthought compared to the hardware",
                    "No meal planning, nutrition tracking, or food delivery integration whatsoever",
                    "Software UI on machine consoles feels dated compared to Peloton or Tonal screens",
                    "No smart door access, no gym entry management — purely equipment focused"
                ],
                "products": {
                    "Cardio Equipment": "Skillrun treadmills, Artis line, MyRun home treadmill, Skillbike, Excite recumbent bikes, Climb stair climbers",
                    "Strength Machines": "Selection Pro pin-loaded, Pure Strength plate-loaded, Kinesis cable functional training stations",
                    "AI & IoT Hardware": "Technogym Checkup (body scanning kiosk), Biocircuit (auto-adjusting machine loop), RFID key recognition",
                    "Free Weights": "Dumbbells, kettlebells, Olympic barbells, competition bumper plates, Skilltools",
                    "Software Platform": "Mywellness cloud (B2B gym management), Technogym App (B2C workouts), Technogym Live classes",
                    "Ancillary Services": "Interior gym design consulting, medical rehabilitation equipment, commercial equipment financing and leasing"
                }
            },
            {
                "name": "Tonal",
                "url": "https://www.tonal.com",
                "founded": 2015,
                "country": "USA",
                "users": "100K+",
                "revenue": "$100M/yr",
                "ui_score": 4.5,
                "user_rating": 4.6,
                "pricing": "Hardware: $2,995 upfront. Monthly membership: $59/mo (required). Smart accessories bundle: $495. Installation: $250.",
                "target": "Affluent millennials and Gen-X home gym enthusiasts who want space-efficient, guided strength training.",
                "marketing": "Celebrity athlete endorsements (LeBron James, Serena Williams). Premium DTC digital ads. Showroom retail presence in Nordstrom stores.",
                "strengths": [
                    "Revolutionary electromagnetic digital resistance — no physical weight plates needed",
                    "Real-time AI form correction with on-screen body tracking and rep quality scoring",
                    "Spotter Mode automatically reduces weight mid-rep if the user struggles — prevents injury",
                    "Wall-mounted design replaces an entire room of gym equipment in 2 square feet",
                    "Extremely high user retention — less than 1% monthly subscriber churn rate"
                ],
                "weaknesses": [
                    "Maximum resistance capped at 200 lbs — insufficient for advanced powerlifters",
                    "Total cost of ownership exceeds $4,500 in the first year (hardware + subscription + accessories)",
                    "Requires professional wall-mount installation — cannot be used in rentals or apartments easily",
                    "Zero nutrition tracking, meal planning, or dietary analytics built into the platform",
                    "Delivery and installation wait times have historically been 4–8 weeks"
                ],
                "products": {
                    "Core Hardware": "Wall-mounted digital weight system with 200 lb electromagnetic resistance and 24-inch touchscreen",
                    "Smart Accessories": "Bluetooth smart handles, smart bar, rope attachment, bench, mat, foam roller — all track usage",
                    "AI Software": "Spotter Mode, Chains/Eccentric modes, Burnout Mode, Form Guidance overlay, progressive overload tracking",
                    "Content Library": "1,500+ on-demand classes (strength, yoga, pilates, HIIT, mobility, barre, meditation)",
                    "Ancillary Services": "White-glove delivery and installation, extended warranties, certified refurbished hardware sales program"
                }
            },
            {
                "name": "Tempo",
                "url": "https://tempo.fit",
                "founded": 2015,
                "country": "USA",
                "users": "50K+",
                "revenue": "$80M/yr",
                "ui_score": 4.5,
                "user_rating": 4.5,
                "pricing": "Tempo Studio: $2,495. Tempo Move: $395. Monthly membership: $39/mo. Weight packages: $149–$299.",
                "target": "Home gym buyers who prefer real free weights over digital resistance. Fitness beginners wanting AI guidance.",
                "marketing": "Computer vision technology demos on social media. Direct-to-consumer ads. Y Combinator startup community backing.",
                "strengths": [
                    "Uses real physical free weights (not digital) — feels authentic to experienced lifters",
                    "3D computer vision camera identifies exact body position, counts reps, and detects weight loaded",
                    "AI provides real-time on-screen form correction with skeletal overlay (like a virtual personal trainer)",
                    "Tempo Move is the most affordable smart home gym at just $395 — connects to your existing TV"
                ],
                "weaknesses": [
                    "Tempo Studio takes up significant floor space compared to Tonal's wall-mounted design",
                    "3D sensor requires adequate room lighting and distance — can fail in small/dark spaces",
                    "Subscription is required for full functionality — without it, the hardware is essentially useless",
                    "No nutrition, meal delivery, or gym door access features"
                ],
                "products": {
                    "Core Hardware": "Tempo Studio (freestanding cabinet with 3D sensor + 42-inch screen), Tempo Move (compact + phone-based)",
                    "Physical Weights": "Color-coded competition-grade weight plates, adjustable dumbbells, barbells, kettlebell handle system",
                    "AI Features": "3D body tracking, automatic rep and set counting, weight auto-detection, form correction overlays",
                    "Content": "Live and on-demand classes, personalized AI workout generation, 1-on-1 virtual coaching sessions",
                    "Body Analysis": "iPhone-based body composition scanning using Apple's LiDAR sensor integration"
                }
            },
            {
                "name": "Life Fitness",
                "url": "https://www.lifefitness.com",
                "founded": 1977,
                "country": "USA",
                "users": "Millions (B2B)",
                "revenue": "$1B+/yr",
                "ui_score": 2.5,
                "user_rating": 3.8,
                "pricing": "Commercial treadmills: $4,000–$10,000 each. Strength machines: $2,500–$8,000. Enterprise volume discounts available.",
                "target": "Large commercial gym chains, hotel fitness centers, corporate wellness rooms, universities, military bases.",
                "marketing": "Industry trade shows (IHRSA, FIBO). Direct B2B sales teams. Long-term equipment leasing contracts.",
                "strengths": [
                    "47 years of commercial-grade durability — machines survive millions of use cycles",
                    "Owns Hammer Strength (the gold standard for plate-loaded equipment in serious gyms)",
                    "ICG indoor cycling division produces some of the best commercial spin bikes in the world",
                    "Global network of certified repair technicians for fast on-site maintenance"
                ],
                "weaknesses": [
                    "Software and digital experience feels 10 years behind competitors like Peloton and Tonal",
                    "Life Fitness Connect App has poor user reviews and minimal engagement features",
                    "No AI coaching, no personalized workouts, no nutrition — purely hardware focused",
                    "Halo Fitness Cloud dashboard for gym owners is complex and hard to learn"
                ],
                "products": {
                    "Cardio Lines": "Integrity Series treadmills, Elevation Series, Arc Trainers, Powermill stair climbers, rowing machines",
                    "Strength Lines": "Hammer Strength HD Elite racks, MTS iso-lateral machines, Insignia pin-loaded, Cybex Eagle NX",
                    "Group Training": "ICG smart spin bikes (IC7/IC8), SYNRGY360 functional training rigs, group circuit systems",
                    "Digital Solutions": "Halo Fitness Cloud (fleet management for gym owners), Life Fitness Connect App (consumer tracking)",
                    "Services": "Complete gym floor planning and layout design, commercial equipment leasing/financing, global repair network"
                }
            },
            {
                "name": "iFIT / NordicTrack",
                "url": "https://www.ifit.com",
                "founded": 1977,
                "country": "USA",
                "users": "6.4M",
                "revenue": "$1B+/yr",
                "ui_score": 3.5,
                "user_rating": 3.9,
                "pricing": "NordicTrack treadmills: $999–$3,499. iFIT membership: $15–$39/mo. ProForm budget line: $599–$1,499.",
                "target": "Home fitness enthusiasts who want immersive virtual outdoor running/cycling experiences on connected machines.",
                "marketing": "TV commercials, direct-to-consumer online sales, global scenic content filmed in 50+ countries as a differentiator.",
                "strengths": [
                    "Automatic Trainer Control — the machine physically adjusts incline, decline, and speed to match the on-screen trainer route",
                    "Massive content library of outdoor workouts filmed globally (running through the Swiss Alps, cycling in Tuscany)",
                    "Offers both premium (NordicTrack) and budget (ProForm) equipment lines to capture different segments",
                    "6.4 million active iFIT subscribers — one of the largest connected fitness user bases",
                    "50-year brand heritage with NordicTrack provides deep consumer trust"
                ],
                "weaknesses": [
                    "Touchscreen consoles on equipment frequently lag, freeze, and require software reboots",
                    "Customer service has consistently poor ratings — long wait times and unresolved complaints",
                    "Equipment is extremely heavy and bulky — most treadmills weigh 250–350 lbs",
                    "Without the iFIT subscription, the touchscreen functionality is severely limited",
                    "No gym management features, no smart doors, no nutrition integration"
                ],
                "products": {
                    "Cardio Hardware": "NordicTrack Commercial 1750/2450 treadmills, Incline Trainers (up to 40% incline), Studio Cycles, RW900 Rower",
                    "Strength Hardware": "Vault smart mirror (with internal weight storage), Fusion CST cable machine, Select-A-Weight adjustable dumbbells",
                    "Software Platform": "iFIT App with Automatic Trainer Control, Google Maps integration, global filmed workouts, studio classes",
                    "Nutrition & Wellness": "Basic nutritional tracking inside iFIT app, mindfulness and sleep audio content, yoga and stretching library",
                    "E-Commerce": "iFIT branded apparel shop, equipment accessories, heart rate monitors, equipment mats"
                }
            },
        ]
    },
]

# This is Part 1 of the data. Parts 2-7 will be appended by the generator.
