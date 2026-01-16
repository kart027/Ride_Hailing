# Ride-Hailing System 🚗

A scalable, multi-tenant, multi-region ride-hailing platform built with Node.js, TypeScript, PostgreSQL, Redis, and React. Designed to handle 100k drivers, 10k ride requests per minute, and 200k location updates per second.

## 🌟 Features

### Backend
- **Real-time Driver Matching**: Sub-1-second driver assignment using Redis geospatial indexing
- **Dynamic Surge Pricing**: Demand-based pricing with 1-minute cache TTL
- **Trip Lifecycle Management**: Complete ride flow from request to payment
- **Payment Integration**: Mock PSP with idempotency support
- **WebSocket Real-time Updates**: Live notifications for riders and drivers
- **Comprehensive Monitoring**: New Relic APM integration
- **High Performance**: Redis caching, database indexing, connection pooling
- **Concurrency Control**: Transaction-based operations, optimistic locking
- **API Security**: JWT authentication, rate limiting, input validation

### Frontend
- **Rider Dashboard**: Interactive map, ride requests, real-time status updates
- **Driver Dashboard**: Online/offline toggle, ride acceptance, automatic location tracking
- **Real-time Notifications**: WebSocket-based live updates
- **Premium UI**: Glassmorphism, gradients, smooth animations
- **Responsive Design**: Mobile and desktop optimized

## 🏗️ Architecture

### Tech Stack
- **Backend**: Node.js + TypeScript + Express
- **Database**: PostgreSQL (transactional data)
- **Cache**: Redis (driver locations, surge pricing)
- **Frontend**: React + TypeScript + Vite
- **Maps**: Leaflet + React-Leaflet
- **State Management**: Zustand
- **Monitoring**: New Relic APM

### Key Components
```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│   Frontend  │◄────►│   Backend    │◄────►│  PostgreSQL │
│   (React)   │      │  (Express)   │      │             │
└─────────────┘      └──────────────┘      └─────────────┘
                            │
                            ▼
                     ┌──────────────┐
                     │    Redis     │
                     │ (Geospatial) │
                     └──────────────┘
```

### Database Schema
- **Users**: Riders and drivers authentication
- **Drivers**: Driver profiles, vehicle info, location, status
- **Rides**: Ride requests and assignments
- **Trips**: Active trip details with fare calculation
- **Payments**: Payment records with PSP integration
- **SurgePricing**: Historical surge data
- **Notifications**: Notification log

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm
- PostgreSQL 14+
- Redis 6+
- New Relic account (optional, for monitoring)

### Installation

1. **Clone the repository**
```bash
cd /Users/kartikgamot/Desktop/Projects/ride-haling
```

2. **Setup Backend**
```bash
# Copy environment file
cp .env.example .env

# Install dependencies
npm install

# Configure environment variables
# Edit .env and update:
# - DATABASE_URL (PostgreSQL connection string)
# - REDIS_HOST, REDIS_PORT
# - JWT_SECRET
# - NEW_RELIC_LICENSE_KEY (optional)

# Run database migrations
npm run db:migrate

# Start backend server
npm run dev
```

Backend will run on `http://localhost:3000`

3. **Setup Frontend**
```bash
cd frontend

# Install dependencies
npm install

# Start frontend dev server
npm run dev
```

Frontend will run on `http://localhost:5173`

### Database Setup

**Option 1: Local PostgreSQL**
```bash
# Create database
createdb ridehailing

# Update DATABASE_URL in .env
DATABASE_URL="postgresql://user:password@localhost:5432/ridehailing?schema=public"
```

**Option 2: Docker PostgreSQL**
```bash
docker run --name ridehailing-postgres \
  -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=ridehailing \
  -p 5432:5432 \
  -d postgres:14
```

### Redis Setup

**Option 1: Local Redis**
```bash
redis-server
```

**Option 2: Docker Redis**
```bash
docker run --name ridehailing-redis \
  -p 6379:6379 \
  -d redis:7
```

## 📡 API Documentation

### Authentication
```bash
# Register Rider
POST /v1/auth/register
{
  "email": "rider@example.com",
  "phone": "1234567890",
  "name": "John Doe",
  "password": "password123",
  "role": "RIDER"
}

# Register Driver
POST /v1/auth/register-driver
{
  "email": "driver@example.com",
  "phone": "9876543210",
  "name": "Jane Driver",
  "password": "password123",
  "vehicleTier": "ECONOMY",
  "vehicleNumber": "DL01AB1234",
  "vehicleModel": "Honda City",
  "licenseNumber": "DL1234567890"
}

# Login
POST /v1/auth/login
{
  "email": "rider@example.com",
  "password": "password123"
}
```

