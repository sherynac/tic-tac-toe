import { parseBoard } from "../utils/Parser.js";
import { clearGameSession } from "../utils/Storage.js";
import { ApiClient } from "./apiClient.js";

export class GameService {
  static async getBoard(roomKey) {
    const text = await ApiClient.getData("board", {
      key: roomKey,
    });

    return parseBoard(text);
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
    return result;
  }

  // Poll the board. onBoard gets an array of 9, or null when there is no board right now.
  // Returns a function that stops watching.
  static watchBoard(roomKey, onBoard, intervalMs = 1500, onError = null) {
    let stopped = false;
    let timer = null;

    const poll = async () => {
      if (stopped) {
        return;
      }

      try {
        const text = await ApiClient.getData("board", { key: roomKey });
        if (!stopped) {
          onBoard(parseBoard(text));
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
    await ApiClient.getData("reset", { key: roomKey });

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
    console.log("ROOM KEY", roomKey);
    console.table(
      JSON.parse(localStorage.getItem("tictactoe_sessions") ?? "[]"),
    );
    clearGameSession(roomKey);
    console.table(
      JSON.parse(localStorage.getItem("tictactoe_sessions") ?? "[]"),
    );
    return ApiClient.getData("reset", { key: roomKey }, { keepalive: true });
  }
}
