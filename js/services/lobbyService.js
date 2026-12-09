import {
  generateRoomKey,
  saveGameSession,
  getGameSession,
  doesGameSessionExist,
} from "../utils/storage.js";

const BASE_URL = "http://localhost:8080/TicTacToeServer/tictactoeserver";

export class RoomService {
  // Returns the reply as text. Throws on network or HTTP errors, so callers can react.
  static async getData(endpoint, params = {}) {
    const queryParams = new URLSearchParams(params);
    const url = `${BASE_URL}/${endpoint}?${queryParams}`;

    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      throw new Error(`Request failed (${response.status}): ${url}`);
    }

    const result = await response.text();
    if (endpoint !== "board" && endpoint !== "check") console.log(`RESPONSE (${endpoint}):`, result);
    return result;
  }

  static async createRoom(name) {
    const roomKey = generateRoomKey();

    const result = (await RoomService.getData("createGame", { key: roomKey })).trim();
    if (result !== "X") {
      throw new Error("That room code is already taken. Try another.");
    }

    saveGameSession(roomKey, name, "name", result);
    console.log("SAVED SESSION", getGameSession(roomKey));

    return { roomKey, name, role: "player", symbol: result };
  }

  static async joinRoom({ roomKey, name }) {
    if (!doesGameSessionExist(roomKey)) {
      throw new Error("Room does not exist.");
    }

    const result = (await RoomService.getData("createGame", { key: roomKey })).trim();

    if (result === "O") {
      saveGameSession(roomKey, name, "player", result);
      return { name, roomKey, role: "name", symbol: result };
    }

    throw new Error("Unable to join room.");
  }

  // Watch a room you created until a second player joins. Returns a function that stops watching.
  static async waitNames(roomKey, onnameJoined, intervalMs = 2000) {
    const timer = setInterval(async () => {
      try {
        const result = await RoomService.getData("check", { key: roomKey });
        if (result.trim() === "true") {
          clearInterval(timer);
          onnameJoined(result);
        }
      } catch (error) {
        console.error("Room check failed:", error);
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }

  static async makeMove(roomKey, tile, x, y) {
    if (tile !== "X" && tile !== "O") throw new Error(`Invalid tile: ${tile}`);
    if (![x, y].every((n) => Number.isInteger(n) && n >= 0 && n <= 2)) {
      throw new Error(`Invalid position: x=${x}, y=${y}`);
    }

    const result = await RoomService.getData("move", { key: roomKey, tile, x, y });
    console.log("MOVE RESULT:", result);
    return result;
  }

  // Board text -> array of 9: null | 0 (X) | 1 (O). Index = y * 3 + x.
  // Returns null when there is no board right now (game not started / being reset).
  static parseBoard(text) {
    const raw = String(text ?? "").trim();

    if (raw === "[GAME NOT YET STARTED]") return null;

    const toOwner = (value) => {
      const symbol = String(value ?? "").trim().toUpperCase();
      return symbol === "X" ? 0 : symbol === "O" ? 1 : null;
    };

    if (raw.includes(":")) {
      const cells = raw.split(":");
      if (cells.length === 10 && cells[9] === "") return cells.slice(0, 9).map(toOwner);
    }

    try {
      let data = JSON.parse(raw);
      if (data && !Array.isArray(data) && data.board) data = data.board;
      if (Array.isArray(data) && data.flat().length === 9) return data.flat().map(toOwner);
    } catch {
      // not JSON, fall through to plain text
    }

    const tokens = raw.includes(",")
      ? raw.replace(/[;|/\n]+/g, ",").split(",")
      : raw.replace(/[\s;|/]+/g, "").split("");

    if (tokens.length !== 9) {
      throw new Error(`Unexpected board format: "${raw}"`);
    }
    return tokens.map(toOwner);
  }

  // Poll the board. onBoard gets an array of 9, or null when there is no board right now.
  // Returns a function that stops watching.
static watchBoard(roomKey, onBoard, intervalMs = 1500, onError = null) {
  let stopped = false;
  let timer = null;

  const poll = async () => {
    if (stopped) return;

    try {
      const text = await RoomService.getData("board", { key: roomKey });
      if (!stopped) onBoard(RoomService.parseBoard(text));
    } catch (error) {
      console.error("Board check failed:", error);
      if (!stopped && onError) onError(error);
    }

    if (!stopped) timer = setTimeout(poll, intervalMs);
  };

  poll();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

  // Wipes the game on the server (used for leaving and as the first step of a rematch)
// Wipes the game on the server. keepalive lets the request finish even while the tab is closing.
static async leaveGame(roomKey) {
  const params = new URLSearchParams({ key: roomKey });
  const response = await fetch(`${BASE_URL}/reset?${params}`, { method: "GET", keepalive: true });
  return response.text();
}

  static async leaveRoom(roomKey) {
    return RoomService.leaveGame(roomKey);
  }

  // Rematch under the SAME room key: wipe, then create the game again for both players.
  // The first createGame call returns "X" and the second "O", the same as host and join do.
  static async resetBoard(roomKey) {
    await RoomService.leaveGame(roomKey);

    const first = (await RoomService.getData("createGame", { key: roomKey })).trim();
    const second = (await RoomService.getData("createGame", { key: roomKey })).trim();
    if (first !== "X" || second !== "O") {
      throw new Error(`Rematch setup failed (got "${first}" then "${second}")`);
    }

    const text = await RoomService.getData("board", { key: roomKey });
    return RoomService.parseBoard(text) !== null;
  }
}