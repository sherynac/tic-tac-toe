import { Home } from "./pages/Home.js";
import { Modal } from "./components/Modal.js";
import { Lobby } from "./pages/Lobby.js";
import { Game } from "./pages/Game.js";
import { LobbyService } from "./services/LobbyService.js";
import { GameService } from "./services/GameService.js";
import { getOpponentSession } from "./utils/storage.js";

const root = document.getElementById("app");


let leaveModal = null; // the "Leave game?" confirmation, if open
let opponentLeftShown = false; // add
let home = null;
let lobby = null;
let game = null;
let current = null;
let spectating = false; // <-- add this
let stopBoardWatch = null; // stops the board polling
let moveChannel = null; // tells the other tab right after a move (same browser only)

// Switch to current page 
function show(page) {
  if (current) current.remove();
  current = page;
  page.render();
}

// Page Listeners
function registerPageExitListener() {
  window.addEventListener("pagehide", () => {
    if (!game || spectating) {
      return;
    }
    if (moveChannel) {
      moveChannel.postMessage("left");
    }

    GameService.leaveGame(game.roomCode).catch(() => {});
  });
}

function registerPageRestoreListener() {
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      location.reload();
    }
  });
}

// Menu Calls
function showHome() {
  home = new Home({
    onCreate: () => showCreateRoom(),
    onJoin: () => showJoinRoom()
  });
  show(home);
}

const backToMenu = () => {
  lobby?.remove();
  lobby = null;

  showHome();
};

// Lobby Calls

const showCreateRoom = () => {
  home.remove();
  lobby = new Lobby(backToMenu, (room = {}) => showWaitingRoom(room));
  lobby.renderHost("app");
};

const showJoinRoom = () => {
  home.remove();
  lobby = new Lobby(backToMenu, (result) => showGame(result));
  lobby.renderJoin("app");
};

const showWaitingRoom = (room) => {
  lobby.remove();
  lobby = new Lobby(
    () => {
      const leaveModal = new Modal(
        "Return to Menu?",
        "Room code will be invalid",
        "Return",
        "Cancel",
        () => {
          backToMenu();
          LobbyService.leaveRoom(room.roomKey).catch((error) =>
            console.error("Failed to leave room:", error)
          );
        }
      );
      leaveModal.render("app");
    },
    () => {
      // Second player joined. The host is always X.
      showGame({
        roomKey: room.roomKey,
        name: room.name,
        symbol: room.symbol ?? "X",
        role: "player",
      });
    },
    room
  );
  lobby.renderWait("app");
};

// ---- game ----

// Stops polling and removes the game screen (and any open result modal)
const stopGame = () => {
  if (stopBoardWatch) {
    stopBoardWatch();
    stopBoardWatch = null;
  }
  if (moveChannel) {
    moveChannel.close();
    moveChannel = null;
  }
  if (game) {
    game.destroy();
    game = null;
  }
};

const leaveToMenu = (roomKey) => {
  if (leaveModal) {
    leaveModal.close();
    leaveModal = null;
  }
  if (moveChannel) moveChannel.postMessage("left"); // instant notice (same browser)
  stopGame();
  RoomService.leaveGame(roomKey).catch(
    (error) => console.error("Failed to leave game:", error) // the server reset is the notice for other devices
  );
  showHome();
};

// Polls the room. A missing board or a failed request 4 times in a row = the room is gone.
const startWatching = (roomKey) => {
  let missing = 0;

  const countMissing = () => {
    if (game?.isResetting) {
      missing = 0;
      return;
    } // we are the one running a rematch
    if (++missing >= 4) showOpponentLeft(); // about 6 seconds
  };

  stopBoardWatch = RoomService.watchBoard(
    roomKey,
    (latest) => {
      if (!game) return;
      if (latest === null) {
        countMissing();
        return;
      }
      missing = 0;
      game.applyBoard(latest);
    },
    1500,
    countMissing // failed requests count too
  );
};