### Rides (Rider)
```bash
# Create Ride
POST /v1/rides
Authorization: Bearer <token>
Idempotency-Key: <unique-key>
{
  "pickupLat": 28.6139,
  "pickupLng": 77.2090,
  "pickupAddress": "Connaught Place",
  "destinationLat": 28.5562,
  "destinationLng": 77.1000,
  "destinationAddress": "Gurugram",
  "tier": "ECONOMY"
}

# Get Ride Status
GET /v1/rides/:id
Authorization: Bearer <token>

# Cancel Ride
PATCH /v1/rides/:id/cancel
Authorization: Bearer <token>
```

### Driver APIs
```bash
# Update Location (10/sec limit)
POST /v1/drivers/:id/location
Authorization: Bearer <token>
{
  "latitude": 28.6139,
  "longitude": 77.2090
}

# Accept Ride
POST /v1/drivers/:id/accept
Authorization: Bearer <token>
{
  "rideId": "<ride-id>"
}

# Update Status
PATCH /v1/drivers/:id/status
Authorization: Bearer <token>
{
  "status": "AVAILABLE"
}
```

### Trip Management
```bash
# Start Trip
POST /v1/trips/start
Authorization: Bearer <token>
{
  "rideId": "<ride-id>"
}

# End Trip
POST /v1/trips/:id/end
Authorization: Bearer <token>
{
  "endLat": 28.5562,
  "endLng": 77.1000
}
```

### Payments
```bash
# Create Payment
POST /v1/payments
Authorization: Bearer <token>
Idempotency-Key: <unique-key>
{
  "rideId": "<ride-id>",
  "paymentMethod": "card"
}
```

## 🔍 Performance & Scalability

### Optimizations Implemented
1. **Redis Geospatial Indexing**: O(log N) driver lookups
2. **Database Indexes**: On status, location, timestamps
3. **Connection Pooling**: Efficient database connections
4. **Caching Strategy**: 
   - Ride data: 10s TTL
   - Surge pricing: 60s TTL
   - Driver locations: 5min TTL

### Monitoring (New Relic)
- API latency tracking
- Database query performance
- Custom metrics for matching algorithm
- Error rate monitoring
- Alerting for slow queries (>500ms)

## 🧪 Testing

### Manual Testing Flow

**Rider Flow:**
1. Register/Login as rider
2. Create ride request with pickup/destination
3. View real-time driver assignment
4. Track rider on map
5. Receive trip completion notification
6. View fare breakdown

**Driver Flow:**
1. Register/Login as driver
2. Go online (auto location tracking starts)
3. Receive ride request notification
4. Accept ride
5. Start trip
6. End trip (fare auto-calculated)
7. View earnings

## 📊 New Relic Setup

1. **Create Account**: https://newrelic.com (100GB free tier)

2. **Get License Key**: Account Settings → API Keys

3. **Update .env**:
```env
NEW_RELIC_LICENSE_KEY=your-license-key-here
NEW_RELIC_APP_NAME=ride-hailing-system
```

4. **View Dashboards**:
   - APM → Service Maps
   - Dashboards → Custom Metrics
   - Alerts & AI → Alert Policies

5. **Custom Metrics Tracked**:
   - `Custom/Matching/LatencyMs`
   - `Custom/API/CreateRide/LatencyMs`
   - `Custom/API/UpdateLocation/LatencyMs`
   - `Custom/API/EndTrip/LatencyMs`

## 🔐 Security Features

- JWT authentication with 7-day expiry
- Password hashing with bcrypt (10 rounds)
- Input validation using Zod schemas
- Rate limiting per endpoint
- Idempotency for critical operations
- SQL injection protection (Sequelize ORM)
- CORS configuration

## 📁 Project Structure

```
ride-haling/
├── backend/
│   ├── src/
│   │   ├── config/          # Configuration files
│   │   ├── controllers/     # API controllers
│   │   ├── middleware/      # Express middleware
│   │   ├── routes/          # API routes
│   │   ├── services/        # Business logic
│   │   ├── validators/      # Request validation
│   │   └── index.ts         # App entry point
│
│   ├── .env.example         # Environment template
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── pages/           # React pages
│   │   ├── services/        # API & WebSocket
│   │   ├── store/           # Zustand stores
│   │   ├── styles/          # CSS files
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
└── README.md
```
