# Event Registration System — CodeAlpha Task 2

A full-stack event registration web application built with **Node.js, Express.js, SQLite, HTML, CSS and JavaScript**.

## Features
- User sign up and login (password hashing with bcrypt)
- JWT authentication
- Browse events and view event information
- Register for events with capacity and duplicate-registration checks
- View and cancel personal registrations
- Organizer dashboard to create and delete events
- Organizer attendee-list API
- SQLite database with users, events and registrations tables
- Three sample events inserted automatically

## Requirements
- Node.js 18 or later
- npm

## Run the project in VS Code
1. Extract `CodeAlpha_Event_Registration_System.zip`.
2. Open the extracted `CodeAlpha_Event_Registration_System` folder in VS Code.
3. Open terminal: **Terminal → New Terminal**.
4. Install dependencies:
   ```bash
   npm install
   ```
5. Start the server:
   ```bash
   npm start
   ```
6. Open this URL in your browser:
   `http://localhost:3000`

The SQLite database file `events.db` is created automatically the first time the server starts.

## Demo accounts
**Organizer**
- Email: `organizer@eventhub.com`
- Password: `Organizer@123`

**User**
- Create a new account using the Sign up button.

Change the organizer password and JWT secret before deploying this project publicly. The default organizer credentials are for local demonstration only.

## API endpoints

### Authentication
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create user account |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user (token required) |

### Events
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/events` | List events |
| GET | `/api/events/:id` | Event details |
| POST | `/api/events` | Create event (organizer) |
| PUT | `/api/events/:id` | Update own event (organizer) |
| DELETE | `/api/events/:id` | Delete own event (organizer) |

### Registrations
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/registrations` | Register for an event |
| GET | `/api/registrations/my` | View own registrations |
| DELETE | `/api/registrations/:id` | Cancel own registration |
| GET | `/api/organizer/events/:id/registrations` | List attendees (organizer) |

For protected endpoints, send:
`Authorization: Bearer YOUR_JWT_TOKEN`

## Database design
- `users`: stores user profile, email, password hash and role.
- `events`: stores event information and organizer reference.
- `registrations`: links a user to an event and stores registration status.

## Test the API
You can use the browser for `GET /api/events`, or Postman for the POST/DELETE endpoints. Send JSON request bodies with `Content-Type: application/json`.

Example registration body:
```json
{ "event_id": 1 }
```

## Suggested GitHub repository name
`CodeAlpha_EventRegistrationSystem`

## Important
This is an internship/demo project. Before production use, add HTTPS, stronger secret management, rate limiting, input validation, CSRF protections if cookie auth is introduced, and proper deployment configuration.
