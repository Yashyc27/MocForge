# MockForge — a mock API builder with live request logs

MockForge lets a developer create fake API endpoints in a minute and call them from their frontend, curl or Postman. Each endpoint has a method, a path, a status code and a JSON response body. Every request to the public mock URL is saved so the developer can see exactly what their app sent.

It solves a common problem: frontend work often waits for the backend. With MockForge, the frontend team can call a real URL that returns the agreed JSON right away, then swap in the real API later.

## Features and functionality

- **Accounts**: register, log in, log out. Passwords are hashed with bcrypt. Sessions use JSON Web Tokens (JWT).
- **Projects**: create, list and delete mock projects. Each project has a random public key. Deleting a project also deletes its endpoints and logs.
- **Endpoints**: create, edit and delete mock endpoints. Each endpoint has:
  - method: `GET`, `POST`, `PUT`, `PATCH` or `DELETE`
  - path: starts with `/`, for example `/users`
  - status code: 100 to 599 (default 200)
  - response body: any JSON value (default `{}`)
- **Validation**: path format, status code range, valid method, no spaces in path, trailing `/` removed, and no duplicate method + path in the same project. The browser form also checks that the response body is valid JSON.
- **Public mock URL**: `ANY /mock/<publicKey>/<path>` needs no login. MockForge matches the method and path, returns the saved status and JSON body, and saves a log row. When nothing matches, it returns a JSON `404` and still saves the log row.
- **Request logs**: per project, the last 50 requests, newest first: time, method, path, status code and time in ms. Counts by status group (2xx, 3xx, 4xx, 5xx). Refresh and clear buttons.
- **Security and access**: all `/api` routes need a valid token. A user can only see and change their own projects, endpoints and logs. Request body size is limited to 100 kB. Broken JSON returns `400`.

## Technologies used

| Layer | Technology |
| --- | --- |
| Frontend | React 18, React Router 6, Vite 6, plain CSS |
| Backend | Node.js, Express 4, `express-validator` |
| Database | MongoDB with Mongoose 8 |
| Auth | `jsonwebtoken`, `bcryptjs` |
| Tests | Node's built-in test runner (`node --test`) and `supertest` |
| Dev and deploy | `concurrently`, `node --watch`, single-service deploy on Render + MongoDB Atlas |

## Application architecture

```
mockforge/
├── package.json              # root scripts: install, dev, seed, test, build
├── docs/screenshots/         # screenshots used in this README
├── server/                   # Express API
│   ├── src/
│   │   ├── index.js          # starts the server, connects MongoDB
│   │   ├── app.js            # Express app, middleware, route mounting
│   │   ├── seed.js           # demo data script
│   │   ├── models/           # User, Project, Endpoint, RequestLog
│   │   ├── controllers/      # auth, project, endpoint, log, mock handlers
│   │   ├── routes/           # route definitions (auth, projects, endpoints, mock)
│   │   ├── validators/       # endpoint validation rules
│   │   ├── middleware/       # auth, access checks, validation, error handler
│   │   └── utils/            # asyncHandler, normalizePath
│   └── tests/api.test.js     # 46 API tests
└── client/                   # React app (Vite)
    └── src/
        ├── api.js            # fetch wrapper, adds the JWT and handles errors
        ├── context/          # AuthContext (login, register, logout, restore session)
        ├── pages/            # Login, Register, Dashboard, ProjectPage, Logs
        ├── components/       # Navbar, Modal, EndpointForm, ProtectedRoute
        ├── utils.js          # date, JSON and status helpers
        └── styles.css        # all styles, responsive layout
```

### Data model

- **User**: `name`, `email` (unique), `password` (hashed, not returned by the API).
- **Project**: `name`, `description`, `owner` (User), `publicKey` (16 random hex characters, unique). One owner cannot have two projects with the same name.
- **Endpoint**: `project`, `method`, `path`, `statusCode`, `responseBody` (JSON). Unique per project + method + path.
- **RequestLog**: `project`, `endpoint` (null on a miss), `method`, `path`, `statusCode`, `durationMs`, `createdAt`.

### Request flow

1. The React client calls `/api/...` with `fetch`. In development, Vite proxies `/api` and `/mock` to `http://127.0.0.1:5000`. After `npm run build`, Express serves the built client from `client/dist`, so the site, `/api` and `/mock` share one address.
2. Protected routes use `requireAuth`, which checks `Authorization: Bearer <token>` and puts the user id on `req.user`.
3. Project, endpoint and log routes use `loadOwnedProject` / `loadOwnedEndpoint`. These load the record and check the owner. Another user gets `403`.
4. Input is checked by `express-validator` rules and the `validate` middleware. Bad input returns `400` with `error` and `details`.
5. The public mock route finds the project by `publicKey`, matches the request method and normalized path against its endpoints, saves a log row, then sends the saved status and body (or a JSON `404`).
6. All errors go to one central error handler. It maps bad JSON, oversized bodies, Mongoose validation errors, cast errors, duplicate keys and JWT errors to the right status code.

