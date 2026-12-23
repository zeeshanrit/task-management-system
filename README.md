# Task Management System

A full-stack MERN task management application for creating, filtering, updating, and deleting tasks. It demonstrates REST API development, MongoDB persistence, React state management, authentication, validation, error handling, pagination, and automated backend testing.

## Features

- Create tasks with a required title of 1–200 characters.
- Default new tasks to `Pending`.
- Filter tasks by `All`, `Pending`, `In Progress`, or `Completed`.
- Update task status.
- Delete tasks with confirmation.
- Server-side pagination and task counts.
- Inline loading and error states.
- MongoDB persistence and Mongoose validation.
- Email/password registration and login.
- Per-user task isolation.
- Hashed passwords and server-side sessions.
- Bearer-token authentication using the Authorization header.
- Authentication rate limiting.
- Health endpoint and centralized HTTP error handling.

## Technologies

| Area | Technology |
|---|---|
| Frontend | React 19, Vite |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | Bearer tokens, server-side sessions |
| Testing | Node.js test runner, Supertest, MongoDB Memory Server |
| Code Quality | oxlint |

## Architecture

```text
task-management-system/
├── backend/
│   ├── config/           # Environment configuration
│   ├── controllers/      # Authentication and task logic
│   ├── middleware/       # Authentication middleware
│   ├── models/           # User, session, and task schemas
│   ├── routes/           # REST API routes
│   ├── tests/            # Automated backend tests
│   ├── .env.example
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── App.jsx       # Application UI and API integration
│   │   ├── App.css
│   │   └── main.jsx
│   └── .env.example
├── README.md
├── package.json
└── test-api.js           # Live API smoke test
```

## Local Setup

### Requirements

- Node.js 20 or newer
- npm
- MongoDB local instance or MongoDB Atlas

### 1. Clone the repository

```bash
git clone https://github.com/zeeshanrit/task-management-system.git
cd task-management-system
```

### 2. Configure the backend

Run these commands from the repository root in PowerShell:

```powershell
Copy-Item .\backend\.env.example .\backend\.env
npm install --prefix backend
npm run dev:backend
```

Configure the following backend environment variables in `backend/.env`:

- `PORT`: Backend port, normally 5000.
- `MONGODB_URI`: MongoDB connection string.
- `CORS_ORIGIN`: Allowed frontend origin, normally `http://localhost:5173`.
- `NODE_ENV`: Application environment, normally `development`.

Keep the `.env` file private. Never commit database credentials.

The backend runs at:

`http://localhost:5000`

Make sure MongoDB is running locally or configure a valid MongoDB Atlas connection.

If you cannot start a local MongoDB service, you can use the temporary in-memory database mode from the repository root:

```powershell
npm run dev:backend:memory
```

This mode is intended for local development and testing. Data is lost when the process stops. Do not use it for production.

### 3. Configure and start the frontend

Open a second terminal in the repository root and run:

```powershell
Copy-Item .\frontend\.env.example .\frontend\.env
npm install --prefix frontend
npm run dev
```

Configure `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000
```

The frontend runs at:

`http://localhost:5173`

Register an account or sign in to start managing tasks. Each account can access only its own tasks.

For MongoDB Atlas, create a database user and configure Network Access to allow the application host.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Application and database status |
| POST | `/api/auth/register` | Register an account |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Get the current account |
| GET | `/api/tasks?page=1&limit=10&status=Pending` | Retrieve the signed-in user's tasks |
| POST | `/api/tasks` | Create a task |
| PATCH | `/api/tasks/:id` | Update task status |
| DELETE | `/api/tasks/:id` | Delete a task |

### Authentication

Registration and login return a session token.

Protected task endpoints require this HTTP header:

```http
Authorization: Bearer YOUR_SESSION_TOKEN
```

The frontend stores the token in `sessionStorage` and sends it with authenticated API requests.

Task operations are restricted to the authenticated user's account.

## Testing

### Backend automated tests

Run from the repository root:

```powershell
npm test
```

The backend test suite uses an isolated in-memory MongoDB database.

The tests cover:

- Health endpoint.
- Registration, login, and logout.
- Invalid credentials and duplicate registration.
- Task creation and title validation.
- User-specific task isolation.
- Task updates and deletion.
- Invalid task status and IDs.
- Cross-origin mutation protection.
- Pagination and invalid pagination.
- Unknown routes.

### Frontend lint

```powershell
npm run lint
```

### Production build

```powershell
npm run build
```

### Live API smoke test

Start the backend first. Then configure your test credentials in PowerShell:

```powershell
$env:API_URL = "http://localhost:5000/api"
$env:API_EMAIL = "your-test-email@example.com"
$env:API_PASSWORD = "your-private-test-password"
node .\test-api.js
```

Use a test account and never publish your password in the repository.

## Production Deployment

For production deployment:

- Set `NODE_ENV=production`.
- Configure `MONGODB_URI` with the production database connection string.
- Set `CORS_ORIGIN` to the deployed frontend origin.
- Set `VITE_API_URL` to the deployed backend URL.
- Build the frontend using `npm run build`.
- Serve the frontend build using a static hosting provider or reverse proxy.
- Deploy the backend with HTTPS and process supervision.
- Keep all database credentials and secrets in environment variables.
- Rotate credentials if they have ever been exposed.

No deployment URL is provided until the application is actually deployed.

## AI Development Tool — Code0

The assessment requires the use of the Code0 VS Code extension.

Code0 extension:

https://marketplace.visualstudio.com/items?itemName=frigga.code0

Code0 was used during repository analysis, React code understanding, and backend development assistance.

### Code0 activity record

The following activities describe actual Code0 interactions during development.

| Activity | Development task and Code0 assistance | Independent verification | Outcome |
|---|---|---|---|
| 1. Repository analysis | Asked Code0 to analyse the existing repository structure, important files, React application flow, task-data management, and requirements for backend and MongoDB integration. Asked it not to modify files. | Reviewed the repository files and compared the explanation with the actual project structure and implementation. | Understood the existing frontend architecture and identified the need for backend APIs and database persistence. |
| 2. React application analysis | Asked Code0 to explain `frontend/src/App.jsx`, including components, state management, task creation, status updates, deletion, filtering, statistics, and REST API integration requirements. | Reviewed the React source code and compared the explanation with the actual functions and state management. | Improved understanding of the existing React application and its task-management functionality. |
| 3. Backend implementation assistance | Asked Code0 to plan and implement a backend in a new `backend` folder using Node.js, Express, Mongoose, dotenv, and cors. It helped create the backend structure, configuration, Task model, task controller, routes, and server. It also helped correct an incorrect controller import path. | Reviewed the generated backend files. Subsequent project verification included running automated backend tests, frontend lint, and production build. | Established the backend structure and task API implementation. Code0 did not complete all verification because of environment, path, and tool-usage limitations. The final project was independently tested afterward. |

### Independent project verification

After AI-assisted development, the project was independently checked using:

- Backend automated tests: 10 passed, 0 failed.
- Frontend lint: 0 warnings and 0 errors.
- Production build: completed successfully.

AI-generated suggestions were reviewed and tested before being accepted into the project.

## Current Limitations

- Automated backend tests are included, but automated frontend component tests are not included.
- No CI/CD workflow is configured.
- The application has not yet been deployed to production.
- Email verification and password reset are not implemented.
- Authentication rate limiting currently uses in-memory storage and would need a shared store for multi-instance production deployment.
- Session tokens are stored in browser `sessionStorage`, which is accessible to JavaScript.
- Existing tasks created before user ownership was introduced may require a database migration.

## Security

- `.env` files are excluded from Git.
- `.env.example` files contain placeholders or local defaults only.
- Passwords are hashed before being stored.
- Session tokens are randomly generated and stored as hashes in MongoDB.
- Bearer tokens are sent through the Authorization header.
- The frontend stores the session token in `sessionStorage`.
- CORS is restricted to configured origins.
- Browser state-changing API requests with an Origin header must use an allowed origin.
- Request bodies are size-limited.
- Authentication endpoints use rate limiting.
- MongoDB credentials must be kept private and rotated if exposed.

For production, consider using secure HttpOnly cookies over HTTPS, together with appropriate CSRF protection and additional XSS protections.## Technologies