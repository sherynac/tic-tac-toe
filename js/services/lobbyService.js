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

    const result = await RoomService.getData("createGame", { key: roomKey });

    if (result !== "X") {
      throw new Error("That room code is already taken. Try another.");
    }

    saveGameSession(roomKey, name, "player");
    console.log("CHECKING SAVED SESSION");
    console.log(getGameSession(roomKey));

    return { roomKey, role: "player", symbol: result };
  }

  static async joinRoom({ roomKey, name }) {
    try {
      // console.log("CHECKING GAME SESSIONS");
      // const sessions = getGameSessions();
      // console.log("Sessions:", sessions);

      // const exists = sessions.some((session) => {
      //   console.log("STORED ROOM KEY:", session.roomKey);
      //   console.log("CHECKING KEY: ", roomKey);
      //   console.log("MATCH:", session.roomKey === roomKey);

      //   return session.roomKey === roomKey;
      // });

      // console.log("Does session exist?", exists);

      // console.log(sessions);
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
          role: "player",
          symbol: body,
        };
      }

      throw new Error("Unable to join room.");
    } catch (error) {

      throw error;
    }
  }

  // Watch a room you created until a second player joins. Returns a function that stops watching.

  static waitPlayers(roomKey, onPlayerJoined, intervalMs = 2000) {
    console.log("Call to ", roomKey);
    const timer = setInterval(async () => {
      try {
        const result = await RoomService.getData("check", { key: roomKey });

        console.log("ENTERED PLAYER: ", result);
        console.log("TYPE:", typeof result);

        if (result.trim() == "true") {
          clearInterval(timer);
          onPlayerJoined(result);
        }
      } catch (error) {
        console.error("Room check failed:", error);
      }
    }, intervalMs);

    console.log("CHECKING WAIT PLAYERS");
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
