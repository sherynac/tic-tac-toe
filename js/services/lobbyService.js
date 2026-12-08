import { generateRoomKey, saveGameSession } from "./storage.js";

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

  static async createRoom({ tusokName }) {
    let roomKey = generateRoomKey();
    console.log("GENERATED KEY: ", roomKey);

    const result = await RoomService.getData("createGame", { key: roomKey });

    if (result !== "X") {
      throw new Error("That room code is already taken. Try another.");
    }

    return roomKey;
  }

  static async joinRoom({ tusokName, roomKey }) {
    try {
      const body = await RoomService.getData("createGame".join(roomKey), {
        notFoundMessage: "Room not found. Double-check and try again.",
      });

      if (RoomService.isGameStarted(200, body)) {
        return { tusokName, roomCode: code, role: "spectator", symbol: null };
      }

      if (result == "O") {
        return { tusokName, roomCode: code, role: "player", symbol };
      }
    } catch (error) {
      // Backend refused with an error status because the room already has 2 players
      if (error.code === "GAME_STARTED") {
        // TODO(backend): if spectators need their own endpoint (e.g. /rooms/:code/spectate), call it here
        return { tusokName, roomCode: code, role: "spectator", symbol: null };
      }
      throw error;
    }
  }

  // Watch a room you created until a second player joins. Returns a function that stops watching.

  static waitPlayers(roomKey, onPlayerJoined, intervalMs = 2000) {
    console.log("Call to ", roomKey);
    const timer = setInterval(async () => {
      try {
        const result = await RoomService.getData("check", {key: roomKey});

        console.log("ENTERED PLAYER: ", result)
        console.log("TYPE:", typeof result);


        if (result.trim() == "true") {
          clearInterval(timer);
          onPlayerJoined(result);
        }
      } catch (error) {
        console.error("Room check failed:", error);
      }
    }, intervalMs);

    console.log("CHECKING WAIT PLAYERS")
    return () => clearInterval(timer);
  }

  // Leave (or close) a room.
  static async leaveRoom(roomCode) {
    // TODO(backend): confirm the endpoint and method
    return RoomService.request(ENDPOINTS.leave(roomCode), {
      method: "POST",
    });
  }
}
