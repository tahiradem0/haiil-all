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

For a quick reference document in the workspace, you can also view [running.md](file:///c:/Tahir/haiil/running.md).

---

### 🚀 Running the System

You can run individual stacks or the entire monorepo together using the orchestration scripts in the root [package.json](file:///c:/Tahir/haiil/package.json):

1. **Run the Admin Stack**
   Starts the gateway proxy, general admin, nutrition client/server, and exercise client/server:
   ```bash
   npm run dev:admin
   ```

2. **Run the User/Customer Stack (Frontends Only - Conflict Free)**
   Starts the gateway proxy, marketplace, and gym terminal OS (allowing you to run the backend separately on port 4000):
   ```bash
   npm run dev:user
   ```

3. **Run the User/Customer Stack (With Backend)**
   Starts the gateway proxy, marketplace, gym terminal OS, and the core backend:
   ```bash
   npm run dev:user:full
   ```

3. **Run Everything Simultaneously**
   Runs all services across the monorepo:
   ```bash
   npm run dev:all
   ```

*(Note: Ensure you run `npm install` in the root and in the subdirectories before starting.)*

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