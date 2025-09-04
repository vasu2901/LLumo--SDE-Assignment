const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
const server = http.createServer(app);

const io = new Server(server, { cors: { origin: "*" } });

const rooms = {}; // { roomCode: { question, options, votes, users, startTime } }

function createRoomCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on('connection', (socket) => {
    socket.on('createRoom', ({ username, question, options }, cb) => {
        if (!question || !options || options.length < 2)
            return cb({ error: "Question and at least two options are required" });
        const code = createRoomCode();
        rooms[code] = {
            question,
            options, // options = ["Pizza", "Burger"]
            votes: {}, // username: optionIndex
            users: [username],
            startTime: Date.now()
        };
        socket.join(code);
        cb({ code, question, options, startTime: rooms[code].startTime });
        io.to(code).emit('roomUpdate', getRoomState(code));
    });


    socket.on('joinRoom', ({ code, username }, cb) => {
        if (!rooms[code]) return cb({ error: "Room not found" });
        if (!rooms[code].users.includes(username)) {
            rooms[code].users.push(username);
        }
        socket.join(code);
        cb({ code, question: rooms[code].question, options: rooms[code].options, startTime: rooms[code].startTime });
        io.to(code).emit('roomUpdate', getRoomState(code));
    });

    socket.on('vote', ({ code, username, optionIndex }, cb) => {
        const room = rooms[code];
        if (!room) return cb({ error: "Room not found" });
        const now = Date.now();
        if (now - room.startTime > 60000) {
            return cb({ error: "Voting ended" });
        }
        if (room.votes[username] !== undefined) {
            return cb({ error: "Already voted" });
        }
        room.votes[username] = optionIndex;
        io.to(code).emit('roomUpdate', getRoomState(code));
        cb({ success: true });
    });
});

function getRoomState(code) {
    const room = rooms[code];
    if (!room) return null;
    const voteCounts = [0, 0];
    for (let user in room.votes) {
        voteCounts[room.votes[user]]++;
    }
    return {
        question: room.question,
        options: room.options,
        votes: voteCounts,
        users: room.users,
        votedUsers: Object.keys(room.votes),
        startTime: room.startTime
    };
}

server.listen(8000, () => {
    console.log("Server listening on http://localhost:8000");
});
