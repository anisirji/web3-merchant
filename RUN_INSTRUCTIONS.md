# Simple Run Instructions

## 1. Start Database (Docker)

```bash
# Start PostgreSQL only
docker-compose -f docker-compose.db.yml up -d
```

## 2. Run Backend

Open a new terminal:

```bash
cd backend

# First time setup
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed

# Run backend
npm run start:dev
```

Backend will run on: http://localhost:3000

## 3. Run Frontend (Optional)

Open another terminal:

```bash
cd frontend

# First time setup - use simple package.json
cp package.simple.json package.json
npm install

# Run frontend
npm run dev
```

Frontend will run on: http://localhost:3001

## Test the API

```bash
# Test catalog endpoint
curl http://localhost:3000/api/catalog \
  -H "X-API-Key: mk_test_1234567890abcdef"
```

## Access Points

- **API**: http://localhost:3000/api
- **Swagger Docs**: http://localhost:3000/api-docs
- **Frontend**: http://localhost:3001 (if running)
- **Database**: localhost:5432 (postgres/password)

## Stop Everything

```bash
# Stop database
docker-compose -f docker-compose.db.yml down

# Stop backend: Press Ctrl+C in backend terminal
# Stop frontend: Press Ctrl+C in frontend terminal
```

## Reset Database

```bash
# If you need to reset the database
docker-compose -f docker-compose.db.yml down -v
docker-compose -f docker-compose.db.yml up -d
cd backend
npm run prisma:migrate
npm run prisma:seed
```