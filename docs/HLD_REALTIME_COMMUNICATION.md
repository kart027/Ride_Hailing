# High-Level Design: Real-Time Communication

## 1. Overview

Real-time features are powered by a native WebSocket implementation. Crucial for live tracking, ride assignments, and status updates.

- **Endpoint**: `ws://localhost:3000`
- **Authentication**: JWT sent via query parameter `?token=eyJ...`

## 2. Event Strategy

Messages are JSON objects with a `type` and `payload`.

### 2.1. Client -> Server Events

| Event Type | Payload | Description |
|------------|---------|-------------|
| `LOCATION_UPDATE` | `{ lat: number, lng: number }` | Driver sending live coordinates |
| `JOIN_ROOM` | `{ rideId: string }` | (Optional) Explicit room joining if needed |

### 2.2. Server -> Client Events

| Event Type | Payload | Recipient | Description |
|------------|---------|-----------|-------------|
| `RIDE_REQUEST` | `{ rideId: string, pickup: { lat, lng, addr }, fare }` | Drivers | Broadcast to available drivers nearby |
| `RIDE_ASSIGNED` | `{ rideId, driver: { name, plate }, vehicle }` | Rider | Notification that a driver accepted |
| `DRIVER_LOCATION` | `{ lat, lng, heading }` | Rider | Live update of assigned driver's position |
| `RIDE_STATUS_UPDATE` | `{ rideId, status }` | Rider & Driver | Status change (ARRIVED, STARTED, COMPLETED) |
| `RIDE_CANCELLED` | `{ rideId, reason }` | Rider/Driver | Notification of cancellation |
| `NO_DRIVERS_FOUND` | `{ rideId }` | Rider | If no driver accepts within timeout |

## 3. Location Tracking Architecture

1. **Ingestion**: Drivers emit `LOCATION_UPDATE` every 5-10 seconds.
2. **Processing**: 
    - Server verifies active session.
    - Updates Driver's last known location in Redis (Geospatial index).
    - If driver is on a Trip (`IN_PROGRESS` or `ASSIGNED`), relays location to the specific Rider via WebSocket.
3. **Persistence**: A background worker periodically batch updates the PostgreSQL `drivers` table to reduce write load.

## 4. Ride Dispatching (Broadcast)

1. **Trigger**: New Ride with status `PENDING`.
2. **Search**: Query Redis `GEOSEARCH` for drivers within X km with status `AVAILABLE`.
3. **Broadcast**: Iterate through candidates and send `RIDE_REQUEST` WebSocket message.
4. **Acceptance**: First come, first served. The first driver to call `PATCH /rides/{id}/accept` wins the lock. Others receive an error or a `RIDE_TAKEN` event (optional).

## 5. Resilience
- **Reconnection**: Clients implement exponential backoff reconnection logic.
- **State Recovery**: Upon reconnection, clients fetch `GET /rides/active` to restore UI state.
