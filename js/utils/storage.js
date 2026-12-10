const GAME_SESSIONS_KEY = "tictactoe_sessions";
const CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const ACTIVE_KEY = "tictactoe_active";

export function generateRoomKey() {
  const randomValues = new Uint8Array(6);
  crypto.getRandomValues(randomValues);

  return Array.from(randomValues)
    .map((value) => CHARACTERS[value % CHARACTERS.length])
    .join("");
}

export const saveActiveGame = (data) =>
  sessionStorage.setItem(ACTIVE_KEY, JSON.stringify(data));

export const clearActiveGame = () => sessionStorage.removeItem(ACTIVE_KEY);

export const loadActiveGame = () => {
  try {
    return JSON.parse(sessionStorage.getItem(ACTIVE_KEY));
  } catch {
    return null;
  }
};

export function clearGameSession(roomKey, symbol) {
  const sessions = getGameSessions().filter(
    (session) =>
      !(session.roomKey === roomKey && (!symbol || session.symbol === symbol)),
  );

  localStorage.setItem(GAME_SESSIONS_KEY, JSON.stringify(sessions));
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
  return getGameSessions().some((session) => session.roomKey === roomKey);
}

export function saveGameSession(roomKey, name, role, symbol) {
  const sessions = getGameSessions();

  const newSession = {
    roomKey,
    name,
    role,
    symbol,
    joinedAt: Date.now(),
  };

  const existingIndex = sessions.findIndex(
    (session) => session.roomKey === roomKey && session.symbol === symbol,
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
  return (
    getGameSessions().find(
      (session) =>
        session.roomKey === roomKey && (!symbol || session.symbol === symbol),
    ) || null
  );
}

// The other name's session in the same room (same browser only)
export function getOpponentSession(roomKey, mySymbol) {
  return (
    getGameSessions().find(
      (session) => session.roomKey === roomKey && session.symbol !== mySymbol,
    ) || null
  );
}
