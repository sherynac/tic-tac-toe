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

    return { roomKey, name, role: "name", symbol: result };
  }

  static async joinRoom({ roomKey, name }) {
    try {
      // 1. Check if the room exists in local game sessions
      if (!doesGameSessionExist(roomKey)) {
        throw new Error("Room does not exist.");
      }

      // 2. Ask the backend to join the room
      const body = await RoomService.getData(
        "createGame",
        { key: roomKey },
        {
          notFoundMessage: "Room not found. Double-check and try again.",
        },
      );

      // 3. Check the backend response
      if (body === "O") {
        return {
          name,
          roomKey,
          role: "name",
          symbol: body,
        };
      }

      throw new Error("Unable to join room.");
    } catch (error) {

      throw error;
    }
  }

  // Watch a room you created until a second name joins. Returns a function that stops watching.
  static waitnames(roomKey, onnameJoined, intervalMs = 2000) {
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

  // Leave (or close) a room.
  static async leaveRoom(roomCode) {
    // TODO(backend): confirm the endpoint and method
    return RoomService.getData(ENDPOINTS.leave(roomCode), {
      method: "POST",
    });
  }
}
