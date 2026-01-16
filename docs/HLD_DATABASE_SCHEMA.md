# High-Level Design: Database Schema

## 1. Overview

The database uses PostgreSQL managed via Sequelize ORM. The schema centers around the core entities: Users, Drivers, Rides, and Trips.

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    Users ||--o{ Drivers : "1:0..1 (Role=Driver)"
    Users ||--o{ Rides : "1:N (Rider)"
    Drivers ||--o{ Rides : "1:N (Driver)"
    Drivers ||--o{ Trips : "1:N"
    Rides ||--|| Trips : "1:1"
    Trips ||--o| Payments : "1:0..1"

    Users {
        uuid id PK
        string email
        string phone
        string name
        enum role "RIDER, DRIVER, ADMIN"
        string password_hash
    }

    Drivers {
        uuid id PK
        uuid user_id FK
        enum status "AVAILABLE, ON_TRIP, OFFLINE"
        enum vehicle_tier "ECONOMY, PREMIUM, LUXURY"
        string vehicle_number
        float rating
        float current_location_lat
        float current_location_lng
    }

    Rides {
        uuid id PK
        uuid rider_id FK
        uuid driver_id FK "nullable"
        string pickup_address
        float pickup_lat
        float pickup_lng
        string destination_address
        float destination_lat
        float destination_lng
        float estimated_fare
        enum status "PENDING, ASSIGNED, IN_PROGRESS, COMPLETED, CANCELLED"
    }

    Trips {
        uuid id PK
        uuid ride_id FK
        uuid driver_id FK
        timestamp started_at
        timestamp ended_at
        float distance_km
        float total_fare
    }
```

## 3. Schema Definitions

### 3.1. Users Table (`users`)
Stores all system users (Riders, Drivers, Admins).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, Defaults UUIDV4 | Unique Identifier |
| `email` | VARCHAR | UNIQUE, NOT NULL | User email address |
| `phone` | VARCHAR | UNIQUE, NOT NULL | User phone number |
| `name` | VARCHAR | NOT NULL | Full name |
| `role` | ENUM | NOT NULL | 'RIDER', 'DRIVER', 'ADMIN' |
| `password_hash` | VARCHAR | NOT NULL | Bcrypt hashed password |
| `created_at` | TIMESTAMPTZ | | |
| `updated_at` | TIMESTAMPTZ | | |

### 3.2. Drivers Table (`drivers`)
Extended profile information for users who are drivers.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK, Defaults UUIDV4 | Unique Driver ID |
| `user_id` | UUID | FK -> Users | Link to User record |
| `vehicle_tier` | ENUM | NOT NULL | 'ECONOMY', 'PREMIUM', 'LUXURY' |
| `vehicle_number` | VARCHAR | NOT NULL | License plate |
| `vehicle_model` | VARCHAR | NOT NULL | specific car model |
| `license_number`| VARCHAR | NOT NULL | Driver's license ID |
| `status` | ENUM | DEFAULT 'OFFLINE' | Process status |
| `rating` | FLOAT | DEFAULT 5.0 | Aggregate driver rating |
| `current_location_lat` | FLOAT | NULLABLE | Last known latitude |
| `current_location_lng` | FLOAT | NULLABLE | Last known longitude |

### 3.3. Rides Table (`rides`)
Represents a ride request and its lifecycle.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK | Unique Ride Request ID |
| `rider_id` | UUID | FK -> Users | The customer |
| `driver_id` | UUID | FK -> Drivers | Assigned driver (Null initially) |
| `pickup_lat/lng` | FLOAT | NOT NULL | Coordinates |
| `dest_lat/lng` | FLOAT | NOT NULL | Coordinates |
| `status` | ENUM | DEFAULT 'PENDING' | Lifecycle state |
| `estimated_fare` | FLOAT | | Upfront pricing estimate |
| `surge_multiplier`| FLOAT | DEFAULT 1.0 | Demand pricing factor |

### 3.4. Trips Table (`trips`)
Represents the actual execution of a ride (Movement from A to B).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK | Unique Trip ID |
| `ride_id` | UUID | FK -> Rides | Associated request |
| `driver_id` | UUID | FK -> Drivers | |
| `started_at` | TIMESTAMPTZ | NOT NULL | Actual start time |
| `ended_at` | TIMESTAMPTZ | NULLABLE | Actual end time |
| `distance_km` | FLOAT | | Calculated actual distance |
| `total_fare` | FLOAT | | Final calculated fare |

### 3.5. Payments Table (`payments`) (Conceptual)
Handles transaction records.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| `id` | UUID | PK | |
| `ride_id` | UUID | FK -> Rides | |
| `amount` | FLOAT | NOT NULL | |
| `status` | ENUM | NOT NULL | 'PENDING', 'COMPLETED', 'FAILED' |
| `method` | VARCHAR | | 'CARD', 'CASH', 'WALLET' |

## 4. Scaling Considerations
- **Partitioning**: Future partition of `rides` and `trips` by `created_at` (Range Partitioning) for historical data management.
- **Indexing**: 
  - Spatial indexing (PostGIS) or Redis Geo for efficient location queries.
  - Common lookups indexed: `rider_id`, `driver_id`, `status`.
