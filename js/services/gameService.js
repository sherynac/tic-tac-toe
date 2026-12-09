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
  static async leaveRoom(roomCode) {
    // TODO(backend): confirm the endpoint and method
    return RoomService.getData(ENDPOINTS.leave(roomCode), {
      method: "POST",
    });
  }
}
