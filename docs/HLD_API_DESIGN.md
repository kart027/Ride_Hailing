# High-Level Design: API Design

## 1. Overview

The API follows RESTful principles, using JSON for data exchange. All endpoints are prefixed with `/v1`.

- **Base URL**: `http://localhost:3000/v1`
- **Authentication**: Bearer Token (JWT) required for protected routes.

## 2. Authentication Module (`/auth`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| `POST` | `/register` | Register a new user (Rider) | No |
| `POST` | `/register-driver` | Register a new driver | No |
| `POST` | `/login` | Authenticate user and get token | No |
| `GET` | `/me` | Get current user's profile | Yes |

### Example Request (`POST /login`)
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```

## 3. Ride Module (`/rides`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| `POST` | `/` | Request a new ride (Rider only) | Yes |
| `GET` | `/{id}` | Get ride details | Yes |
| `GET` | `/rider/active` | Get current active ride for rider | Yes |
| `PATCH` | `/{id}/cancel` | Cancel a pending/assigned ride | Yes |

### Example Request (`POST /`)
```json
{
  "pickupLat": 37.7749,
  "pickupLng": -122.4194,
  "pickupAddress": "123 Market St",
  "destinationLat": 37.7849,
  "destinationLng": -122.4094,
  "destinationAddress": "456 Mission St",
  "tier": "ECONOMY"
}
```

## 4. Driver Module (`/drivers`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| `GET` | `/me/status` | Get current driver status | Yes (Driver) |
| `PATCH` | `/me/status` | Update status (ONLINE/OFFLINE) | Yes (Driver) |
| `PATCH` | `/rides/{id}/accept` | Accept a ride request | Yes (Driver) |
| `PATCH` | `/rides/{id}/start` | Start the trip | Yes (Driver) |
| `PATCH` | `/rides/{id}/complete` | Complete the trip | Yes (Driver) |

## 5. Trip Module (`/trips`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| `GET` | `/{id}` | Get trip details (receipt) | Yes |
| `GET` | `/history` | Get trip history (paginated) | Yes |

## 6. Payment Module (`/payments`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| `GET` | `/{rideId}/status` | Check payment status | Yes |
| `POST` | `/process` | Process a payment (Simulated) | Yes |

## 7. Error Handling

Standard HTTP status codes are used:
- `200`: Success
- `201`: Created
- `400`: Bad Request (Validation failed)
- `401`: Unauthorized (Invalid/Missing Token)
- `403`: Forbidden (Wrong Role)
- `404`: Not Found
- `429`: Too Many Requests
- `500`: Internal Server Error

Error Response Body:
```json
{
  "status": "error",
  "message": "Description of error"
}
```
