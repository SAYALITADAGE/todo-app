# Personal To-Do App

A multi-user task manager where each user sees only their own tasks.

## Features
- Register, log in, log out
- Create, view, edit, delete, complete and reopen tasks (title, description, priority, due date/time)
- Pending, upcoming, overdue and completed views, with search and priority filter
- Update profile and change password

## Tech stack
React (Vite), Node.js with Express, MongoDB (Mongoose), JWT, bcrypt.

## Run locally
Needs Node.js 20.6+ and MongoDB (local or Atlas).

Backend:

    cd server
    npm install
    cp .env.example .env   # then edit the values
    npm start

Frontend, in a second terminal:

    cd client
    npm install
    npm run dev

Open http://localhost:5173. Vite forwards `/api` requests to port 5000. If you change `PORT`, update `client/vite.config.js`.

## Environment variables (server/.env)
| Name | Purpose |
|---|---|
| PORT | API port (default 5000) |
| MONGO_URI | MongoDB connection string |
| JWT_SECRET | Long random string used to sign tokens |

## Structure
    server/index.js    routes, authentication, error handling
    server/models.js   User and Task schemas
    client/src         React app and styles

## Accounts and privacy
- Passwords are stored as bcrypt hashes.
- Login returns a JWT (7 days), kept in localStorage and sent as a Bearer token.
- Each task stores its owner. The owner is taken from the token, never from the request body.
- Every task query filters by owner, so another user's task ID returns 404.
- Changing the password invalidates older tokens.

## API
`POST /api/auth/register`, `POST /api/auth/login`, `GET|PUT /api/profile`, `PUT /api/profile/password`, `GET|POST /api/tasks`, `GET|PATCH|DELETE /api/tasks/:id`





![Login](screenshots/login.png)
![Tasks](screenshots/tasks.png)