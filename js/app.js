import { Menu } from "./pages/Menu.js";
import { Instructions } from "./pages/Instructions.js";
import { Lobby } from "./pages/Lobby.js";
import { Modal } from "./components/Modal.js";
import { Game } from "./pages/Game.js";
import { RoomService } from "./services/lobbyService.js";
import { getOpponentSession } from "./utils/storage.js";

let leaveModal = null; // the "Leave game?" confirmation, if open
let opponentLeftShown = false;  // add
let menu = null;
let instructions = null;
let lobby = null;
let game = null;
let stopBoardWatch = null; // stops the board polling
let moveChannel = null; // tells the other tab right after a move (same browser only)

const showMenu = () => {
  menu = new Menu(showCreateRoom, showJoinRoom, showInstructions);
  menu.render("app");
};

const showInstructions = () => {
  menu.remove();
  instructions = new Instructions(() => {
    instructions.remove();
    showMenu();
  });
  instructions.render("app");
};

const backToMenu = () => {
  lobby.remove();
  showMenu();
};

const showCreateRoom = () => {
  menu.remove();
  lobby = new Lobby(backToMenu, (room = {}) => showWaitingRoom(room));
  lobby.renderHost("app");
};

const showJoinRoom = () => {
  menu.remove();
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
          RoomService.leaveRoom(room.roomKey).catch((error) =>
            console.error("Failed to leave room:", error),
          );
        },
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
    room,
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
    (error) => console.error("Failed to leave game:", error), // the server reset is the notice for other devices
  );
  showMenu();
};

// gameData: { roomKey, name, symbol: "X" | "O" }
const showGame = async (gameData) => {
  const { roomKey } = gameData;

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
          () => leaveToMenu(roomKey),
        );
        leaveModal.render("app");
      },

      // "Leave" in the result modal: the round is over, no confirmation needed
      onLeave: () => leaveToMenu(roomKey),

      // "Play again": new board on the server, same room, scores kept
      onPlayAgain: async () => {
        const text = await RoomService.getData("board", { key: roomKey });
        const latest = RoomService.parseBoard(text);

        // null = the other player is resetting right now.
        // A different board = the other player already reset (and maybe moved).
        // Either way, don't reset again, just start the new round here.
        const finished = game.board;
        const otherAlreadyReset =
          latest === null || latest.some((c, i) => c !== finished[i]);
        if (otherAlreadyReset) return true;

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
    let missingPolls = 0;
    stopBoardWatch = RoomService.watchBoard(roomKey, (latest) => {
      if (!game) return;

      if (latest === null) {
        // Not a leave if we are the one running the rematch right now
        if (game.isResetting) {
          missingPolls = 0;
          return;
        }
        missingPolls++;
        if (missingPolls >= 4) showOpponentLeft(); // about 6 seconds with no board
        return;
      }

      missingPolls = 0;
      game.applyBoard(latest);
    });
  } catch (error) {
    console.error("Failed to initialize game:", error);
    stopGame();
    RoomService.leaveGame(roomKey).catch(() => {});
    if (lobby) {
      lobby.remove();
      lobby = null;
    }
    showMenu();
  }
};

const showOpponentLeft = (roomKey) => {
  if (game) game.closeResultModal();
  if (stopBoardWatch) {
    stopBoardWatch();
    stopBoardWatch = null;
  }

  const goMenu = () => {
    stopGame();
    showMenu();
  };

  const modal = new Modal(
    "Room closed",
    "The other player left the game",
    "Close",
    "Back to menu",
    goMenu,
    { closable: false, onDismiss: goMenu },
  );
  modal.render("app");
};

const showSpectator = (spectatorGame) => {
  // TODO(game): build the spectator screen
  if (lobby) lobby.remove();
  console.log("spectate game", spectatorGame);
};

showMenu();
