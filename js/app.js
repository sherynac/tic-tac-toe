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
let game = null;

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
const showGame = async (gameData) => {
    try {
        const board = await RoomService.getData("board", { key: gameData.roomKey });

        console.log("RETRIEVED BOARD", board);

        // Only tear down the lobby once everything the game needs has loaded
        if (lobby) {
            lobby.remove();
            lobby = null;
        }

        const mySlot = gameData.symbol === "X" ? 0 : 1;   // X = P1 (isaw), O = P2 (kwek-kwek)

        // The opponent's name comes from localStorage (works when both names share one browser).
        // If it isn't there, fall back to the default label for their slot.
        const DEFAULT_NAMES = ["Isaw Master", "Quick Quick"];
        const opponent = getOpponentSession(gameData.roomKey, gameData.symbol);

        const names = [{ points: 0 }, { points: 0 }];
        names[mySlot].name = gameData.name;
        names[1 - mySlot].name = opponent?.name || DEFAULT_NAMES[1 - mySlot];

        console.log("I AM ", names[mySlot].name  );
        console.log("OPPONENT NAME IS ", names[1 - mySlot].name );

        console.log(names);
        console.log(names.length);
        console.log(!Array.isArray(names));

        game = new Game({
            roomKey: gameData.roomKey,
            players: names,
            rounds: 1,
            currentTurn: 0,                               // X goes first
            onBack: () => {
                game.destroy();
                game = null;
                showMenu();
            },
            onCellClick: (index) => {
                console.log("Clicked cell:", index);
            },
        });

        game.render("app");
        game.lockBoard(mySlot !== 0);                     // O can't click until it's their turn

        // TODO: apply the saved board once its format is known:
        // parsedBoard.forEach((owner, index) => { if (owner !== null) game.setCell(index, owner); });
    } catch (error) {
        console.error("Failed to initialize game:", error);

        // Don't leave the name on a blank screen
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
