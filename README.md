# ⬡ GeoAlert — Real-Time Location-Based Notification System

A full-stack **MERN** application that delivers real-time alerts (weather, traffic, emergencies) to users based on their geographic location using geofencing, WebSockets, and MongoDB's geospatial indexing.

---

## 🚀 Features

- **JWT Authentication** — Register/login with role-based access (user / admin)
- **Live Map** — Leaflet-powered interactive map with alert overlays and subscription zones
- **Geofencing** — MongoDB `$near` / `$geoWithin` queries find users within any radius
- **Real-Time Notifications** — Socket.io pushes alerts instantly to affected users
- **Alert Subscriptions** — Users subscribe to weather / traffic / emergency zones with custom radii
- **Weather Integration** — OpenWeatherMap API auto-triggers weather alerts via cron jobs
- **Browser Notifications** — Native push notifications when alerts arrive
- **Admin Panel** — Analytics dashboard, user management, system broadcast
- **Background Jobs** — node-cron polls weather, expires old alerts, cleans stale sockets

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router 6, Leaflet / React-Leaflet |
| Real-time | Socket.io (client + server) |
| Backend | Node.js, Express.js |
| Database | MongoDB with `2dsphere` geospatial index |
| Auth | JWT (jsonwebtoken + bcryptjs) |
| External API | OpenWeatherMap |
| Background Jobs | node-cron |
| Logging | Winston |

---

## 📁 Project Structure

```
geoalert/
├── backend/
│   ├── config/          # DB connection, Winston logger
│   ├── controllers/     # auth, user, alert, subscription logic
│   ├── jobs/            # Cron jobs (weather check, alert expiry)
│   ├── middleware/       # JWT protect + authorize
│   ├── models/          # User, Subscription, AlertEvent (Mongoose)
│   ├── routes/          # Express routers
│   ├── services/        # Socket.io handler, OpenWeather service
│   └── server.js        # Entry point
└── frontend/
    └── src/
        ├── components/  # AlertCard, AlertToast, InteractiveMap, Layout
        ├── context/     # AuthContext, SocketContext
        ├── pages/       # Dashboard, Map, Alerts, Subscriptions, Profile, Admin
        ├── services/    # Axios API client
        └── styles/      # Global CSS design system
```

---

## ⚙️ Setup & Installation

### Prerequisites
- Node.js ≥ 18
- MongoDB (local or Atlas)
- OpenWeatherMap API key (free tier works)

### 1. Clone & Install

```bash
git clone https://github.com/pranv777/geoalert.git
cd geoalert
npm install          # installs concurrently at root
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment

```bash
# backend/.env
cp backend/.env.example backend/.env
```

Edit `backend/.env`:
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/geoalert
JWT_SECRET=your_super_secret_key_here
JWT_EXPIRE=7d
OPENWEATHER_API_KEY=your_openweather_api_key
NODE_ENV=development
CLIENT_URL=http://localhost:3000
```

```bash
# frontend/.env
cp frontend/.env.example frontend/.env
```

Edit `frontend/.env`:
```env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_SOCKET_URL=http://localhost:5000
```

### 3. Create MongoDB Indexes

The `2dsphere` index is created automatically by Mongoose on first run.

### 4. Run Development Servers

```bash
# From root — runs both concurrently
npm run dev

# Or separately:
npm run start:backend    # http://localhost:5000
npm run start:frontend   # http://localhost:3000
```

---

## 📡 API Endpoints

### Auth
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/auth/register` | Register user | Public |
| POST | `/api/auth/login` | Login user | Public |
| GET | `/api/auth/me` | Get current user | Private |
| POST | `/api/auth/refresh` | Refresh token | Private |

### Users
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/users/me` | Get profile | Private |
| PUT | `/api/users/location` | Update location | Private |
| PUT | `/api/users/preferences` | Update notification prefs | Private |
| PUT | `/api/users/profile` | Update name | Private |
| GET | `/api/users/nearby` | Get nearby users | Admin |

