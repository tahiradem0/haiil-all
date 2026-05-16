<div align="center">

# 🥗 Haiil Nutrition Admin Dashboard

**A modern, robust, and sleek administrator hub for managing nutrition data.**

[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&logo=vite&logoColor=FFD62E)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)

</div>

---

## ✨ Overview

The **Haiil Nutrition Admin** is a full-stack platform designed to securely manage, organize, and curate dietary and nutritional data. With a blazing-fast React frontend powered by Vite and a scalable Node/Express backend integrated with PostgreSQL and Cloudinary, this dashboard provides a premium experience for system administration.

## 🚀 Features

- 🥑 **Comprehensive Data Management:** Manage foods, categories, meal combos, regional foods, substitutions, and interactions seamlessly.
- 🛡️ **Secure Authentication:** Built-in session control and admin authentication.
- 🖼️ **Media Handling:** Integrated with **Cloudinary** for lightning-fast image uploads and optimization.
- 🗃️ **Robust Relational Data:** Powered by a clean **PostgreSQL** schema for scalable data relationships.
- ⚡ **High Performance:** Modern Vite-based React client for instant hot-module replacement and optimized production builds.

## 🛠️ Tech Stack

### Frontend (Client)
- **Framework:** React 19
- **Bundler:** Vite
- **Routing:** React Router DOM

### Backend (Server)
- **Runtime & Framework:** Node.js & Express.js
- **Database:** PostgreSQL (pg)
- **Storage/Uploads:** Cloudinary, Multer
- **Security:** CORS, Express-Session, UUID, dotenv

## 📂 Project Structure

```text
haiil-nutrition-admin/
├── client/                 # ⚛️ React UI (Vite Configuration)
│   ├── src/                #    Frontend Components & Pages
│   ├── public/             #    Static Assets
│   └── package.json        
├── server/                 # ⚙️ Node.js API (Express)
│   ├── routes/             #    API Endpoints (Foods, Meals, Regions, etc.)
│   ├── middleware/         #    Auth & Request Handlers
│   ├── index.js            #    Server Entry Point
│   └── package.json        
├── .gitignore              # 🙈 Ignore rules for environments, modules, & logs
└── package.json            # 📦 Root Package Manager
```

## 🏁 Getting Started

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) and [PostgreSQL](https://www.postgresql.org/) installed along with a [Cloudinary](https://cloudinary.com/) account for image uploads.

### 1. Clone the repository
```bash
git clone https://github.com/tahiradem0/haiil-nutrition-admin.git
cd haiil-nutrition-admin
```

### 2. Install dependencies
From the root folder, install the server dependencies:
```bash
npm install
```
Then navigate to the client and install frontend dependencies:
```bash
cd client
npm install
```

### 3. Environment Setup
Create a `.env` file in the root directory and add the following keys (fill in your own values):
```env
# Server Configuration
PORT=5000
DATABASE_URL=postgres://user:password@localhost:5432/haiil_nutrition
SESSION_SECRET=your_super_secret_key

# Cloudinary Setup
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

### 4. Run the Application
You can start both the client and server concurrently using your existing npm scripts.

**Start the Server:**
From the root directory:
```bash
npm run server
```

**Start the Client:**
From the root directory:
```bash
npm run dev
```

> The client will typically launch on `http://localhost:5173/` and the server on `http://localhost:5000/`.

## 🤝 Contributing
For major changes, please open an issue first to discuss what you would like to change. Ensure to update tests or features as appropriate.

---
<div align="center">
  <i>Designed with 💡 for the <b>Haiil Nutrition</b> Team</i>
</div>
