# High-Level Design: System Architecture

## 1. Introduction

This document outlines the high-level architecture of the Ride-Hailing platform. The system is designed to be scalable, real-time, and robust, supporting riders, drivers, and administrative operations.

## 2. Technology Stack

- **Backend**: Node.js with Express.js (TypeScript)
- **Frontend**: React.js with TypeScript
- **Database**: PostgreSQL with Sequelize ORM
- **Caching & Message Broker**: Redis
- **Real-time Communication**: WebSocket (Native `ws` library) with JWT authentication
- **Containerization**: Docker (assumed standard)

## 3. Architecture Diagrams

### 3.1. High-Level Overview

```mermaid
graph TD
    Client["Client Apps (Web/Mobile)"]
    LB["Load Balancer / Nginx"]
    API["Backend API (Node.js/Express)"]
    WS["WebSocket Server"]
    DB[("PostgreSQL")]
    Redis[("Redis Cache/PubSub")]
    
    Client -->|HTTP/REST| LB
    Client -->|WebSocket| LB
    LB --> API
    LB --> WS
    API --> DB
    API --> Redis
    WS --> Redis
    WS --> DB
```

## 4. Components Description

### 4.1. Frontend (Web Application)
- **Framework**: React.js
- **Responsibility**: User interface for Riders and Drivers.
- **Key Modules**:
    - **Auth**: Login/Register (JWT based).
    - **Rider Dashboard**: Book rides, view live location, trip history.
    - **Driver Dashboard**: Receive ride requests, navigation, earnings.
    - **Services**: `api.ts` (HTTP) and `websocket.ts` (Real-time).

### 4.2. Backend API
- **Framework**: Express.js
- **Responsibility**: Business logic, data persistence, and orchestration.
- **Key Modules**:
    - **Auth Service**: User authentication and authorization.
    - **Ride Service**: Ride matching, pricing, and lifecycle management.
    - **Driver Service**: Driver availability and status management.
    - **Trip Service**: Active trip tracking and fare calculation.
    - **Payment Service**: Payment processing (Integration placeholders).
- **Workers**:
    - **Location Worker**: Background processing of driver location updates to persist optimization.

### 4.3. Real-time Service (WebSocket)
- **Protocol**: WebSocket
- **Responsibility**: Instant communication between server and clients.
- **Use Cases**:
    - Driver location tracking updates to Rider.
    - Ride status updates (Requested, Assigned, Arrived, Started, Completed).
    - Broadcast of new ride requests to nearby drivers.

### 4.4. Database (PostgreSQL)
- **ORM**: Sequelize
- **Responsibility**: Persistent storage of relational data.
- **Key Tables**: `users`, `drivers`, `rides`, `trips`, `payments`.
- **Conventions**: UUID pkeys, snake_case columns.

### 4.5. Redis
- **Responsibility**: 
    - Caching active sessions/tokens (optional).
    - Managing geospatial data for "nearby drivers" (assumed or future).
    - Pub/Sub for syncing WebSocket messages across instances (scalable).

## 5. Data Flow

### 5.1. Ride Request Flow
1. **Rider** sends `POST /rides/request` with pickup/dropoff.
2. **Backend**:
    - Validates request.
    - Calculates estimated fare.
    - Creates `Ride` record with `PENDING` status.
    - **Redis/Geo**: Finds available drivers within radius.
    - **WebSocket**: Broadcasts `RIDE_REQUEST` event to candidate drivers.
3. **Driver** receives notification and accepts via `POST /rides/{id}/accept`.
4. **Backend**:
    - Handles race condition (lock/transaction).
    - Assigns driver to ride.
    - Updates `Ride` status to `ASSIGNED`.
    - **WebSocket**: Notifies Rider `RIDE_ASSIGNED` with driver details.

### 5.2. Location Tracking Flow
1. **Driver App** emits `LOCATION_UPDATE` via WebSocket periodically.
2. **WebSocket Server**:
    - Updates local state/Redis.
    - Broadcasts to assigned Rider (if on active trip).
    - Pushes to work queue for DB persistence (batch processing).

## 6. Scalability & Security
- **Scalability**: Stateless API allows horizontal scaling. Redis handles shared state.
- **Security**: 
    - JWT for API and WebSocket authentication.
    - Password hashing (bcrypt).
    - Rate limiting middleware.
    - CORS configuration.
