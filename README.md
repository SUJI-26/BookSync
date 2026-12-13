
# BookSync

### Smart Appointment Scheduling & Automated Waitlist Management

BookSync is a full-stack, multi-tenant appointment management application designed to help service-based businesses manage bookings, staff availability, cancellations, and automated waitlists.

The application uses a transaction-based scheduling engine to prevent double bookings and automatically offer released appointment slots to eligible waitlisted customers.

## Live Demo

- Application: YOUR_RENDER_LIVE_URL
- Repository: https://github.com/SUJI-26/BookSync

## Problem Statement

Service-based businesses lose valuable appointment slots due to cancellations, scheduling conflicts, and inefficient manual waitlist management.

BookSync addresses these challenges through:

- Real-time appointment availability
- Transaction-based reservation management
- Automated waitlist recovery
- Role-based business workspaces
- Real-time notifications and operational analytics

## Core Features

### Customer Portal

- Secure registration and authentication
- Business and service discovery
- Staff and appointment slot selection
- Appointment booking, cancellation, and rescheduling
- Waitlist registration and withdrawal
- Time-limited appointment offers
- Notification center and profile management

### Business Admin Portal

- Business registration and management
- Service catalogue management
- Staff membership and profile management
- Appointment monitoring
- Business analytics and reporting
- Waitlist management
- Activity and audit history
- Operating hours and booking policies

### Staff Portal

- Assigned appointment management
- Weekly working schedules
- Recurring break configuration
- Leave and availability management
- Appointment completion and no-show tracking

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Routing | React Router |
| Server State | TanStack Query |
| Forms | React Hook Form |
| Visualization | Recharts |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcrypt, HttpOnly Cookies |
| Real-time Communication | Socket.IO |
| Validation | Zod |
| Testing | Vitest, Supertest |
| Deployment | Render |
| Version Control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Express REST API]
    A <--> C[Socket.IO Server]
    B --> D[Authentication and Authorization]
    D --> E[Business Logic Services]
    E --> F[Appointment Scheduling Engine]
    E --> G[Automated Waitlist Engine]
    E --> H[Notification Service]
    F --> I[(MongoDB Atlas)]
    G --> I
    H --> I
    I --> J[Notification Dispatcher]
    J --> C
    K[Offer Expiry Worker] --> G
```

## Engineering Highlights

### 1. Double Booking Prevention

Appointments are divided into fixed 15-minute reservation blocks.

MongoDB transactions, compound unique indexes, and per-business scheduling guards are used to protect booking operations against concurrent requests.

### 2. Automated Waitlist Recovery

When an eligible appointment is cancelled:

1. The waitlist engine identifies eligible customers.
2. Customers are evaluated in FIFO order.
3. A temporary reservation hold is created.
4. The selected customer receives a time-limited offer.
5. Accepting the offer converts the hold into a confirmed appointment.
6. Declined or expired offers trigger slot recovery.

### 3. Idempotent Booking Operations

Idempotency keys are used for booking and appointment lifecycle operations to reduce duplicate processing during request retries.

### 4. Multi-Tenant Authorization

Business memberships define access permissions.

- Customer: Own appointments and waitlist entries
- Business Administrator: Business management
- Staff: Assigned appointments and personal availability

Authorization is enforced on the backend.

### 5. Real-Time Notifications

Appointment and waitlist events create persistent notification records.

Socket.IO informs connected clients when notification data changes, while REST APIs provide notification history and recovery after disconnection.

## Database Design

The application includes 15 collection models:

- Users
- Sessions
- Businesses
- Memberships
- Services
- Staff Profiles
- Availability Exceptions
- Appointments
- Slot Reservations
- Waitlist Entries
- Appointment Offers
- Notifications
- Activity Logs
- Scheduling Guards
- Idempotency Keys

## Project Structure

```text
BookSync/
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   └── package.json
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── tests/
│   │   ├── utils/
│   │   └── validators/
│   ├── scripts/
│   └── package.json
├── docs/
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 24
- npm
- MongoDB replica set or MongoDB Atlas
- Git

### Clone Repository

```bash
git clone https://github.com/SUJI-26/BookSync.git
cd BookSync
```

### Install Dependencies

```bash
npm ci --prefix server --include=dev
npm ci --prefix client
```

### Environment Variables

Create a `.env` file inside the `server` directory.

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=YOUR_MONGODB_CONNECTION_STRING
MONGODB_DB_NAME=booksync
JWT_SECRET=YOUR_128_CHARACTER_HEXADECIMAL_SECRET
```

Generate a JWT secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Never commit environment variables or credentials.

### Run Backend

```bash
cd server
npm run dev
```

### Run Frontend

Open another terminal from the project root:

```bash
cd client
npm run dev
```

Open http://localhost:5173

## Testing

The project includes automated tests and a live integration test script.

Run automated backend tests:

```bash
cd server
npm test
```

With the development backend running, execute:

```bash
node scripts/booking-smoke.js --test-expiry
```

Use the integration script only with a development database because it creates test records and modifies test offer expiry timestamps.

## Production Deployment

The React frontend, Express API, Socket.IO server, and waitlist worker are hosted together as a Render Web Service.

MongoDB Atlas provides persistent database storage.

Build and start from the repository root:

```bash
npm run build
npm start
```

Health endpoints:

- GET /api/v1/health
- GET /api/v1/ready

## Current Limitations

- Free hosting may suspend background processing during inactivity.
- Email verification and password recovery are not implemented.
- Online payment processing is not included.
- Scheduling currently uses the Asia/Kolkata timezone.
- Horizontal scaling and distributed worker coordination require further development.
- Comprehensive production security and load testing remain future work.

## Future Improvements

- Email and SMS notifications
- Payment gateway integration
- Calendar synchronization
- Advanced analytics
- Multi-timezone support
- Distributed background job processing
- Automated CI/CD pipelines

## Development Approach

BookSync was developed using an AI-assisted,
project-based development workflow, focusing on
full-stack integration, scheduling algorithms,
database consistency, authentication, and
real-world application architecture.

## Author

**Suji V**

Aspiring Software Developer

GitHub: https://github.com/SUJI-26

---

Built as a full-stack software engineering portfolio project.
