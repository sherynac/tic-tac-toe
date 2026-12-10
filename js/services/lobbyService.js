import {
  generateRoomKey,
  saveGameSession,
  getGameSession,
  doesGameSessionExist,
  clearGameSession,
} from "../utils/Storage.js";
import { ApiClient } from "./apiClient.js";
import { GameService } from "./GameService.js";

export class LobbyService {
  static async createRoom(name) {
    const roomKey = generateRoomKey();

    const result = (
      await ApiClient.getData("createGame", { key: roomKey })
    ).trim();
    if (result !== "X") {
      throw new Error("That room code is already taken. Try another.");
    }

    saveGameSession(roomKey, name, "player", result);
    console.log("SAVED SESSION", getGameSession(roomKey));

    return { roomKey, name, role: "player", symbol: result };
  }

  static async joinRoom({ roomKey, name }) {
    if (!doesGameSessionExist(roomKey)) {
      throw new Error("Room does not exist.");
    }

    const result = (
      await ApiClient.getData("createGame", { key: roomKey })
    ).trim();

    console.log("RESULT OF JOIN IS ", result);

    if (result === "O") {
      console.log("RESULT IS O");
      saveGameSession(roomKey, name, "player", result);
      return { name, roomKey, role: "player", symbol: result };
    }

    // Check if there is a board
    const board = await GameService.getBoard(roomKey);
    if (board !== null) {
      console.log("EMPTY BOARD");
      return { name, roomKey, role: "spectator" };
    }

    throw new Error("Unable to join room.");
  }

  // Watch a room you created until a second player joins. Returns a function that stops watching.
  static async waitPlayers(roomKey, onnameJoined, intervalMs = 2000) {
    const timer = setInterval(async () => {
      try {
        const result = await ApiClient.getData("check", { key: roomKey });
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

  // Wipes the game on the server. keepalive lets the request finish even while the tab is closing.
  static async leaveRoom(roomKey) {
    const params = new URLSearchParams({ key: roomKey });
    const response = await ApiClient.getData("reset", { key: roomKey });
    console.log("ROOM KEY", roomKey);
    console.table(
      JSON.parse(localStorage.getItem("tictactoe_sessions") ?? "[]"),
    );
    clearGameSession(roomKey);
    console.table(
      JSON.parse(localStorage.getItem("tictactoe_sessions") ?? "[]"),
    );
    return response;
  }
}
