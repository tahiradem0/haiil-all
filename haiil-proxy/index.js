const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const cors = require('cors');

// --- Proxy Configurations ---

const proxies = {
  admin: {
    port: process.env.ADMIN_PROXY_PORT || 4001,
    routes: {
      '/general-admin': { target: 'http://localhost:3001', changeOrigin: true },
      '/nutrition-admin': { target: 'http://localhost:3002', changeOrigin: true },
      '/exercise-admin': { target: 'http://localhost:3003', changeOrigin: true },
    }
  },
  public: {
    port: process.env.PUBLIC_PROXY_PORT || 4002,
    routes: {
      '/marketplace': { target: 'http://localhost:3004', changeOrigin: true },
      '/gym-os': { target: 'http://localhost:3005', changeOrigin: true },
    }
  }
};

// Store active servers so they keep the process alive
const servers = [];

// --- Helper to Create a Proxy Server ---
function createProxyServer(name, config) {
  const app = express();
  app.use(cors());

  // Set up proxy middleware for each route
  Object.keys(config.routes).forEach((routePath) => {
    const routeConfig = config.routes[routePath];
    app.use(routePath, createProxyMiddleware({
      target: routeConfig.target,
      changeOrigin: routeConfig.changeOrigin,
      ws: true,
    }));
    console.log(`[${name}] Mapped ${routePath} -> ${routeConfig.target}${routePath}`);
  });

  // Catch-all route to help user navigate
  app.get('/', (req, res) => {
    res.send(`
      <h1>Haiil ${name.charAt(0).toUpperCase() + name.slice(1)} Proxy</h1>
      <p>This proxy routes traffic to the following applications:</p>
      <ul>
        ${Object.keys(config.routes).map(p => `<li><a href="${p}/">${p}</a> -> ${config.routes[p].target}</li>`).join('')}
      </ul>
    `);
  });

  const server = app.listen(config.port, () => {
    console.log(`🚀 ${name.toUpperCase()} Proxy Server running at http://localhost:${config.port}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ Port ${config.port} is already in use. Is another instance running?`);
    } else {
      console.error(`❌ ${name} Proxy Server error:`, err);
    }
    process.exit(1);
  });

  servers.push(server);
}

// --- Determine which proxy(s) to start from CLI argument ---
const mode = process.argv[2]; // 'admin', 'public', or undefined (both)

if (!mode || mode === 'admin') {
  createProxyServer('Admin', proxies.admin);
}

if (!mode || mode === 'public') {
  createProxyServer('Public', proxies.public);
}

console.log(`Proxy mode: ${mode || 'all'} | ${servers.length} server(s) active`);

// Keep the process alive - prevent Node.js from exiting
// This interval acts as a heartbeat to ensure the event loop stays active
const keepAlive = setInterval(() => {}, 60000);

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down proxy servers...');
  clearInterval(keepAlive);
  servers.forEach(s => s.close());
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('Shutting down proxy servers...');
  clearInterval(keepAlive);
  servers.forEach(s => s.close());
  process.exit(0);
});