## Setup and installation

### Prerequisites

- Node.js 18 or newer (tested on Node 26)
- npm
- MongoDB running locally at `mongodb://127.0.0.1:27017` (or a MongoDB Atlas connection string)

### 1. Install dependencies

From the project root:

```bash
npm run install:all
```

### 2. Create the server environment file

```bash
cp server/.env.example server/.env
```

Edit `server/.env` if needed:

```env
PORT=5000
HOST=127.0.0.1
MONGO_URI=mongodb://127.0.0.1:27017/mockforge
JWT_SECRET=<set-a-unique-random-value-of-at-least-32-bytes>
CLIENT_ORIGIN=http://127.0.0.1:5173
TRUST_PROXY=0
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=10
MOCK_RATE_LIMIT_WINDOW_MS=60000
MOCK_RATE_LIMIT_MAX=120
LOG_RETENTION_DAYS=30
```

Note: values already set in your shell environment win over `.env`. If `PORT` is set in your shell, unset it or set it to `5000`.

### 3. (Optional) Add demo data

```bash
npm run seed
```

The seed script **clears the collections** in the database from `MONGO_URI`. Do not run it on a database with data you want to keep. It creates:

- Login: `demo@mockforge.dev` / `password123`
- Project: **Demo Shop API** with public key `demokey123456789`
- Endpoints: `GET /users`, `GET /products`, `POST /orders`, `GET /health`

## Run the application

From the project root, start the API and the web app together:

```bash
npm run dev
```

- Web app: http://127.0.0.1:5173
- API: http://127.0.0.1:5000 (readiness check: `/api/health`; returns `503` if MongoDB is disconnected)

Or run them in two terminals:

```bash
# terminal 1
npm run dev --prefix server

# terminal 2
npm run dev --prefix client
```

Production build of the client:

```bash
npm run build
```

### Run the tests

With MongoDB running:

```bash
npm test
```

The API tests use a separate database (`mockforge_test`) and drop it when they finish. They cover auth, project and endpoint CRUD, owner checks, validation, duplicate endpoints, the public mock route (hit, miss, root path, query string, broken JSON, unknown key), request logs, clearing logs and cascade deletion, plus production protections.

## Deploy a live demo

