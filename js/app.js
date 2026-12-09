import { Home } from "./pages/Home.js";
import { Modal } from "./components/Modal.js";
import { Lobby } from "./pages/Lobby.js";
import { Game } from "./pages/Game.js";
import { LobbyService } from "./services/LobbyService.js";
import { GameService } from "./services/GameService.js";
import { getOpponentSession } from "./utils/storage.js";

export class App {
  constructor() {
    this.current = null;
    this.home = null;
    this.lobby = null;
    this.game = null;
    this.roomKey = null; // room of the running game
    this.leaveModal = null; // the "Leave game?" confirmation, if open
    this.opponentLeftShown = false;
    this.spectating = false;
    this.stopBoardWatch = null; // stops the board polling
    this.moveChannel = null; // tells the other tab right after a move (same browser only)
  }

  start() {
    this.registerPageExitListener();
    this.registerPageRestoreListener();
    this.showHome();
  }

  // Application navigation
  show(page) {
    this.current?.remove();
    this.current = page;
    page.render();
  }

  // Page Listeners
  registerPageExitListener() {
    window.addEventListener("pagehide", () => {
      if (!this.game || this.spectating) {
        return;
      }
      if (this.moveChannel) {
        this.moveChannel.postMessage("left");
      }

      GameService.leaveGame(this.roomKey).catch(() => {});
    });
  }