### Alerts
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/alerts` | List active alerts | Private |
| GET | `/api/alerts/history` | Alert history | Private |
| GET | `/api/alerts/nearby` | Alerts near user | Private |
| GET | `/api/alerts/analytics` | System analytics | Admin |
| GET | `/api/alerts/:id` | Get single alert | Private |
| POST | `/api/alerts/trigger` | Trigger alert (geofencing) | Admin |
| DELETE | `/api/alerts/:id` | Deactivate alert | Admin |

### Subscriptions
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/subscriptions` | Get my subscriptions | Private |
| POST | `/api/subscriptions` | Create subscription | Private |
| GET | `/api/subscriptions/:id` | Get one | Private |
| PUT | `/api/subscriptions/:id` | Update | Private |
| DELETE | `/api/subscriptions/:id` | Remove | Private |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/stats` | System stats |
| GET | `/api/admin/users` | All users |
| PUT | `/api/admin/users/:id/role` | Change user role |
| PUT | `/api/admin/users/:id/deactivate` | Deactivate user |
| POST | `/api/admin/broadcast` | Broadcast to all users |

---

## 🗄️ Database Schema

### User
```js
{ name, email, password, role, location: { type: 'Point', coordinates: [lng, lat] },
  notificationPreferences: { weather, traffic, emergency, system }, socketId, isActive }
```

### AlertEvent
```js
{ type, severity, title, message, location: { type: 'Point', coordinates },
  radius, affectedUsers[], affectedCount, source, triggeredBy, expiresAt, isActive }
```

### Subscription
```js
{ userId, type, radius, location: { type: 'Point', coordinates },
  frequency, name, isActive, lastNotified }
```

---

## 🌐 Socket.io Events

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `update_location` | `{ longitude, latitude }` | Update user GPS |
| `join_alert_type` | `"weather"` | Subscribe to alert room |
| `leave_alert_type` | `"weather"` | Leave alert room |
| `ping` | — | Keep-alive |

### Server → Client
| Event | Payload | Description |
|-------|---------|-------------|
| `connected` | `{ userId, subscriptions }` | Connection confirmed |
| `alert` | `{ type, severity, title, message, location }` | Real-time alert |
| `location_updated` | `{ longitude, latitude }` | Location save confirmation |
| `online_users_count` | `{ count }` | Active user count (admin) |
| `pong` | `{ timestamp }` | Keep-alive response |

---

## 🔐 Geofencing Logic

When an alert is triggered at coordinates `[lng, lat]` with a `radius`:

```js
// 1. Find users within radius using $near
const users = await User.find({
  location: {
    $near: {
      $geometry: { type: 'Point', coordinates: [lng, lat] },
      $maxDistance: radius  // metres
    }
  }
});

// 2. Find matching subscriptions using $geoWithin
const subs = await Subscription.find({
  type: { $in: [alertType, 'all'] },
  location: {
    $geoWithin: {
      $centerSphere: [[lng, lat], radius / 6378100]
    }
  }
});

// 3. Merge & deduplicate affected users, emit via Socket.io
io.to(user.socketId).emit('alert', payload);
```

---

## 🛡️ Security

- Passwords hashed with **bcryptjs** (12 salt rounds)
- JWT tokens verified on every protected request
- **Helmet.js** for HTTP security headers
- **express-rate-limit** — 100 requests per 15 minutes
- CORS restricted to `CLIENT_URL`
- Input validation via **express-validator**

---

## 📊 Architecture Diagram

```
┌─────────────────────────────────────────────────────┐
│                    React Frontend                    │
│  Dashboard │ Map (Leaflet) │ Alerts │ Subscriptions  │
│            SocketContext ←→ AuthContext              │
└────────────────────┬──────────────────┬─────────────┘
                     │ REST API          │ Socket.io
                     ▼                  ▼
┌─────────────────────────────────────────────────────┐
│               Express + Socket.io Server             │
│  /api/auth  /api/alerts  /api/users  /api/admin      │
│  Geofencing: MongoDB $near / $geoWithin              │
│  Cron Jobs: Weather polling, alert expiry            │
└────────────────────┬────────────────────────────────┘
                     │ Mongoose ODM
                     ▼
┌─────────────────────────────────────────────────────┐
│                     MongoDB                          │
│  users (2dsphere) │ alertevents (2dsphere)           │
│  subscriptions (2dsphere)                            │
└─────────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────┐
│              OpenWeatherMap API                      │
│  Auto-triggered weather alerts every 30 min          │
└─────────────────────────────────────────────────────┘
```

---

## 📄 License

MIT — free to use for learning, portfolio, and production projects.
