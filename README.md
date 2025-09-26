## evCommerce

TypeScript/Express e-commerce API using Drizzle ORM (PostgreSQL), JWT auth, and Stripe. Includes Docker setup for app and database.

### Features
- Express + TypeScript with security middlewares (`helmet`, `cors`, `morgan`)
- Drizzle ORM with PostgreSQL and migration tooling
- JWT authentication (`/api/v1/auth`)
- Products, orders, admin, and payment routes
### Requirements
- Node.js 20+
- npm 10+
- PostgreSQL 16+ (for local, optional when using Docker)

### Environment Variables
Create a `.env` in the project root. Minimum recommended:

```
# App
PORT=3000
JWT_SECRET=replace_me
JWT_EXPIRES_IN=1d

# Database (local machine)
DATABASE_URL=postgres://postgres:admin@localhost:4000/eveently

# Database (used inside Docker network)
DATABASE_URL_DOCKER=postgres://postgres:admin@evcommerce_db:5432/eveently

# Stripe
STRIPE_SECRET_KEY=sk_test_xxx
```

Notes:
- `NODE_ENV` is set to `docker` by `docker-compose.yml` for the app container so the code uses `DATABASE_URL_DOCKER` automatically.
- Locally (without Docker), the app uses `DATABASE_URL`.

### Install
```
npm install
```


### Local Development (without Docker)
1. Ensure PostgreSQL is running and accessible from `DATABASE_URL`.
   - Example local DB (matching compose): `postgres://postgres:admin@localhost:4000/eveently`
2. Create `.env` as shown above.
3. Initialize the database schema (choose one):
   - `npm run db:push` (quickly sync schema)
4. Start the dev server:
   - `npm run dev`

The API will be available at `http://localhost:3000`.

### Run with Docker
1. Create `.env` in the project root (include both `DATABASE_URL` and `DATABASE_URL_DOCKER`).
2. Start containers:
   - `npm run docker:up`
   - This starts:
     - `app` at `http://localhost:3000`
3. Initialize schema :
     - `docker compose exec app npx drizzle-kit push`



