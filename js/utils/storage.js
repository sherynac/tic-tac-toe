const GAME_SESSIONS_KEY = "tictactoe_sessions";
const CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function generateRoomKey() {
    const randomValues = new Uint8Array(6);
    crypto.getRandomValues(randomValues);

    return Array.from(randomValues)
        .map(value => CHARACTERS[value % CHARACTERS.length])
        .join("");
}

export function getGameSessions() {
    const sessions = localStorage.getItem(GAME_SESSIONS_KEY);

    if (!sessions) return [];

    try {
        const parsedSessions = JSON.parse(sessions);
        return Array.isArray(parsedSessions) ? parsedSessions : [];
    } catch (error) {
        console.error("Failed to parse game sessions:", error);
        return [];
    }
}

export function doesGameSessionExist(roomKey) {
    return getGameSessions().some(
        session => session.roomKey === roomKey
    );
}

// Replace these in utils/storage.js (generateRoomKey, getGameSessions and doesGameSessionExist stay as they are).
// A room now has up to two sessions: one for "X" (host) and one for "O" (joiner).

export function saveGameSession(roomKey, name, role, symbol) {
    const sessions = getGameSessions();

    const newSession = {
        roomKey,
        name,
        role,
        symbol,
        joinedAt: Date.now()
    };

    // Unique per room AND symbol, so the joiner no longer overwrites the host
    const existingIndex = sessions.findIndex(
        session => session.roomKey === roomKey && session.symbol === symbol
    );

    if (existingIndex !== -1) {
        sessions[existingIndex] = newSession;
    } else {
        sessions.push(newSession);
    }

    localStorage.setItem(GAME_SESSIONS_KEY, JSON.stringify(sessions));
}

// With a symbol: that name's session. Without one: the first session for the room.
export function getGameSession(roomKey, symbol) {
    return getGameSessions().find(
        session => session.roomKey === roomKey && (!symbol || session.symbol === symbol)
    ) || null;
}

// The other name's session in the same room (same browser only)
export function getOpponentSession(roomKey, mySymbol) {
    return getGameSessions().find(
        session => session.roomKey === roomKey && session.symbol !== mySymbol
    ) || null;
}

// With a symbol: clears only that name's session. Without one: every session for the room.
export function clearGameSession(roomKey, symbol) {
    const sessions = getGameSessions().filter(
        session => !(session.roomKey === roomKey && (!symbol || session.symbol === symbol))
    );

    localStorage.setItem(GAME_SESSIONS_KEY, JSON.stringify(sessions));
}