// gameData: { roomKey, name, symbol: "X" | "O" }
const showGame = async (gameData) => {
  const { roomKey } = gameData;
  opponentLeftShown = false; // <-- add this
  spectating = false; // <-- and this

  try {
    const boardText = await RoomService.getData("board", { key: roomKey });
    const cells = RoomService.parseBoard(boardText) ?? Array(9).fill(null);

    if (lobby) {
      lobby.remove();
      lobby = null;
    }

    const mySlot = gameData.symbol === "X" ? 0 : 1; // X = P1 (isaw), O = P2 (kwek-kwek)

    const DEFAULT_NAMES = ["Isaw Master", "Quick Quick"];
    const opponent = getOpponentSession(roomKey, gameData.symbol);

    const players = [{ points: 0 }, { points: 0 }];
    players[mySlot].name = gameData.name ?? DEFAULT_NAMES[mySlot];
    players[1 - mySlot].name =
      opponent?.playerName ?? opponent?.name ?? DEFAULT_NAMES[1 - mySlot];

    game = new Game({
      roomKey,
      players,
      mySlot,
      rounds: 1,

      // Top-bar "Lobby" button: ask first
      onBack: () => {
        leaveModal = new Modal(
          "Leave game?",
          "The game will end for both players",
          "Stay",
          "Leave",
          () => leaveToMenu(roomKey)
        );
        leaveModal.render("app");
      },

      // "Leave" in the result modal: the round is over, no confirmation needed
      onLeave: () => leaveToMenu(roomKey),

      // "Play again": new board on the server, same room, scores kept
      onPlayAgain: async () => {
        const text = await RoomService.getData("board", { key: roomKey });
        const latest = RoomService.parseBoard(text);

        // No board: either the opponent is mid-reset or the room is gone.
        // Fail, so the modal stays. A new board will reset it, otherwise the poll shows "Opponent left".
        if (latest === null) return false;

        const finished = game.board;
        if (latest.some((c, i) => c !== finished[i])) return true; // the other player already reset

        const result = await RoomService.resetBoard(roomKey);
        if (moveChannel) moveChannel.postMessage("moved");
        return result;
      },

      // Click on an empty cell on your turn. Throw (or return false) to reject the move.
      onCellClick: async ({ x, y, tile }) => {
        const result = await RoomService.makeMove(roomKey, tile, x, y);
        if (moveChannel) moveChannel.postMessage("moved");
        return result;
      },
    });

    game.render("app");
    game.applyBoard(cells);

    // Same-browser shortcut: fetch the board right away when the other tab says it moved
    if (typeof BroadcastChannel !== "undefined") {
      moveChannel = new BroadcastChannel(`tictactoe-${roomKey}`);
      moveChannel.onmessage = async (event) => {
        if (!game) return;

        if (event.data === "left") {
          // the other player left
          showOpponentLeft();
          return;
        }

        try {
          const text = await RoomService.getData("board", { key: roomKey });
          const latest = RoomService.parseBoard(text);
          if (latest && game) game.applyBoard(latest);
        } catch (error) {
          console.error("Board refresh failed:", error);
        }
      };
    }

    // Everyone polls: this is how each player sees the other's moves and rematches.
    // Never stop it when a round ends. The other player needs it to see "Play again".
    startWatching(roomKey);
  } catch (error) {
    console.error("Failed to initialize game:", error);
    stopGame();
    RoomService.leaveGame(roomKey).catch(() => {});
    if (lobby) {
      lobby.remove();
      lobby = null;
    }
    showHome();
  }
};

const showOpponentLeft = () => {
  if (opponentLeftShown || !game) return;
  opponentLeftShown = true;

  if (leaveModal) {
    leaveModal.close();
    leaveModal = null;
  }
  game.closeResultModal();

  if (stopBoardWatch) {
    stopBoardWatch();
    stopBoardWatch = null;
  }
  game.lockBoard(true);

  let done = false;
  const goMenu = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    modal.close();
    if (spectating) leaveSpectator(); // never resets the room
    else {
      stopGame();
      showHome();
    }
  };

  const modal = new Modal(
    spectating ? "Game ended" : "Opponent left",
    spectating ? "The players left the game" : "The other player left the game",
    "Close",
    "Back to menu",
    goMenu,
    { closable: false, onDismiss: goMenu }
  );
  modal.render("app");

  const timer = setTimeout(goMenu, 5000); // redirect on its own after 5 seconds
};

const showSpectator = (spectatorGame) => {
  // TODO(game): build the spectator screen
  if (lobby) lobby.remove();
  console.log("spectate game", spectatorGame);
};

const leaveSpectator = () => {
  spectating = false;
  stopGame();
  showHome();
};

showHome();
registerPageExitListener();
registerPageRestoreListener();