# High-Level Design (HLD) - Ride-Hailing System

## 1. System Overview

The ride-hailing system is designed as a scalable, multi-tenant, multi-region platform that connects riders with drivers in real-time. The system handles driver-rider matching, dynamic pricing, trip management, and payments while maintaining strict latency requirements.

## 2. Architecture

### 2.1 System Architecture Diagram

```mermaid
graph TB
    subgraph Clients
        A[Rider Mobile/Web]
        B[Driver Mobile/Web]
    end
    
    subgraph "Load Balancer"
        LB[NGINX/ALB]
    end
    
    subgraph "Application Layer"
        API1[API Server 1]
        API2[API Server 2]
        API3[API Server N]
        WS[WebSocket Server]
    end
    
    subgraph "Caching Layer"
        Redis[(Redis Cluster)]
        RedisGeo[(Redis Geospatial)]
    end
    
    subgraph "Data Layer"
        DB[(PostgreSQL Primary)]
        DBR1[(PostgreSQL Replica 1)]
        DBR2[(PostgreSQL Replica 2)]
    end
    
    subgraph "Monitoring"
        NR[New Relic APM]
    end
    
    subgraph "External Services"
        PSP[Payment Service Provider]
    end
    
    A --> LB
    B --> LB
    LB --> API1
    LB --> API2
    LB --> API3
    LB --> WS
    
    API1 --> Redis
    API2 --> Redis
    API3 --> Redis
    
    API1 --> DB
    API2 --> DB
    API3 --> DB
    
    API1 --> RedisGeo
    API2 --> RedisGeo
    API3 --> RedisGeo
    
    DB --> DBR1
    DB --> DBR2
    
    API1 --> PSP
    
    API1 -.-> NR
    API2 -.-> NR
    API3 -.-> NR
```

### 2.2 Component Responsibilities

#### API Servers
- Handle HTTP REST requests
- Authentication & authorization
- Request validation
- Business logic execution
- Stateless for horizontal scaling

#### WebSocket Server
- Real-time bi-directional communication
- Push notifications to clients
- Connection management
- Event broadcasting

#### Redis Cluster
- **Cache Layer**: Ride data, surge pricing, driver assignments
- **Geospatial Index**: Driver location storage and proximity queries
- **Pub/Sub**: Real-time event distribution
- **Session Storage**: JWT token blacklist

#### PostgreSQL
- **Primary**: All write operations
- **Replicas**: Read operations (ride status, trip history)
- **ACID Transactions**: Critical operations (driver assignment, payments)

#### New Relic APM
- Application performance monitoring
- Custom metrics tracking
- Error tracking and alerting
- Database query analysis

## 3. System Flow

### 3.1 Ride Request Flow

```mermaid
sequenceDiagram
    participant R as Rider
    participant API as API Server
    participant Cache as Redis
    participant Match as Matching Service
    participant DB as PostgreSQL
    participant D as Driver
    participant WS as WebSocket
    
    R->>API: POST /v1/rides
    API->>API: Validate request
    API->>Cache: Get surge multiplier
    API->>API: Calculate estimated fare
    API->>DB: Create ride record (PENDING)
    API->>R: Return ride ID
    
    API->>Match: Find available driver
    Match->>Cache: GEORADIUS (pickup, 5km)
    Match->>DB: Filter by tier & status
    Match->>Cache: Lock selected driver
    Match->>DB: Update ride (ASSIGNED) + driver (ON_TRIP)
    
    Match->>WS: Notify rider (driver assigned)
    Match->>WS: Notify driver (new ride request)
    WS->>R: Real-time update
    WS->>D: Real-time update
```

### 3.2 Location Update Flow

```mermaid
sequenceDiagram
    participant D as Driver
    participant API as API Server
    participant Cache as Redis
    participant DB as PostgreSQL
    
    D->>API: POST /v1/drivers/:id/location (lat, lng)
    API->>Cache: GEOADD drivers:locations
    API->>DB: Update driver location + timestamp
    API->>D: 200 OK
    
    Note over D,API: Repeats every 1-2 seconds
```

### 3.3 Trip Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: Rider creates ride
    PENDING --> ASSIGNED: Driver matched
    PENDING --> TIMEOUT: No driver found
    ASSIGNED --> IN_PROGRESS: Driver starts trip
    ASSIGNED --> CANCELLED: Rider/Driver cancels
    IN_PROGRESS --> COMPLETED: Driver ends trip
    COMPLETED --> [*]: Payment processed
    TIMEOUT --> [*]
    CANCELLED --> [*]
