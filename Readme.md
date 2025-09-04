# Live Poll Battle

A real-time poll application supporting poll rooms, voting, and instant live updates.

## Features

- Create poll rooms or join via code
- Unique name, no password
- Real-time vote result updates for all users using Socket.io
- One vote per user enforced across refreshes (localStorage)
- 60-second voting timer for each room
- Prevent re-voting and indicate user vote
- Backend stores state in-memory (no database)

## Setup

1. Launch backend:
cd server
npm install
node index.js

2. Launch frontend:
cd client
npm install
npm start


3. Open client at http://localhost:3000, backend runs on http://localhost:8000

## Architecture

- Rooms are created and managed in-memory on the backend.
- Frontends connect via Socket.io, sending create/join actions and votes.
- Each vote updates the room-state and triggers a broadcast to all room participants.
- LocalStorage is used to persist user identity and vote, preventing repeat votes after refresh.
- Timer logic is managed server-side for consistency.