One free setup: host the server and the built web app together on [Render](https://render.com) with a free MongoDB Atlas database. The Express server serves `client/dist`, so the web app, `/api` and `/mock` share one URL.

1. **Create a free MongoDB Atlas cluster** (M0 tier). Add a database user, allow network access from `0.0.0.0/0` (for a demo only), copy the connection string and add a database name, for example `...mongodb.net/mockforge?retryWrites=true&w=majority`.
2. **Push this folder to a public GitHub repository.**
3. **On Render, create a Web Service** from the repository. Use these settings:
   - Build command: `npm run install:all && npm run build`
   - Start command: `npm start --prefix server`
   - Environment variables:
     - `MONGO_URI`: your Atlas connection string
     - `JWT_SECRET`: a long random string
     - `HOST`: `0.0.0.0`
     - `TRUST_PROXY`: `1` when using Render's single reverse-proxy hop; configure the actual trusted proxy hop count for your hosting setup
4. **(Optional) Add the demo data.** Open the Render Shell and run `npm run seed --prefix server`. This clears the database it connects to.
5. **Test the live URL:**

   ```bash
   curl https://<your-service>.onrender.com/api/health
   curl https://<your-service>.onrender.com/mock/demokey123456789/users
   ```

   Then open the URL in a browser, log in with the demo account and open **Request logs**. Put the link in this README under a short **Live demo** heading.

Notes:

- If this app sits in a subfolder of the repository, set Render's **Root Directory** to that folder.
- Render sets `PORT` itself. Do not set it.
- `HOST` must be `0.0.0.0` on a hosting platform. The local default `127.0.0.1` only accepts connections from the same machine.
- Set `NODE_ENV=production` and provide a unique, cryptographically random `JWT_SECRET` of at least 32 bytes. The server refuses to start if the secret is missing or too short. The build command installs dev dependencies, so the build still works with this value.
- For a same-origin deployment, CORS is not needed. If the browser app uses a different origin, set `CLIENT_ORIGIN` to the exact origin or a comma-separated allow-list of exact origins.
- Render's free service sleeps after about 15 minutes without traffic. The next request can take up to a minute to wake it.
- The default auth limit is 10 register/login attempts per 15 minutes per client IP; public mock requests are limited to 120 per minute per client IP. Set `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX`, `MOCK_RATE_LIMIT_WINDOW_MS`, and `MOCK_RATE_LIMIT_MAX` to tune these limits. Configure `TRUST_PROXY` to the actual trusted proxy hop count when deployed behind a proxy; otherwise clients may share a rate-limit key. The in-memory limiter is per server process; use a shared store if deploying multiple instances.
- Request logs expire after 30 days by default (`LOG_RETENTION_DAYS`). MongoDB TTL cleanup is asynchronous, so retention is approximate rather than an immediate deletion deadline.

## Try the demo

With the seed data and the API running on port 5000:

```bash
curl http://127.0.0.1:5000/mock/demokey123456789/users
```

```json
[{"id":1,"name":"Ada Lovelace","email":"ada@example.com"},{"id":2,"name":"Grace Hopper","email":"grace@example.com"}]
```

```bash
curl -X POST http://127.0.0.1:5000/mock/demokey123456789/orders -H "Content-Type: application/json" -d '{"itemId":101}'
```

Returns `201` with `{"id":9001,"status":"created","total":123.5}`.

Then open the web app, log in as `demo@mockforge.dev`, open **Demo Shop API** and click **Request logs**. Both calls are listed with method, path, status and time in ms.

## API reference

All `/api` endpoints return JSON and need `Authorization: Bearer <token>`, except register and login.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Readiness check (no login); `200` when MongoDB is connected, `503` otherwise |
| POST | `/api/auth/register` | Create an account. Body: `name`, `email`, `password`. Returns `token`, `user` |
| POST | `/api/auth/login` | Log in. Body: `email`, `password`. Returns `token`, `user` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/projects` | My projects, with endpoint counts |
| POST | `/api/projects` | Create a project. Body: `name`, `description` (optional). Returns the project with its `publicKey` |
| GET | `/api/projects/:id` | One project, with endpoint count |
| PATCH | `/api/projects/:id` | Update name/description |
| DELETE | `/api/projects/:id` | Delete the project, its endpoints and logs |
| GET | `/api/projects/:id/endpoints` | List endpoints of the project |
| POST | `/api/projects/:id/endpoints` | Create an endpoint. Body: `method`, `path`, `statusCode` (optional), `responseBody` (optional) |
| PATCH | `/api/endpoints/:id` | Update any endpoint field |
| DELETE | `/api/endpoints/:id` | Delete an endpoint |
| GET | `/api/projects/:id/logs` | Last 50 request logs, newest first |
| DELETE | `/api/projects/:id/logs` | Clear all logs of the project |
| ANY | `/mock/:publicKey/*` | Public mock route (no login). Returns the matched endpoint's status and JSON body, or JSON `404` |

Error responses look like `{ "error": "message" }`. Validation errors also include `details`: `[{ "field": "path", "message": "..." }]`.

## Screenshots

Dashboard:

![Dashboard](docs/screenshots/dashboard.png)

Project page with the public URL, curl example and endpoints:

![Project page](docs/screenshots/project.png)

Request logs after calling the mock URL:

![Request logs](docs/screenshots/logs.png)

## Known limitations

- **Exact path match only.** Mock paths do not support parameters (`/users/:id`) or wildcards. `GET /users/1` only matches an endpoint whose path is exactly `/users/1`.
- **Request details are not saved.** Logs store method, path, status and time only, not request headers or body.
- **Logs are capped at 50 in the list.** Rows expire after the configured retention period; MongoDB TTL cleanup is asynchronous.
- **Manual refresh on the logs page.** There is no live auto-refresh.
- **No teams.** Only the project owner can see or change a project. The public mock URL is shared with anyone who needs it.
- **The public key cannot be rotated.** Create a new project if a key leaks.
- **Token in localStorage.** Simple, but an httpOnly cookie is safer for production.
- **No password reset or email verification.**
- **Small scale only.** No pagination, and log counting is done in the browser on the loaded 50 rows.
- **Rate limits are per process.** Multiple server instances need a shared rate-limit store for consistent global limits.
- **Bundler workaround.** `client/package.json` uses `@rollup/wasm-node` through an npm `overrides` entry, because the Windows Application Control policy on the development PC blocked Rollup's native `.node` binary. The WebAssembly build works the same but is a little slower. Remove the override if the native binary runs on your machine.

## AI development experience (Code0)

I used the Code0 agent inside VS Code (connected to Copilot) while working on MockForge. Below are the real sessions I ran, including what they did and what stayed open.

### Session 1: Production hardening

**What I asked:** Make MockForge production-ready. Harden authentication and configuration, limit public request abuse and log growth, fix the logs page when fetching logs fails, and complete the deployment documentation.

**What happened:** The agent made the changes, then a security reviewer helper checked them. The reviewer found two gaps. The server accepted a weak JWT secret if it was only non-empty, and behind Render's proxy the rate limiter could treat all clients as one IP. The agent fixed both: the JWT secret must now be at least 32 bytes, and `TRUST_PROXY` sets the trusted proxy hop count.

The agent also added Helmet security headers, exact-origin CORS, configurable auth and mock rate limits, and log expiry (30 days by default). On the logs page, project details now stay visible when loading logs fails. It updated the README and added tests for these changes.

**Result:** `npm test` passed all 46 tests and `npm run build` succeeded. The agent also reported two critical dependency vulnerabilities from `npm install --prefix server`. It did not have their details, so it could not say they were safe to deploy. That audit is still open, and the app is not deployed yet.
