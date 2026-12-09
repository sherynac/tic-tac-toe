import { Menu } from "./pages/Menu.js";
import { Instructions } from "./pages/Instructions.js";
import { Lobby } from "./pages/Lobby.js";
import { Modal } from "./components/Modal.js";
import { Game } from "./pages/Game.js";
import { RoomService } from "./services/lobbyService.js";
import { getOpponentSession } from "./utils/storage.js";

let menu = null;
let instructions = null;
let lobby = null;
let game = null;             // declare next to menu / instructions / lobby
let stopBoardWatch = null;   // stops the board polling
let moveChannel = null;      // tells the other tab right after a move (same browser only)let game = null;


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
  lobby = new Lobby(backToMenu, (result) => {
    console.log("RESULT IS THIS", result);
    showGame(result);
  });
  lobby.renderJoin("app");
};

const showWaitingRoom = (room) => {
  lobby.remove();
  lobby = new Lobby(
    () => {
      // back arrow: confirm before leaving
      // Check this order against Modal's constructor (confirm label first or cancel label first?)
      const leaveModal = new Modal(
        "Return to Menu?",
        "Room code will be invalid",
        "Return",
        "Cancel",
        () => {
          backToMenu(); // removes the lobby first, which stops the polling
          RoomService.leaveRoom(room.roomKey).catch((error) =>
            console.error("Failed to leave room:", error),
          );
        },
      );
      leaveModal.render("app");
    },
    (updatedRoom) => {
      // second name joined
      lobby.remove();
      showGame({ ...updatedRoom, roomKey: room.roomKey, role: "name" });
    },
    room,
  );
  lobby.renderWait("app");
};

// ---- game ----
// gameData: { roomKey, name, symbol: "X" | "O" }
// gameData: { roomKey, name, symbol: "X" | "O" }
const showGame = async (gameData) => {
    try {
        // Load and parse the board first: if this fails we go back to the menu instead of a blank screen
        const boardText = await RoomService.getData("board", { key: gameData.roomKey });
        const cells = RoomService.parseBoard(boardText);

        if (lobby) {
            lobby.remove();
            lobby = null;
        }

        const mySlot = gameData.symbol === "X" ? 0 : 1;   // X = P1 (isaw), O = P2 (kwek-kwek)

        // The opponent's name comes from localStorage (works when both players share one browser)
        const DEFAULT_NAMES = ["Isaw Master", "Quick Quick"];
        const opponent = getOpponentSession(gameData.roomKey, gameData.symbol);

        const players = [{ points: 0 }, { points: 0 }];
        players[mySlot].name = gameData.name;
        players[1 - mySlot].name = opponent?.playerName ?? opponent?.name ?? DEFAULT_NAMES[1 - mySlot];

        game = new Game({
            roomKey: gameData.roomKey,
            players,
            mySlot,
            rounds: 1,
            onBack: () => {
                leaveGame();
                showMenu();
            },
            // Called when you click an empty cell on your turn. Throw (or return false) to reject the move.
            onCellClick: async ({ x, y, tile }) => {
                const result = await RoomService.makeMove(gameData.roomKey, tile, x, y);
                if (moveChannel) moveChannel.postMessage("moved");   // wake up the other player's tab
                return result;
            },
        });

        game.render("app");
        game.applyBoard(cells);

        // Same-browser shortcut: when the other tab says it moved, fetch the board now
        // instead of waiting for the next poll. The server board is still the source of truth.
        if (typeof BroadcastChannel !== "undefined") {
            moveChannel = new BroadcastChannel(`tictactoe-${gameData.roomKey}`);
            moveChannel.onmessage = async () => {
                if (!game) return;
                try {
                    const text = await RoomService.getData("board", { key: gameData.roomKey });
                    game.applyBoard(RoomService.parseBoard(text));
                } catch (error) {
                    console.error("Board refresh failed:", error);
                }
            };
        }

        // Everyone polls: this is how each player sees the other's moves
        stopBoardWatch = RoomService.watchBoard(gameData.roomKey, (latest) => {
            if (!game) return;
            game.applyBoard(latest);

            if (game.isOver) {                   // nothing left to watch
                stopBoardWatch();
                stopBoardWatch = null;
            }
        });
    } catch (error) {
        console.error("Failed to initialize game:", error);

        leaveGame();
        if (lobby) {
            lobby.remove();
            lobby = null;
        }
        showMenu();
    }
};

const showSpectator = (game) => {
  // TODO(game): build the spectator screen. game = { tusokName, roomCode, role: "spectator", ... }
  if (lobby) lobby.remove();
  console.log("spectate game", game);
};

showMenu();
