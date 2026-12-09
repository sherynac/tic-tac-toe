import {
  generateRoomKey,
  saveGameSession,
  getGameSessions,
  getGameSession,
  doesGameSessionExist,
} from "../utils/storage.js";

import {
  parseBoard
} from "../utils/format.js";

import { ApiClient } from "./apiClient.js";

export class GameService {
  static async getBoard(name) {
    let roomKey = generateRoomKey();
    console.log("GENERATED KEY: ", roomKey);

    const result = await ApiClient.getData("createGame", { key: roomKey });

    if (result !== "X") {
      throw new Error("That room code is already taken. Try another.");
    }

    saveGameSession(roomKey, name, "name");
    console.log("CHECKING SAVED SESSION");
    console.log(getGameSession(roomKey));

    return { roomKey, role: "name", symbol: result };
  }

  static async makeMove(roomKey, tile, x, y) {
    if (tile !== "X" && tile !== "O") {
      throw new Error(`Invalid tile: ${tile}`);
    }

    if (![x, y].every((n) => Number.isInteger(n) && n >= 0 && n <= 2)) {
      throw new Error(`Invalid position: x=${x}, y=${y}`);
    }

    const result = await ApiClient.getData("move", {
      key: roomKey,
      tile,
      y,
      x,
    });
    console.log("MOVE RESULT:", result);
    return result; // the server's reply as text (getData already throws on HTT)
  }

  // Poll the board. onBoard gets an array of 9, or null when there is no board right now.
  // Returns a function that stops watching.
  static async watchBoard(roomKey, onBoard, intervalMs = 1500, onError = null) {
    let stopped = false;
    let timer = null;

    const poll = async () => {
      if (stopped) {
        return;
      }

      try {
        const text = await ApiClient.getData("board", { key: roomKey });
        if (!stopped) {
          onBoard(this.parseBoard(text));
        }
      } catch (error) {
        console.error("Board check failed:", error);
        if (!stopped && onError) {
          onError(error);
        }
      }

      if (!stopped) timer = setTimeout(poll, intervalMs);
    };

    poll();

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }

  static async resetBoard(roomKey) {
    await this.leaveGame(roomKey);

    const first = (
      await ApiClient.getData("createGame", { key: roomKey })
    ).trim();
    const second = (
      await ApiClient.getData("createGame", { key: roomKey })
    ).trim();
    if (first !== "X" || second !== "O") {
      throw new Error(`Rematch setup failed (got "${first}" then "${second}")`);
    }

    const text = await ApiClient.getData("board", { key: roomKey });
    return parseBoard(text) !== null;
  }

  static async leaveGame(roomKey) {
    const params = new URLSearchParams({ key: roomKey });
    const response = await fetch(`${BASE_URL}/reset?${params}`, { method: "GET", keepalive: true });
    return response.text();
  }
}
