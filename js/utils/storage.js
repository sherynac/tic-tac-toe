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

export function saveGameSession(roomKey, playerName, role) {
    const sessions = getGameSessions();

    const newSession = {
        roomKey,
        playerName,
        role,
        joinedAt: Date.now()
    };

    const existingIndex = sessions.findIndex(
        session => session.roomKey === roomKey
    );

    if (existingIndex !== -1) {
        sessions[existingIndex] = newSession;
    } else {
        sessions.push(newSession);
    }

    localStorage.setItem(
        GAME_SESSIONS_KEY,
        JSON.stringify(sessions)
    );
}

export function getGameSession(roomKey) {
    return getGameSessions().find(
        session => session.roomKey === roomKey
    ) || null;
}

export function clearGameSession(roomKey) {
    const sessions = getGameSessions().filter(
        session => session.roomKey !== roomKey
    );

    localStorage.setItem(
        GAME_SESSIONS_KEY,
        JSON.stringify(sessions)
    );
}