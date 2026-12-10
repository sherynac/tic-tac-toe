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
    return result;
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
    clearGameSession(roomKey);
    return ApiClient.getData("reset", { key: roomKey }, { keepalive: true });
  }
}
