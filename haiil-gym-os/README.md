# Haiil Gym OS

B2B gym operator dashboard for the Haiil fitness ecosystem. Gym managers use **Haiil OS** to handle members, attendance, billing, equipment, marketing, and ecosystem integrations (smart door, Haiil Hub, marketplace).

## Tech stack

- React 19 + Vite 8
- React Router 7
- Recharts, Lucide React, react-hot-toast

## Getting started

```bash
npm install
npm run dev
```

Open the URL shown in the terminal (typically `http://localhost:5173`).

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |

## Project structure

```
src/
├── context/GymContext.jsx   # Shared app state (members, equipment, logs)
├── data/mockData.js         # Seed data for the prototype
├── components/Layout.jsx    # Shell: sidebar, search, smart door, omni menu
└── pages/                   # Dashboard, Members, Attendance, Billing, etc.
```

## Current status

This is a **frontend prototype** with mock data persisted in `localStorage`. There is no backend API yet. Member changes, check-ins, and door actions sync across pages via `GymContext`.

## Related Haiil projects

| Project | Role |
|---------|------|
| `haiil-user-app` | Member mobile app (QR entry) |
| `haiil-smart-door-prototype` | Smart door hardware demo |
| `haiil-market-place` | Equipment & supplements commerce |
| `haiil-business-plan` | Product & business strategy docs |

## Ecosystem links (planned)

- **Smart Door** — manual override UI in the header; hardware API in Settings
- **Chapa** — member payments on Billing page
- **Haiil User App** — member verification when registering via QR