  registerPageRestoreListener() {
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        location.reload();
      }
    });
  }

  // Menu Calls
  showHome() {
    console.log("")
    this.home = new Home({
      onCreate: () => this.showCreateRoom(),
      onJoin: () => this.showJoinRoom(),
    });
    this.show(this.home);
  }

  backToMenu = () => {
    this.lobby?.remove();
    this.lobby = null;

    this.showHome();
  };

  // Lobby Calls
  showCreateRoom() {
    this.home.remove();
    this.lobby = new Lobby({this.backToMenu, (room = {}) =>
      this.showWaitingRoom(room)
    );
    this.lobby.renderHost("app");
  }

  showJoinRoom = () => {
    this.home.remove();
    this.lobby = new Lobby(this.backToMenu, (result) => this.showGame(result));
    this.lobby.renderJoin("app");
  };

  showWaitingRoom = (room) => {
    this.lobby.remove();
    this.lobby = new Lobby(
      () => {
        const leaveModal = new Modal(
          "Return to Menu?",
          "Room code will be invalid",
          "Return",
          "Cancel",
          () => {
            this.backToMenu();
            LobbyService.leaveRoom(room.roomKey).catch((error) =>
              console.error("Failed to leave room:", error)
            );
          }
        );
        leaveModal.render("app");
      },
      () => {
        // Second player joined. The host is always X.
        this.showGame({
          roomKey: room.roomKey,
          name: room.name,
          symbol: room.symbol ?? "X",
          role: "player",
        });
      },
      room
    );
    this.lobby.renderWait("app");
  };

  // ---- game ----

  // Stops polling and removes the game screen (and any open result modal)
  stopGame = () => {
    if (this.stopBoardWatch) {
      this.stopBoardWatch();
      this.stopBoardWatch = null;
    }
    if (this.moveChannel) {
      this.moveChannel.close();
      this.moveChannel = null;
    }
    if (this.game) {
      this.game.destroy();
      this.game = null;
    }
  };

  leaveToMenu = (roomKey) => {
    if (this.leaveModal) {
      this.leaveModal.close();
      this.leaveModal = null;
    }
    if (this.moveChannel) this.moveChannel.postMessage("left"); // instant notice (same browser)
    this.stopGame();
    GameService.leaveGame(roomKey).catch(
      (error) => console.error("Failed to leave game:", error) // the server reset is the notice for other devices
    );
    this.showHome();
  };

  // Polls the room. A missing board or a failed request 4 times in a row = the room is gone.
  startWatching = (roomKey) => {
    let missing = 0;

    const countMissing = () => {
      if (this.game?.isResetting) {
        missing = 0;
        return;
      } // we are the one running a rematch
      if (++missing >= 4) this.showOpponentLeft(); // about 6 seconds
    };

    this.stopBoardWatch = GameService.watchBoard(
      roomKey,
      (latest) => {
        if (!this.game) return;
        if (latest === null) {
          countMissing();
          return;
        }
        missing = 0;
        this.game.applyBoard(latest);
      },
      1500,
      countMissing // failed requests count too
    );
  };

  // gameData: { roomKey, name, symbol: "X" | "O" }
  showGame = async (gameData) => {
    const { roomKey } = gameData;
    this.roomKey = roomKey;
    this.opponentLeftShown = false;
    this.spectating = false;

    try {
      const boardText = await GameService.getData("board", { key: roomKey });
      const cells = GameService.parseBoard(boardText) ?? Array(9).fill(null);

      if (this.lobby) {
        this.lobby.remove();
        this.lobby = null;
      }

      const mySlot = gameData.symbol === "X" ? 0 : 1; // X = P1 (isaw), O = P2 (kwek-kwek)

      const DEFAULT_NAMES = ["Isaw Master", "Quick Quick"];
      const opponent = getOpponentSession(roomKey, gameData.symbol);

      const players = [{ points: 0 }, { points: 0 }];
      players[mySlot].name = gameData.name ?? DEFAULT_NAMES[mySlot];
      players[1 - mySlot].name =
        opponent?.playerName ?? opponent?.name ?? DEFAULT_NAMES[1 - mySlot];

      this.game = new Game({
        roomKey,
        players,
        mySlot,
        rounds: 1,

        // Top-bar "Lobby" button: ask first
        onBack: () => {
          this.leaveModal = new Modal(
            "Leave game?",
            "The game will end for both players",
            "Stay",
            "Leave",
            () => this.leaveToMenu(roomKey)
          );
          this.leaveModal.render("app");
        },

        // "Leave" in the result modal: the round is over, no confirmation needed
        onLeave: () => this.leaveToMenu(roomKey),

        // "Play again": new board on the server, same room, scores kept
        onPlayAgain: async () => {
          const text = await GameService.getData("board", { key: roomKey });
          const latest = GameService.parseBoard(text);

          // No board: either the opponent is mid-reset or the room is gone.
          // Fail, so the modal stays. A new board will reset it, otherwise the poll shows "Opponent left".
          if (latest === null) return false;

          const finished = this.game.board;
          if (latest.some((c, i) => c !== finished[i])) return true; // the other player already reset

          const result = await GameService.resetBoard(roomKey);
          if (this.moveChannel) this.moveChannel.postMessage("moved");
          return result;
        },

        // Click on an empty cell on your turn. Throw (or return false) to reject the move.
        onCellClick: async ({ x, y, tile }) => {
          const result = await GameService.makeMove(roomKey, tile, x, y);
          if (this.moveChannel) this.moveChannel.postMessage("moved");
          return result;
        },
      });

      this.game.render("app");
      this.game.applyBoard(cells);

      // Same-browser shortcut: fetch the board right away when the other tab says it moved
      if (typeof BroadcastChannel !== "undefined") {
        this.moveChannel = new BroadcastChannel(`tictactoe-${roomKey}`);
        this.moveChannel.onmessage = async (event) => {
          if (!this.game) return;

          if (event.data === "left") {
            // the other player left
            this.showOpponentLeft();
            return;
          }

          try {
            const text = await GameService.getData("board", { key: roomKey });
            const latest = GameService.parseBoard(text);
            if (latest && this.game) this.game.applyBoard(latest);
          } catch (error) {
            console.error("Board refresh failed:", error);
          }
        };
      }

      // Everyone polls: this is how each player sees the other's moves and rematches.
      // Never stop it when a round ends. The other player needs it to see "Play again".
      this.startWatching(roomKey);
    } catch (error) {
      console.error("Failed to initialize game:", error);
      this.stopGame();
      GameService.leaveGame(roomKey).catch(() => {});
      if (this.lobby) {
        this.lobby.remove();
        this.lobby = null;
      }
      this.showHome();
    }
  };

  showOpponentLeft = () => {
    if (this.opponentLeftShown || !this.game) return;
    this.opponentLeftShown = true;

    if (this.leaveModal) {
      this.leaveModal.close();
      this.leaveModal = null;
    }
    this.game.closeResultModal();

    if (this.stopBoardWatch) {
      this.stopBoardWatch();
      this.stopBoardWatch = null;
    }
    this.game.lockBoard(true);

    let done = false;
    const goMenu = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      modal.close();
      if (this.spectating) this.leaveSpectator(); // never resets the room
      else {
        this.stopGame();
        this.showHome();
      }
    };

    const modal = new Modal(
      this.spectating ? "Game ended" : "Opponent left",
      this.spectating
        ? "The players left the game"
        : "The other player left the game",
      "Close",
      "Back to menu",
      goMenu,
      { closable: false, onDismiss: goMenu }
    );
    modal.render("app");

    const timer = setTimeout(goMenu, 5000); // redirect on its own after 5 seconds
  };

  showSpectator = (spectatorGame) => {
    // TODO(game): build the spectator screen
    if (this.lobby) this.lobby.remove();
    console.log("spectate game", spectatorGame);
  };

  leaveSpectator = () => {
    this.spectating = false;
    this.stopGame();
    this.showHome();
  };
}