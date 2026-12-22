# HelpDesk Pro

A modern, multi-tenant helpdesk solution built with React, Node.js, Express, and MongoDB.

## 🚀 Technology Stack

### Frontend
- **React 18** - UI library
- **Vite** - Build tool and dev server
- **React Router v6** - Client-side routing
- **Tailwind CSS** - Utility-first CSS framework

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web framework
- **MongoDB** - Document database
- **Mongoose** - MongoDB object modeling
- **Helmet** - Security headers
- **CORS** - Cross-origin resource sharing
- **dotenv** - Environment variable management

### Development Tools
- **Jest** - Testing framework
- **Supertest** - HTTP assertion testing
- **Nodemon** - Development auto-reload
- **Concurrently** - Run multiple commands

## 🏗️ Architecture Overview

HelpDesk Pro follows a **modular monolithic architecture**:

```
helpdesk-pro/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Page components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── utils/          # Utility functions
│   │   ├── config/         # Configuration files
│   │   ├── main.jsx        # Entry point
│   │   └── App.jsx         # Root component with routing
│   └── ...
├── server/                 # Express backend
│   ├── config/             # Configuration (database, env)
│   ├── middleware/         # Express middleware
│   ├── routes/             # API route handlers
│   ├── models/             # Mongoose models
│   ├── utils/              # Utility functions
│   ├── app.js              # Express app setup
│   └── server.js           # Entry point
├── docs/                   # Documentation
│   └── HelpDesk_Pro_System_Design.pdf
├── .github/workflows/      # CI/CD pipelines
└── package.json            # Root workspace scripts
```

### Key Architectural Principles

1. **Modular Monolith** - Single deployable unit with clear module boundaries
2. **Multi-Tenant Isolation** - Data isolation at the database level
3. **RBAC** - Role-based access control for all resources
4. **Security First** - Helmet, CORS, JWT, input validation
5. **Clean Code** - Separation of concerns, reusable components

## 📋 Prerequisites

- **Node.js** >= 20.0.0
- **npm** >= 10.0.0
- **MongoDB** (local or Atlas) - for backend database

## 🛠️ Installation

### 1. Clone the repository
```bash
git clone https://github.com/Rxhul24/Helpdesk-Pro.git
cd Helpdesk-Pro
```

### 2. Install all dependencies
```bash
npm run install:all
```

### 3. Configure environment variables
```bash
# Copy root example
cp .env.example .env

# Copy client example
cp client/.env.example client/.env

# Copy server example
cp server/.env.example server/.env
```

### 4. Update `.env` files with your configuration

**Required for backend (`server/.env`):**
```env
NODE_ENV=development
PORT=3001
MONGODB_URI=mongodb://localhost:27017/helpdesk-pro
# OR for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/helpdesk-pro
JWT_SECRET=your-64-char-hex-secret
JWT_REFRESH_SECRET=your-64-char-hex-refresh-secret
CORS_ORIGIN=http://localhost:5173
```

**Generate JWT secrets:**
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

## 🏃 Development Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start both frontend and backend |
| `npm run dev:client` | Start frontend only (port 5173) |
| `npm run dev:server` | Start backend only (port 3001) |
| `npm run build` | Build frontend for production |
| `npm run test` | Run backend tests |
| `npm run test:server` | Run backend tests with coverage |
| `npm run lint` | Run linting (both) |

## 🔧 Environment Configuration

### Frontend (`client/.env`)
| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_BASE_URL` | Backend API base URL | `http://localhost:3001/api/v1` |
| `VITE_APP_NAME` | Application name | `HelpDesk Pro` |

### Backend (`server/.env`)
| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment | `development` |
| `PORT` | Server port | `3001` |
| `MONGODB_URI` | MongoDB connection string | *(required)* |
| `JWT_SECRET` | JWT access token secret | *(required)* |
| `JWT_REFRESH_SECRET` | JWT refresh token secret | *(required)* |
| `CORS_ORIGIN` | Allowed CORS origins | `http://localhost:5173` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window | `900000` (15 min) |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per window | `100` |
| `LOG_LEVEL` | Logging level | `info` |

## 🏥 Health Check Endpoints

### GET `/api/v1/health`
Returns basic application health status.

**Response:**
```json
{
  "success": true,
  "status": "ok",
  "uptime": 123,
  "environment": "development",
  "timestamp": "2024-01-15T10:30:00.000Z",
  "version": "1.0.0"
}
```

### GET `/api/v1/health/ready`
Returns readiness status including dependency checks.

**Response (ready):**
```json
{
  "success": true,
  "ready": true,
  "checks": {
    "database": true
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

**Response (not ready):**
```json
{
  "success": false,
  "ready": false,
  "checks": {
    "database": false
  },
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```
Returns HTTP 503 when not ready.

## 📁 Project Structure Details

### Frontend (`client/`)
```
client/
├── public/
├── src/
│   ├── components/
│   │   └── Layout.jsx          # Main layout with header/footer
│   ├── pages/
│   │   ├── Home.jsx            # Landing page
│   │   ├── Health.jsx          # Health check dashboard
│   │   └── NotFound.jsx        # 404 page
│   ├── config/
│   │   └── api.js              # API configuration
│   ├── hooks/                  # Custom hooks (future)
│   ├── utils/                  # Utilities (future)
│   ├── main.jsx                # Entry point
│   ├── App.jsx                 # Router setup
│   └── index.css               # Tailwind imports
├── index.html
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── package.json
└── .env.example
```

### Backend (`server/`)
```
server/
├── config/
│   ├── database.js             # MongoDB connection manager
│   └── env.js                  # Environment validation
├── middleware/
│   ├── cors.js                 # CORS configuration
│   ├── errorHandler.js         # Centralized error handling
│   └── notFound.js             # 404 handler
├── routes/
│   └── health.js               # Health check routes
├── models/                     # Mongoose models (future)
├── utils/                      # Utilities (future)
├── __tests__/
│   └── health.test.js          # Health endpoint tests
├── app.js                      # Express app
├── server.js                   # Entry point
├── package.json
└── .env.example
```

## 🧪 Testing

### Backend Tests
```bash
cd server
npm test
```

### Frontend Tests
```bash
cd client
npm test
```

## 🚀 Production Deployment

### Frontend
```bash
cd client
npm run build
# Deploy dist/ to your hosting provider
```

### Backend
```bash
cd server
NODE_ENV=production npm start
# Ensure all env vars are set for production
```

### Docker (Future)
Dockerfiles and docker-compose will be added in Phase 1.

## 📚 Documentation

- **System Design**: [`docs/HelpDesk_Pro_System_Design.pdf`](docs/HelpDesk_Pro_System_Design.pdf)
- **API Documentation**: To be added in Phase 1
- **Contributing Guide**: To be added

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.

## 🔗 Links

- **Repository**: https://github.com/Rxhul24/Helpdesk-Pro
- **Issues**: https://github.com/Rxhul24/Helpdesk-Pro/issues

---

*Built with ❤️ for modern helpdesk management*