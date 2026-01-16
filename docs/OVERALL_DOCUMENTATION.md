# Ride-Hailing System: Overall Documentation

## 1. Project Overview

This is a scalable, multi-tenant ride-hailing platform (similar to Uber/Lyft) built with modern web technologies. It supports real-time driver matching, live location tracking, and a complete ride lifecycle from request to payment.

**Version**: 1.0.0
**Status**: Development

## 2. Documentation Maps

We have created detailed High-Level Design (HLD) documents for specific areas of the system:

- **[System Architecture](HLD_SYSTEM_ARCHITECTURE.md)**: High-level overview of components, tech stack, and data flow.
- **[Database Schema](HLD_DATABASE_SCHEMA.md)**: ER diagrams, table definitions, and relationships.
- **[API Design](HLD_API_DESIGN.md)**: REST API endpoints, request/response formats, and authentication.
- **[Real-Time Communication](HLD_REALTIME_COMMUNICATION.md)**: WebSocket events, location tracking strategies, and broadcast logic.

## 3. Technology Stack

| Component | Technology | Description |
|-----------|------------|-------------|
| **Backend** | Node.js / Express | TypeScript based, stateless API |
| **Frontend** | React / Vite | Modern UI/UX, fast builds |
| **Database** | PostgreSQL | Reliability and complex queries |
| **ORM** | Sequelize | Type-safe database interactions |
| **Cache/PubSub**| Redis | Speed, Geo-spatial queries, Message broker |
| **Real-time** | WebSocket (ws) | Low latency bi-directional communication |

## 4. Setup & Installation

### Prerequisites
- Node.js (v18+)
- PostgreSQL (v14+)
- Redis
- Docker (Optional but recommended)

### Quick Start

1.  **Clone & Install**
    ```bash
    git clone <repo-url>
    cd ride-hailing
    npm install
    cd frontend && npm install
    ```

2.  **Environment Configuration**
    Copy `.env.example` to `.env` in the root directory and update credentials:
    ```env
    DATABASE_URL=postgres://user:pass@localhost:5432/ridehailing
    REDIS_URL=redis://localhost:6379
    JWT_SECRET=supersecret
    ```

3.  **Database Migration**
    ```bash
    # Run Sequelize migrations
    npm run migrate
    ```

4.  **Run Development Servers**
    ```bash
    # Backend (Terminal 1)
    npm run dev

    # Frontend (Terminal 2)
    cd frontend
    npm run dev
    ```

## 5. Usage Guide

### Rider Flow
1.  Open the App as a Rider.
2.  Login specific to Riders (`/login`).
3.  Enter a destination to see the route and estimated fare.
4.  Click "Request Ride".
5.  Wait for a driver to be assigned (Real-time updates).
6.  Track driver arrival.
7.  Ride starts -> Ride ends -> Payment simulated.

### Driver Flow
1.  Open the App as a Driver.
2.  Login specific to Drivers.
3.  Toggle status to "ONLINE".
4.  Receive "Ride Request" popup when a rider matches.
5.  Accept the ride.
6.  Navigate to pickup -> "Start Trip".
7.  Drive to destination -> "Complete Trip".

## 6. Directory Structure

- `src/controllers`: Request handlers.
- `src/services`: Business logic (Ride matching, Pricing).
- `src/models`: Database definitions.
- `src/routes`: API route definitions.
- `frontend/src/pages`: UI Views (Auth, Map, Dashboard).

## 7. Future Roadmap

- **Microservices**: Split Auth, Trip, and Payment into separate services.
- **Kubernetes**: Helm charts for production deployment.
- **Mobile App**: React Native port for iOS/Android.
