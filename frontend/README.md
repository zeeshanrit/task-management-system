# Task Management System

A full-stack Task Management System built using the MERN stack (MongoDB, Express.js, React.js, and Node.js). The application allows users to create, view, update, and delete tasks with status management and input validation.

## Features

- Create new tasks.
- View all tasks.
- Update task status.
- Delete tasks.
- Task status management:
  - Pending
  - In Progress
  - Completed
- Task title validation.
- Maximum title length of 200 characters.
- Pagination support.
- MongoDB data persistence.
- Error handling and API validation.

## Technology Stack

**Frontend**
- React.js
- Vite
- JavaScript
- CSS

**Backend**
- Node.js
- Express.js
- Mongoose

**Database**
- MongoDB Atlas

**Development Tools**
- Visual Studio Code
- Git and GitHub
- Code0 VS Code extension

## Project Architecture

```text
task-management-system/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── test-api.js
├── .gitignore
└── README.md
```

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd task-management-system
```

### 2. Backend setup

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` and configure your MongoDB connection string and server port.

Start the backend:

```bash
npm start
```

Backend runs at:

`http://localhost:5000`

### 3. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL displayed in your terminal, usually:

`http://localhost:5173`

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/tasks` | Retrieve tasks with pagination |
| POST | `/api/tasks` | Create a task |
| PATCH | `/api/tasks/:id` | Update task status |
| DELETE | `/api/tasks/:id` | Delete a task |

### Validation

- Task title is required.
- Leading and trailing spaces are removed.
- Maximum task title length is 200 characters.
- Only Pending, In Progress, and Completed statuses are accepted.
- Invalid task IDs are rejected.
- Pagination parameters are validated.

## Testing

Manual API testing was performed against the local backend.

| Test | Result |
|---|---|
| Retrieve tasks | Passed |
| Create task | Passed |
| Update task status | Passed |
| Reject invalid status | Passed |
| Delete task | Passed |
| Accept 200-character title | Passed |
| Reject 201-character title | Passed |
| Reject malformed task ID | Passed |
| Reject invalid pagination | Passed |

Note: These are manual and validation checks, not a claim of a complete automated test suite.

## Code0 VS Code Extension Activities

Code0 was used as an AI-assisted development and code-review tool.

Activities performed:

1. Reviewed the existing application architecture.
2. Reviewed backend models, controllers, and validation.
3. Reviewed API behavior and manual testing results.
4. Identified remaining testing gaps and improvement opportunities.

AI-generated suggestions were reviewed against the application code and tested where applicable.

## Current Limitations and Future Improvements

- Authentication and authorization.
- User-specific task ownership.
- Restrict CORS to trusted origins.
- Automated backend testing.
- Improved logging and monitoring.
- Deployment to a production hosting platform.

## Security

Do not commit `.env` files, database credentials, passwords, or other secrets to GitHub.

## Author

Developed as a MERN Stack project.