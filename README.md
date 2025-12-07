# Twitter Clone

A full-featured Twitter clone built with modern technologies.

## Tech Stack

### Backend

- **API**: Fastify + TypeScript
- **Database**: PostgreSQL 16
- **Cache**: Redis 7
- **Search**: Elasticsearch 8
- **Message Queue**: Apache Kafka
- **Storage**: MinIO (S3-compatible)
- **Auth**: JWT with refresh token rotation

### Architecture

- Monorepo with Turborepo + pnpm workspaces
- Event-driven microservices
- Hybrid fan-out (write for regular users, read for celebrities)
- Real-time WebSocket messaging

## Quick Start

### Prerequisites

- Node.js 18+
- pnpm 8+
- Docker & Docker Compose

### Setup

```bash
# Clone and install
git clone <repo>
cd twitter-clone
pnpm install

# Start infrastructure
pnpm docker:up

# Wait for services (check status)
pnpm status

# Build shared packages
pnpm build:packages

# Start all services (in separate terminals or use dev:all)
pnpm dev:api           # Terminal 1: API server
pnpm dev:fanout        # Terminal 2: Fan-out worker
pnpm dev:notifications # Terminal 3: Notification worker

# Or start all together
pnpm dev:all
```

### Verify Setup

```bash
# Check service status
pnpm status

# Test API health
pnpm test:api

# Run API tests
./scripts/test-api.sh
```

## API Endpoints

### Authentication

| Method | Endpoint           | Description       |
| ------ | ------------------ | ----------------- |
| POST   | /api/auth/register | Register new user |
| POST   | /api/auth/login    | Login             |
| POST   | /api/auth/refresh  | Refresh tokens    |
| POST   | /api/auth/logout   | Logout            |
| GET    | /api/auth/me       | Get current user  |

### Users

| Method | Endpoint                         | Description          |
| ------ | -------------------------------- | -------------------- |
| GET    | /api/users/:id                   | Get user by ID       |
| GET    | /api/users/by-username/:username | Get user by username |
| PATCH  | /api/users/me                    | Update profile       |
| GET    | /api/users/search                | Search users         |
| GET    | /api/users/:id/tweets            | Get user's tweets    |

### Social Graph

| Method | Endpoint                 | Description   |
| ------ | ------------------------ | ------------- |
| POST   | /api/users/:id/follow    | Follow user   |
| DELETE | /api/users/:id/follow    | Unfollow user |
| GET    | /api/users/:id/followers | Get followers |
| GET    | /api/users/:id/following | Get following |

### Tweets

| Method | Endpoint                | Description  |
| ------ | ----------------------- | ------------ |
| POST   | /api/tweets             | Create tweet |
| GET    | /api/tweets/:id         | Get tweet    |
| DELETE | /api/tweets/:id         | Delete tweet |
| GET    | /api/tweets/:id/replies | Get replies  |

### Engagement

| Method | Endpoint                 | Description   |
| ------ | ------------------------ | ------------- |
| POST   | /api/tweets/:id/like     | Like tweet    |
| DELETE | /api/tweets/:id/like     | Unlike tweet  |
| POST   | /api/tweets/:id/retweet  | Retweet       |
| DELETE | /api/tweets/:id/retweet  | Unretweet     |
| POST   | /api/tweets/:id/bookmark | Bookmark      |
| GET    | /api/bookmarks           | Get bookmarks |

### Timeline

| Method | Endpoint              | Description      |
| ------ | --------------------- | ---------------- |
| GET    | /api/timeline/home    | Home timeline    |
| GET    | /api/timeline/for-you | For You timeline |

### Search

| Method | Endpoint                 | Description       |
| ------ | ------------------------ | ----------------- |
| GET    | /api/search/tweets?q=    | Search tweets     |
| GET    | /api/search/users?q=     | Search users      |
| GET    | /api/search/hashtag/:tag | Search by hashtag |
| GET    | /api/search/trending     | Trending hashtags |

### Notifications

| Method | Endpoint                    | Description       |
| ------ | --------------------------- | ----------------- |
| GET    | /api/notifications          | Get notifications |
| GET    | /api/notifications/count    | Get counts        |
| PATCH  | /api/notifications/read-all | Mark all read     |

### Messages

| Method | Endpoint                                 | Description          |
| ------ | ---------------------------------------- | -------------------- |
| POST   | /api/messages                            | Send message         |
| GET    | /api/messages/conversations              | Get conversations    |
| GET    | /api/messages/conversations/:id/messages | Get messages         |
| WS     | /ws?token=...                            | WebSocket connection |

## Project Structure

```
twitter-clone/
├── apps/
│   ├── api/                 # Fastify API server
│   └── workers/
│       ├── fanout-worker/   # Timeline fan-out
│       └── notification-worker/
├── packages/
│   ├── shared-types/        # TypeScript types
│   ├── shared-utils/        # Shared utilities
│   └── eslint-config/       # ESLint configuration
├── docker/
│   ├── docker-compose.yml
│   └── services/
│       └── postgres/
│           └── init.sql     # Database schema
└── scripts/
    ├── status.js            # Service status checker
    ├── start-dev.sh         # Dev setup script
    └── test-api.sh          # API test script
```

## Development

### Useful Commands

```bash
# Infrastructure
pnpm docker:up       # Start Docker services
pnpm docker:down     # Stop Docker services
pnpm docker:reset    # Reset with fresh data
pnpm docker:logs     # View Docker logs

# Development
pnpm dev:all         # Start all services
pnpm build           # Build all packages
pnpm lint            # Lint all packages
pnpm clean           # Clean all builds

# Testing
pnpm status          # Check service status
pnpm test:api        # Quick API health check
./scripts/test-api.sh # Full API test
```

### Service URLs

| Service       | URL                   |
| ------------- | --------------------- |
| API           | http://localhost:3001 |
| Kafka UI      | http://localhost:8080 |
| MinIO Console | http://localhost:9001 |
| Elasticsearch | http://localhost:9200 |

## Architecture Highlights

### Hybrid Fan-out Strategy

- **Regular users** (<10K followers): Fan-out on write
- **Influencers** (10K-100K): Partial fan-out + pull
- **Celebrities** (>100K): Fan-out on read only

### Caching Strategy

- User profiles: 30 minutes TTL
- Tweets: 1 hour TTL
- Timeline: Pre-computed in Redis lists
- Social graph: Redis sets with 5 minute TTL

### Event-Driven Architecture

- Tweet creation → Fan-out worker → Timeline updates
- Engagement → Notification worker → Push notifications
- All async via Kafka for scalability

## License

MIT