```

## 4. Scalability Strategy

### 4.1 Horizontal Scaling
- **API Servers**: Stateless, auto-scale based on CPU/memory
- **Redis Cluster**: Sharded by key (driver locations, ride data)
- **Database Read Replicas**: Distribute read load
- **Load Balancer**: Distribute traffic evenly

### 4.2 Data Partitioning
- **By Region**: Each region has dedicated database and Redis instance
- **By Tenant**: Multi-tenant data isolated by tenant ID
- **By Time**: Archive old trips/rides to separate tables

### 4.3 Caching Strategy
| Data Type | TTL | Storage |
|-----------|-----|---------|
| Driver Locations | 5 min | Redis Geospatial |
| Surge Pricing | 1 min | Redis Hash |
| Ride Status | 10 sec | Redis String |
| Driver Profile | 5 min | Redis Hash |
| JWT Sessions | 7 days | Redis Set |

### 4.4 Rate Limiting
| Endpoint | Limit | Window |
|----------|-------|--------|
| General APIs | 100 req/min | Per user |
| Location Updates | 10 req/sec | Per driver |
| Ride Creation | 5 req/min | Per rider |

## 5. Multi-Region Architecture

```mermaid
graph TB
    subgraph "Region: US-East"
        API_US[API Servers]
        DB_US[(PostgreSQL)]
        Redis_US[(Redis)]
    end
    
    subgraph "Region: EU-West"
        API_EU[API Servers]
        DB_EU[(PostgreSQL)]
        Redis_EU[(Redis)]
    end
    
    subgraph "Region: AP-South"
        API_AP[API Servers]
        DB_AP[(PostgreSQL)]
        Redis_AP[(Redis)]
    end
    
    subgraph "Global Services"
        DNS[Global DNS/CDN]
        Monitor[Central Monitoring]
    end
    
    DNS --> API_US
    DNS --> API_EU
    DNS --> API_AP
    
    API_US -.Async Replication.-> DB_EU
    API_US -.Async Replication.-> DB_AP
    
    Monitor --> API_US
    Monitor --> API_EU
    Monitor --> API_AP
```

**Strategy:**
- Write operations are region-local (no cross-region blocking)
- Async replication for data backup (not for real-time reads)
- Riders/Drivers routed to nearest region via GeoDNS
- Each region operates independently

## 6. Performance Targets

| Metric | Target | Current |
|--------|--------|---------|
| Driver Matching (p95) | < 1s | 500-800ms |
| API Response (p99) | < 500ms | 200-400ms |
| Location Update Throughput | 200k/sec | Scalable |
| Ride Requests | 10k/min | Scalable |
| Database Queries (p95) | < 100ms | 50-80ms |
| Cache Hit Rate | > 80% | 85-90% |

## 7. Reliability & Fault Tolerance

### 7.1 Database
- **Primary-Replica Setup**: Automatic failover
- **Connection Pooling**: Max 100 connections
- **Backups**: Daily automated backups, 30-day retention

### 7.2 Redis
- **Cluster Mode**: 3 master + 3 replica nodes
- **Persistence**: RDB snapshots every 5 minutes
- **Failover**: Automatic with Sentinel

### 7.3 API Servers
- **Health Checks**: /health endpoint every 10s
- **Circuit Breakers**: Prevent cascading failures
- **Graceful Shutdown**: Drain connections before exit

### 7.4 Retry & Idempotency
- **Idempotency Keys**: For ride creation, payments
- **Automatic Retries**: 3 retries with exponential backoff
- **Dead Letter Queue**: For failed async operations

## 8. Security

### 8.1 Authentication & Authorization
- **JWT Tokens**: 7-day expiry
- **Role-Based Access**: RIDER, DRIVER, ADMIN
- **Token Refresh**: Automatic renewal before expiry

### 8.2 Data Protection
- **Password Hashing**: bcrypt with 10 rounds
- **HTTPS Only**: TLS 1.3
- **Input Validation**: Zod schemas on all endpoints

### 8.3 API Security
- **Rate Limiting**: Per-user and per-IP
- **CORS**: Whitelist allowed origins
- **SQL Injection Protection**: Prisma ORM

## 9. Monitoring & Observability

### 9.1 Metrics
- **Application Metrics**: Request count, latency, error rate
- **Business Metrics**: Rides/min, matching success rate, avg fare
- **Infrastructure Metrics**: CPU, memory, disk I/O
- **Custom Metrics**: Matching latency, surge multiplier distribution

### 9.2 Logging
- **Structured Logging**: JSON format
- **Log Levels**: ERROR, WARN, INFO, DEBUG
- **Centralized**: Aggregate to New Relic or ELK

### 9.3 Alerting
- **Latency Alerts**: p95 > 1s
- **Error Rate Alerts**: > 1%
- **Database Slow Queries**: > 500ms
- **Cache Miss Rate**: < 70%

## 10. Technology Choices

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| Backend | Node.js + TypeScript | Non-blocking I/O, async operations |
| Database | PostgreSQL | ACID, complex queries, geospatial |
| Cache | Redis | Geospatial queries, high throughput |
| ORM | Prisma | Type-safe, migration support |
| Real-time | WebSocket | Bi-directional, low latency |
| Frontend | React | Component-based, large ecosystem |
| Monitoring | New Relic | APM, custom metrics, alerting |
| Load Balancer | NGINX/ALB | Battle-tested, auto-scaling |

## 11. Future Enhancements

1. **Message Queue**: RabbitMQ/SQS for async processing
2. **GraphQL**: For flexible client queries
3. **gRPC**: For inter-service communication
4. **Kubernetes**: Container orchestration
5. **Service Mesh**: Istio for traffic management
6. **Event Sourcing**: For audit trail and replay
7. **CQRS**: Separate read/write models

## 12. Deployment Strategy

### 12.1 CI/CD Pipeline
```mermaid
graph LR
    A[Code Push] --> B[Run Tests]
    B --> C[Build Docker Image]
    C --> D[Push to Registry]
    D --> E[Deploy to Staging]
    E --> F[Integration Tests]
    F --> G[Deploy to Production]
    G --> H[Health Check]
    H --> I[Monitor]
```

### 12.2 Zero-Downtime Deployment
- **Blue-Green Deployment**: Swap old/new versions
- **Rolling Updates**: Gradual instance replacement
- **Database Migrations**: Backward-compatible changes first

---

**Document Version**: 1.0  
**Last Updated**: 2026-01-15  
**Author**: System Architecture Team
