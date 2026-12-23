# Symptom Tracker (Throughline)

A full-stack RESTful application for tracking chronic symptoms and associated medication logs, built with **React**, **Node.js**, **Express**, **MongoDB**, and **Mongoose**. 

The platform supports role-based access control where **patients** record and manage their own symptom/medication history, and **providers** have read-only access to view the logs of patients assigned to them.

---

## Table of Contents

- [Project Architecture & Features](#project-architecture--features)
- [Data Models & Schema](#data-models--schema)
- [API Endpoints](#api-endpoints)
- [Authentication & Access Control](#authentication--access-control)
- [Error Handling](#error-handling)
- [Local Setup & Installation](#local-setup--installation)
- [Project Structure](#project-structure)

---

## Project Architecture & Features

### Patient Workflow
- **Dashboard & Log**: View all personal logged symptoms ordered chronologically with severity ratings (1–10).
- **Log Creation**: Record new symptom entries including onset time, duration, triggers, and notes.
- **Medication Management**: Associate specific medication entries (dosage, date/time taken) with any symptom log.
- **Account Management**: Update profile information, change passwords, change/reassign provider via email, or permanently delete the account (cascading delete of all personal symptom and medication records).

### Provider Workflow
- **Patient Roster**: Review a searchable roster of patients assigned to the provider.
- **Patient Chart & Logs**: Read-only timeline view of selected patient entries with statistics (total entries, average severity, worst severity).
- **Account Management**: Update name/email/password or delete account (restricted if active patients remain assigned).

---

## Data Models & Schema

### User (`User`)
| Field | Type | Attributes | Description |
|---|---|---|---|
| `name` | String | required, trim, min: 2, max: 120 | Full name |
| `email` | String | required, unique, lowercase, regex validated | Email address |
| `password` | String | required, min: 8, `select: false` | Hashed with bcrypt (`cost: 12`) |
| `role` | String | enum: `['patient', 'provider']`, default: `'patient'` | System role |
| `provider` | ObjectId | ref: `'User'`, index: true | Assigned provider (patients only) |
| `joinDate` | Date | default: `Date.now` | Account creation date |
| `active` | Boolean | default: `true` | Account status flag |

### Symptom Log (`SymptomLog`)
| Field | Type | Attributes | Description |
|---|---|---|---|
| `user` | ObjectId | ref: `'User'`, required, index: true | Owning patient |
| `name` | String | required, trim, max: 120 | Symptom identifier / title |
| `severity` | Number | required, min: 1, max: 10 | Severity score |
| `onsetDate` | String / Date | required | Date and time of onset |
| `durationMinutes` | Number | min: 0 | Duration in minutes |
| `triggers` | [String] | optional | List of recorded triggers |
| `notes` | String | optional, trim | Contextual notes |

### Medication Log (`MedLog`)
| Field | Type | Attributes | Description |
|---|---|---|---|
| `user` | ObjectId | ref: `'User'`, required | Owning patient |
| `symptom` | ObjectId | ref: `'SymptomLog'`, required, index: true | Associated symptom log |
| `name` | String | required, trim | Medication name |
| `dosage` | String | optional, trim | Dosage information (e.g. `400mg`) |
| `takenDate` | String | optional | Date taken |
| `takenTime` | String | optional | Time taken |
| `notes` | String | optional | Notes |

---

## API Endpoints

### Authentication (`/api/auth`)
| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a patient account; returns token & user payload |
| `POST` | `/api/auth/login` | Public | Verify credentials; returns JWT token & user payload |
| `GET` | `/api/auth/me` | Authenticated | Validate session and fetch current user profile |
| `POST` | `/api/auth/providers` | Provider | Create an additional provider account |

### Users (`/api/users`)
| Method | Route | Access | Description |
|---|---|---|---|
| `GET` | `/api/users/me` | Authenticated | Fetch authenticated user profile with populated provider |
| `PUT` | `/api/users/me` | Self | Update name, email, password, or assigned provider |
| `GET` | `/api/users/my-patients` | Provider | List all patients assigned to the calling provider |
| `GET` | `/api/users/:id` | Self / Assigned Provider | Get profile by User ID |
| `DELETE` | `/api/users/:id` | Self | Delete user account (cascades records; validates provider roster) |

### Symptoms (`/api/symptoms`)
| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/symptoms` | Patient | Record a new symptom entry |
| `GET` | `/api/symptoms/user/:userId` | Self / Assigned Provider | List all logs for a patient (supports `minSeverity`, `from`, `to`) |
| `GET` | `/api/symptoms/:symptomId` | Owner / Assigned Provider | Retrieve single symptom entry with populated medications |
| `PUT` | `/api/symptoms/:symptomId` | Owner Only | Update symptom entry details |
| `DELETE` | `/api/symptoms/:symptomId` | Owner Only | Delete symptom entry and cascade-delete child medications |

### Medications (`/api/medications`)
| Method | Route | Access | Description |
|---|---|---|---|
| `POST` | `/api/medications` | Patient | Add medication log to an owned symptom |
| `GET` | `/api/medications/symptom/:symptomId` | Owner / Assigned Provider | List all medications associated with a symptom |
| `GET` | `/api/medications/:medId` | Owner / Assigned Provider | Get single medication record |
| `PUT` | `/api/medications/:medId` | Owner Only | Update medication log |
| `DELETE` | `/api/medications/:medId` | Owner Only | Delete medication log |

---

## Authentication & Access Control

Authentication is stateless and powered by JSON Web Tokens (JWT).

### Middleware Layer (`middleware/auth.js`)
1. **`requireAuth`**: Validates `Authorization: Bearer <token>`, decodes user ID, and attaches active record to `req.user`.
2. **`requireRole(...roles)`**: Restricts execution to specified roles (e.g. `patient` or `provider`), rejecting with `403 Forbidden`.
3. **`requireSelfOrMyProvider(paramName)`**: Ensures that access to user-scoped routes is limited to the patient themselves or their assigned provider. Unassigned providers receive `404 Not Found` to prevent account enumeration.

### Privacy & Health Data Protections
- **No Resource Enumeration**: Forbidden access attempts return `404 Not Found` rather than `403 Forbidden` on user lookups to prevent probing account existence.
- **Provider Read-Only Constraint**: Providers can inspect patient records but cannot create, modify, or delete logs, ensuring raw patient data integrity.
- **Query-Level Scoping**: Resource endpoints (`/api/symptoms/:id`) bind ownership directly in queries (`{ _id: id, user: req.user._id }`).

---

## Error Handling

Centralized in `middleware/errorHandler.js`:
- **`notFoundHandler(API_ROUTES)`**: Catches unmapped routes, returning `404` and outputting the available endpoints.
- **`errorHandler`**: Catches and translates standard Mongoose and JWT exceptions:
  - `ValidationError` (`400`): Returns detailed array of invalid fields.
  - `CastError` (`400`): Returns field path and invalid type.
  - `11000 Duplicate Key` (`400`): Informs user of unique constraint violations (e.g. duplicate email).
  - `JsonWebTokenError` / `TokenExpiredError` (`401`): Reports authentication issues.
  - `SyntaxError` / `entity.parse.failed` (`400`): Catches malformed JSON payloads.

---

## Local Setup & Installation

### Prerequisites
- Node.js (v18+)
- MongoDB instance running locally (default: `mongodb://127.0.0.1:27017/symptom-tracker`)

### 1. Server Setup
```bash
cd server
npm install
```

Create a `.env` file in `server/`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/symptom-tracker
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=7d
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```

Start the API server:
```bash
npm run dev
```

### 2. Client Setup
```bash
cd client
npm install
```

Create a `.env` file in `client/`:
```env
VITE_API_URL=http://localhost:5000
```

Start the frontend application:
```bash
npm run dev
```

Visit **`http://localhost:5173`** in your browser.

---

## Project Structure

```text
├── client/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── api/
│   │   │   └── client.js         # API request wrapper & token management
│   │   ├── components/
│   │   │   ├── AppHeader.jsx     # Navigation bar & authentication actions
│   │   │   ├── SeverityMeter.jsx # Visual 1-10 severity component
│   │   │   └── SymptomCard.jsx   # Symptom log summary card
│   │   ├── context/
│   │   │   └── AuthContext.jsx   # Global session state & auth providers
│   │   ├── pages/
│   │   │   ├── Account.jsx       # Account settings & deletion
│   │   │   ├── Log.jsx           # Patient symptom logs list
│   │   │   ├── Login.jsx         # Sign-in & register view
│   │   │   ├── NewEntry.jsx      # Log creation form
│   │   │   ├── Patients.jsx      # Provider patient roster & charts
│   │   │   └── SymptomDetail.jsx # Symptom detail & medication logging
│   │   ├── App.jsx               # Routes and protected route guards
│   │   └── main.jsx              # React DOM root entry
│   └── package.json
│
├── server/
│   ├── middleware/
│   │   ├── auth.js               # JWT verification & role authorization
│   │   └── errorHandler.js       # 404 handler and error translation
│   ├── models/
│   │   ├── MedLog.js             # Medication entry schema
│   │   ├── SymptomLog.js         # Symptom entry schema
│   │   └── User.js               # User and provider relationship schema
│   ├── routes/
│   │   ├── authRoutes.js         # Register, login, and token inspection
│   │   ├── medications.js        # CRUD for medication logs
│   │   ├── symptoms.js           # CRUD for symptom logs
│   │   └── users.js              # Profile management & provider rosters
│   ├── server.js                 # Express server & MongoDB connection
│   └── package.json
│
├── AIDisclaimer.md
└── README.md
```