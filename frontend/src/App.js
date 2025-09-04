import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';

const socket = io(`${process.env.REACT_APP_API_URL}`);

function useLocalStorage(key, initial) {
  const [val, setVal] = useState(() => {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : initial;
  });
  useEffect(() => {
    console.log(process.env.REACT_APP_API_URL)
    localStorage.setItem(key, JSON.stringify(val));
  }, [key, val]);
  return [val, setVal];
}

const styles = {
  container: { padding: 40, maxWidth: 600, margin: 'auto', fontFamily: 'Arial, sans-serif' },
  input: { width: '100%', padding: 10, marginBottom: 12, fontSize: 16, borderRadius: 5, border: '1px solid #ccc' },
  button: { padding: '10px 20px', fontSize: 16, margin: '8px 4px 12px 0', cursor: 'pointer', borderRadius: 5, border: 'none', backgroundColor: '#007BFF', color: 'white' },
  buttonDisabled: { backgroundColor: '#999', cursor: 'not-allowed' },
  pollOption: { padding: 20, border: '1px solid #ddd', borderRadius: 8, flex: 1, minWidth: 120, textAlign: 'center' },
  header: { textAlign: 'center', marginBottom: 30 },
  votesCount: { fontSize: 24, fontWeight: 'bold', margin: '12px 0' },
  smallText: { fontSize: 14, color: '#666', marginTop: 16 },
  voteInfo: { marginTop: 20, fontWeight: 'bold' },
  errorText: { color: 'red', marginTop: 12 },
  optionsWrapper: { display: 'flex', gap: 20 }
};

function App() {
  const [username, setUsername] = useLocalStorage("poll-username", "");
  const [roomCode, setRoomCode] = useLocalStorage("poll-roomcode", "");
  const [joined, setJoined] = useState(false);
  const [roomState, setRoomState] = useState(null);
  const [voted, setVoted] = useLocalStorage("poll-voted", false);
  const [optionIdx, setOptionIdx] = useLocalStorage("poll-optionIdx", null);
  const [timer, setTimer] = useState(60);

  const [newQuestion, setNewQuestion] = useState("");
  const [optionInputs, setOptionInputs] = useState(["", ""]);

  useEffect(() => {
    if (roomCode) {
      socket.on('roomUpdate', (state) => {
        setRoomState(state);
      });
    }
    return () => {
      socket.off('roomUpdate');
    };
  }, [roomCode]);

  useEffect(() => {
    let interval;
    if (roomState?.startTime) {
      interval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - roomState.startTime) / 1000);
        setTimer(60 - elapsed > 0 ? 60 - elapsed : 0);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [roomState]);

  function handleCreateRoom() {
    if (!username.trim() || !newQuestion.trim() || optionInputs.filter(o => o.trim()).length < 2) {
      return alert("Enter your name, question, and at least two options");
    }
    socket.emit('createRoom', {
      username: username.trim(),
      question: newQuestion.trim(),
      options: optionInputs.filter(o => o.trim())
    }, ({ code, question, options, startTime, error }) => {
      if (error) return alert(error);
      setRoomCode(code);
      setJoined(true);
      setVoted(false);
      setOptionIdx(null);
      setRoomState({ question, options, votes: Array(options.length).fill(0), startTime });
      setTimer(60);
    });
  }

  function handleJoinRoom() {
    if (!username.trim() || !roomCode.trim()) {
      return alert("Enter your name and room code");
    }
    socket.emit('joinRoom', { code: roomCode.trim(), username: username.trim() }, ({ question, options, startTime, error }) => {
      if (error) return alert(error);
      setJoined(true);
      setVoted(false);
      setOptionIdx(null);
      setRoomState({ question, options, votes: Array(options.length).fill(0), startTime });
      setTimer(60);
    });
  }

  function handleVote(idx) {
    if (!roomCode || !username) return;
    socket.emit('vote', { code: roomCode, username, optionIndex: idx }, (res) => {
      if (res.error) return alert(res.error);
      setVoted(true);
      setOptionIdx(idx);
    });
  }

  function votedAlready() {
    return voted || (roomState?.votedUsers && roomState.votedUsers.includes(username));
  }

  function addOptionInput() {
    setOptionInputs([...optionInputs, ""]);
  }

  // Leave room / go back handler
  function handleLeaveRoom() {
    setJoined(false);
    setRoomCode("");
    setRoomState(null);
    setVoted(false);
    setOptionIdx(null);
    setNewQuestion("");
    setOptionInputs(["", ""]);
    setTimer(60);
  }

  if (!joined) {
    return (
      <div style={styles.container}>
        <h1 style={styles.header}>Create or Join a Poll Room</h1>

        <input
          style={styles.input}
          placeholder="Your name"
          value={username}
          onChange={e => setUsername(e.target.value)}
        />

        <input
          style={styles.input}
          placeholder="Poll question"
          value={newQuestion}
          onChange={e => setNewQuestion(e.target.value)}
        />

        {optionInputs.map((opt, i) => (
          <input
            key={i}
            style={styles.input}
            value={opt}
            onChange={e => {
              const arr = [...optionInputs];
              arr[i] = e.target.value;
              setOptionInputs(arr);
            }}
            placeholder={`Option ${i + 1}`}
          />
        ))}

        <button style={styles.button} onClick={addOptionInput}>Add Option</button>

        <button style={styles.button} onClick={handleCreateRoom}>Create Room</button>

        <hr style={{ margin: '30px 0' }} />

        <input
          style={styles.input}
          placeholder="Room Code"
          value={roomCode}
          onChange={e => setRoomCode(e.target.value.toUpperCase())}
        />

        <button style={styles.button} onClick={handleJoinRoom}>Join Room</button>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.header}>Live Poll: {roomState?.question}</h1>

      <p>Room Code: <b>{roomCode}</b></p>
      <p>Timer: {timer} second{timer !== 1 ? 's' : ''}</p>

      <div style={styles.optionsWrapper}>
        {roomState?.options.map((o, i) => (
          <div key={i} style={styles.pollOption}>
            <h2>{o}</h2>
            <p style={styles.votesCount}>{roomState.votes?.[i] || 0} votes</p>
            <button
              style={{
                ...styles.button,
                ...(votedAlready() || timer <= 0 ? styles.buttonDisabled : {})
              }}
              disabled={votedAlready() || timer <= 0}
              onClick={() => handleVote(i)}
            >
              {votedAlready() && optionIdx === i ? "VOTED" : "VOTE"}
            </button>
          </div>
        ))}
      </div>

      {votedAlready() && <p style={styles.voteInfo}>You voted: <b>{roomState.options[optionIdx]}</b></p>}
      {timer <= 0 && <p style={styles.errorText}>Voting ended!</p>}

      <p style={styles.smallText}>Users in Room: {roomState?.users?.join(', ')}</p>

      <button style={{ ...styles.button, backgroundColor: '#dc3545', marginTop: 30 }} onClick={handleLeaveRoom}>
        Leave Room
      </button>
    </div>
  );
}

export default App;
