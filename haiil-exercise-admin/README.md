# Haiil Exercise Admin Dashboard

The **Haiil Exercise Admin Dashboard** is a comprehensive internal tool for the **Haiil Fitness Ecosystem**. It is designed to manage and curate the "ultra-deep" exercise database that powers the **Haiil Exercise Suggestion AI**. 

Unlike standard workout apps that only track sets and reps, the Haiil AI engine uses a multi-dimensional biological and metabolic profile for *each* exercise to generate highly personalized, dynamic workouts for users based on their goals, injury history, and available equipment.

---

## 🚀 Features

- **Full CRUD for Exercises**: Manage highly detailed exercise profiles.
- **Deep AI Data Tracking**:
  - **Biology Vectors**: Primary/Secondary muscles, Joints involved, Plane of motion, Laterality.
  - **Logistics**: Equipment required, setup position, space required, difficulty, injury risk.
  - **Metabolics**: Calories per rep, base MET value, CNS tax score, Muscle damage score, Recovery time.
  - **Progression**: Linear vs. Volume progression, micro load increments, dynamic activity levels (Beginner, Intermediate, Advanced ranges), `require_kg` baseline limits.
- **Media Management**: Upload multiple images (gallery) and a demonstration video for each exercise directly via **Cloudinary**.
- **Alternative Links**: Search and link exercises that can be used as substitutes (e.g., swapping a Barbell Squat for a Leg Press if equipment is missing or due to injury).
- **Categories (Muscle Groups)**: Manage and organize the core categories.
- **Modern UI**: Polished, responsive React application built with Vanilla CSS variables and a "glassmorphism" aesthetic that matches the broader Haiil ecosystem (e.g., the Nutrition Admin).

---

## 🏗️ Architecture

The project is structured as a full-stack JavaScript application inside a single repository:

- **Frontend (`/client`)**: React.js built with Vite.
  - No CSS frameworks (Tailwind, etc.) are used; heavily relies on a custom Vanilla CSS design system (`index.css`).
  - Utilizes React Router for navigation.
- **Backend (`/server`)**: Express.js REST API.
  - Session-based authentication.
  - **Cloudinary** integration for direct media uploads via Multer.
- **Database**: PostgreSQL (Neon Database).
  - Four core tables: `exercise_categories`, `exercises`, `exercise_media`, `exercise_alternatives`.

---

## 🛠️ Tech Stack

### Client
- **React 18**
- **Vite**
- **React Router DOM**
- **Lucide React** (Icons)
- **Vanilla CSS**

### Server
- **Node.js / Express**
- **PostgreSQL (`pg`)**
- **Cloudinary / Multer** (Media handling)
- **Express-Session**
- **CORS / dotenv**

---

## 🚦 Getting Started

### Prerequisites
- Node.js (v18+)
- PostgreSQL Database URL (or Neon DB connection string)
- Cloudinary Account credentials

### 1. Environment Variables
Create a `.env` file in the root of the project (this serves both the server and is proxied by the client).

```env
# Admin Credentials
ADMIN_USERNAME=admin@example.com
ADMIN_PASSWORD=replace-with-a-strong-12-plus-character-password

# Database
DATABASE_URL=postgresql://<user>:<password>@<host>/<database>?sslmode=require

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Server
PORT=5001
SESSION_SECRET=replace-with-a-random-32-plus-character-secret
```

### 2. Installation & Database Setup
```bash
# 1. Install root/server dependencies
npm install

# 2. Run the database migration (creates all 4 tables & seeds 10 default categories)
npm run migrate

# 3. (Optional) Run the seed script to inject 24 highly-detailed realistic exercises
# node server/seed.js && node server/seed-more.js

# 4. Install client dependencies
cd client
npm install
cd ..
```

### 3. Running the App Local Dev

Open two terminals.

**Terminal 1 (Backend):**
```bash
npm run server
# Server runs on http://localhost:5001
```

**Terminal 2 (Frontend):**
```bash
cd client
npm run dev
# App runs on http://localhost:5173 (or 5176)
```

> **Note:** The Vite config automatically proxies `/api` and `/uploads` requests to `http://localhost:5001`.

---

## 🧠 Understanding the "Deep" Data Model

The Haiil AI needs more than just "3 sets of 10". When adding an exercise, admins populate the 8-tab wizard:
1. **Basic Info**: Name, Aliases, Coaching Cues.
2. **Anatomy**: Primary/Secondary muscles, Movement Pattern (Push/Pull/Hinge), Laterality.
3. **Logistics**: Equipment, Setup (Supine/Standing), Difficulty out of 10.
4. **AI Rules**: What goals is it best for? Which conditions should explicitly avoid it? What are the optimal ranges for strength vs. hypertrophy?
5. **Metrics**: CNS Tax Score, Muscle Damage Score, Calories per Rep — these variables allow the AI engine to mathematically calculate when an athlete is overtrained.
6. **Progression**: Specific set/rep defaults per user experience level.
7. **Media**: Multi-image array and a single video preview.
8. **Alternatives**: Bi-directional linkage to substitute exercises.

---

## 📄 License
This dashboard is a proprietary internal tool belonging to the Haiil Fitness Ecosystem. All rights reserved.
