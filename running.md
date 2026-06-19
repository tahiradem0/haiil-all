Viewed package.json:1-92
Viewed package.json:1-30
Listed directory haiil-exercise-admin
Viewed package.json:1-28
Viewed package.json:1-29
Listed directory test
Viewed package.json:1-39
Listed directory haiil-backend
Viewed README.md:1-99
Viewed README.md:1-139

Here is how to run and test different parts of the **Haiil Gym Management Monorepo**:

---

### 🚀 Running the System (Root Orchestration)

You can run individual stacks or the entire monorepo together using the orchestration scripts in the root [package.json](file:///c:/Tahir/haiil/package.json):

1. **Run Everything Simultaneously (Backend + All Portals & Apps)**
   ```bash
   npm run dev:all
   ```

2. **Run the Admin Stack**
   Starts the gateway proxy, general admin, nutrition client/server, and exercise client/server:
   ```bash
   npm run dev:admin
   ```

3. **Run the User/Customer Stack (Frontends Only - Conflict Free)**
   Starts the gateway proxy, marketplace, and gym terminal OS (allowing you to run the backend separately on port 4000):
   ```bash
   npm run dev:user
   ```

4. **Run the User/Customer Stack (With Backend)**
   Starts the gateway proxy, marketplace, gym terminal OS, and the core backend:
   ```bash
   npm run dev:user:full
   ```

*(Note: Ensure you run `npm install` in the root and in the subdirectories before starting.)*

---

### 💻 Running Individual Services & Dashboards

If you want to run services independently, navigate to their respective directory and run their scripts:

#### 1. Core NestJS Backend ([haiil-backend](file:///c:/Tahir/haiil/haiil-backend))
* **Setup:** `cd haiil-backend && npm install`
* **Development Server (with hot reload):**
  ```bash
  npm run dev
  # or: npm run start:dev
  ```
* **Production Build:**
  ```bash
  npm run build
  npm run start:prod
  ```

#### 2. Mobile & Web Expo App ([haiil-user-app](file:///c:/Tahir/haiil/haiil-user-app))
* **Setup:** `cd haiil-user-app && npm install`
* **Run in Expo Go Client (iOS/Android):**
  ```bash
  npm run start
  ```
* **Run in Mobile Web Mode (port 3006):**
  ```bash
  npm run web
  ```

#### 3. Gym Terminal OS ([haiil-gym-os](file:///c:/Tahir/haiil/haiil-gym-os))
* **Setup:** `cd haiil-gym-os && npm install`
* **Run Vite Dev Server (port 3005):**
  ```bash
  npm run dev
  ```

#### 4. Marketplace Portal ([haiil-market-place](file:///c:/Tahir/haiil/haiil-market-place))
* **Setup:** `cd haiil-market-place && npm install`
* **Run Vite Dev Server (port 3004):**
  ```bash
  npm run dev
  ```

#### 5. General Admin Dashboard ([haiil-general-admin](file:///c:/Tahir/haiil/haiil-general-admin))
* **Setup:** `cd haiil-general-admin && npm install`
* **Run Vite Dev Server:**
  ```bash
  npm run dev
  ```

#### 6. Nutrition Specialist Dashboard ([haiil-nutrition-admin](file:///c:/Tahir/haiil/haiil-nutrition-admin))
* **Setup:** `cd haiil-nutrition-admin && npm install`
* **Run React Client Dashboard:**
  ```bash
  npm run dev
  ```
* **Run Node Express API Server:**
  ```bash
  npm run server
  ```

#### 7. Exercise Specialist Dashboard ([haiil-exercise-admin](file:///c:/Tahir/haiil/haiil-exercise-admin))
* **Setup:** `cd haiil-exercise-admin && npm install`
* **Run React Client Dashboard:**
  ```bash
  npm run dev
  ```
* **Run Node Express API Server:**
  ```bash
  npm run server
  ```

#### 8. Smart Door Prototype Scanner ([haiil-smart-door-prototype](file:///c:/Tahir/haiil/haiil-smart-door-prototype))
* **Direct Open:** Double-click and open the [index.html](file:///c:/Tahir/haiil/haiil-smart-door-prototype/index.html) file inside your browser.
* **Serve statically (optional):**
  ```bash
  npx serve haiil-smart-door-prototype
  ```

---

### 🧪 Running Tests

The primary test suites are located in the core backend:

#### 1. Core Backend (`haiil-backend`)
The backend uses **Jest** for unit and integration testing. Read [haiil-backend/README.md](file:///c:/Tahir/haiil/haiil-backend/README.md) for more details.

To run the backend tests, navigate to the `haiil-backend` folder:
```bash
cd haiil-backend
```
Then run:
- **Unit Tests**:
  ```bash
  npm run test
  ```
- **End-to-End (E2E) Tests**:
  ```bash
  npm run test:e2e
  ```
- **Test Coverage**:
  ```bash
  npm run test:cov
  ```

#### 2. Other Services
Admin portals and frontends (such as [haiil-general-admin](file:///c:/Tahir/haiil/haiil-general-admin) and [haiil-exercise-admin](file:///c:/Tahir/haiil/haiil-exercise-admin)) currently contain lint rules and type checkers but do not have pre-configured Jest/Vitest test scripts. You can run linter checks with:
```bash
npm run lint
```