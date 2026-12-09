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

  static async getBoard(name) {
    let roomKey = generateRoomKey();
    console.log("GENERATED KEY: ", roomKey);

    const result = await RoomService.getData("createGame", { key: roomKey });

    if (result !== "X") {
      throw new Error("That room code is already taken. Try another.");
    }

    saveGameSession(roomKey, name, "name");
    console.log("CHECKING SAVED SESSION");
    console.log(getGameSession(roomKey));

    return { roomKey, role: "name", symbol: result };
  }

  // Leave (or close) a room.
  static async leaveRoom(roomKey) {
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

  // TODO: "move" is a placeholder, use the real endpoint name from your Postman collection
  const result = await RoomService.getData("move", { key: roomKey, tile, y, x });
  console.log("MOVE RESULT:", result);
  return result;   // the server's reply as text (getData already throws on HTTP errors)
}

}
