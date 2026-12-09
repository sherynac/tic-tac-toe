import {
  generateRoomKey,
  saveGameSession,
  getGameSessions,
  getGameSession,
  doesGameSessionExist,
} from "../utils/storage.js";

const BASE_URL = "http://localhost:8080/TicTacToeServer/tictactoeserver";

export class RoomService {
  static async getData(endpoint, params = {}) {
    try {
      const queryParams = new URLSearchParams(params);
      const url = `${BASE_URL}/${endpoint}?${queryParams}`;

      // 3. Make the GET request
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Request failed (${response.status}): ${url}`);
      }

      const result = await response.text();

      console.log("RESPONSE:", result);

      return result;
    } catch (error) {
      console.error("Fetch failed:", error);
    }
  }

  static async createRoom(name) {
    let roomKey = generateRoomKey();
    console.log("GENERATED KEY: ", roomKey);
    console.log("HOST name", name);

    const result = await RoomService.getData("createGame", { key: roomKey });

    if (result !== "X") {
      throw new Error("That room code is already taken. Try another.");
    }

    saveGameSession(roomKey, name, "name", result);
    console.log("CHECKING SAVED SESSION");
    console.log(getGameSession(roomKey));

    return { roomKey, name, role: "player", symbol: result };
  }

  static async joinRoom({ roomKey, name }) {
    try {
      // 1. Check if the room exists in local game sessions
      if (!doesGameSessionExist(roomKey)) {
        throw new Error("Room does not exist.");
      }

      // 2. Ask the backend to join the room
      const result = await RoomService.getData(
        "createGame",
        { key: roomKey },
        {
          notFoundMessage: "Room not found. Double-check and try again.",
        },
      );

      // 3. Check the backend response
      if (result === "O") {
        saveGameSession(roomKey, name, "player", result);
        console.log("CHECKING SAVED SESSION");
        console.log(getGameSession(roomKey));
        return {
          name,
          roomKey,
          role: "name",
          symbol: result,
        };
      }

      throw new Error("Unable to join room.");
    } catch (error) {

      throw error;
    }
  }

  // Watch a room you created until a second name joins. Returns a function that stops watching.
  static async waitNames(roomKey, onnameJoined, intervalMs = 2000) {
    console.log("Call to ", roomKey);
    const timer = setInterval(async () => {
      try {
        const result = await RoomService.getData("check", { key: roomKey });

        console.log("ENTERED name: ", result);
        console.log("TYPE:", typeof result);

        if (result.trim() == "true") {
          clearInterval(timer);
          onnameJoined(result);
        }
      } catch (error) {
        console.error("Room check failed:", error);
      }
    }, intervalMs);

    console.log("CHECKING WAIT nameS");
    return () => clearInterval(timer);
  }

  static async

  // Leave (or close) a room.
  static async leaveRoom(roomCode) {
    // TODO(backend): confirm the endpoint and method
    return RoomService.getData(ENDPOINTS.leave(roomCode), {
      method: "POST",
    });
  }

  static async makeMove(roomKey, tile, x, y) {
  if (tile !== "X" && tile !== "O") throw new Error(`Invalid tile: ${tile}`);
  if (![x, y].every((n) => Number.isInteger(n) && n >= 0 && n <= 2)) {
    throw new Error(`Invalid position: x=${x}, y=${y}`);
  }

  const result = await RoomService.getData("move", { key: roomKey, tile, x, y });
  console.log("MOVE RESULT:", result);
  return result;   // the server's reply as text (getData already throws on HTTP errors)
}

// Turn the server's board text into an array of 9 values: null | 0 (X) | 1 (O). Index = y * 3 + x.
// The server sends each cell followed by ":" and leaves empty cells blank:
//   ":::::::::"  -> empty board
//   ":::X::::::" -> X at index 3 (x = 0, y = 1)
// A few other formats are still accepted as a fallback (JSON, "XO-------", "X,O,,,,,,,").
static parseBoard(text) {
  const toOwner = (value) => {
    const symbol = String(value ?? "").trim().toUpperCase();
    return symbol === "X" ? 0 : symbol === "O" ? 1 : null;
  };

  if (text.includes(":")) {
    const cells = text.split(":");               // 9 cells + an empty piece after the last colon
    if (cells.length === 10 && cells[9] === "") return cells.slice(0, 9).map(toOwner);
  }

  try {
    let data = JSON.parse(text);
    if (data && !Array.isArray(data) && data.board) data = data.board;
    if (Array.isArray(data) && data.flat().length === 9) return data.flat().map(toOwner);
  } catch {
    // not JSON, fall through to plain text
  }

  // With commas, every comma separates one cell (so empty cells can be empty);
  // without commas, each character is one cell.
  const tokens = text.includes(",")
    ? text.replace(/[;|/\n]+/g, ",").split(",")      // "X,O,,,,,,,"  (empty = empty cell)
    : text.replace(/[\s;|/]+/g, "").split("");        // "XO-------", "XOX\nOXO\nOXO"

  if (tokens.length !== 9) {
    throw new Error(`Unexpected board format: "${text}"`);
  }
  return tokens.map(toOwner);
}

// Poll the board and hand every reply to onBoard as an array of 9. Returns a function that stops watching.
// Both players run this, which is how each one sees the other's moves.
static watchBoard(roomKey, onBoard, intervalMs = 1500) {
  let stopped = false;
  let timer = null;

  const poll = async () => {
    if (stopped) return;

    try {
      const text = await RoomService.getData("board", { key: roomKey });
      if (!stopped) onBoard(RoomService.parseBoard(text));
    } catch (error) {
      console.error("Board check failed:", error);
    }

    if (!stopped) timer = setTimeout(poll, intervalMs);   // next poll only after this one finished
  };

  poll();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}


}
