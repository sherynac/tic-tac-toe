import { Menu } from "./pages/Menu.js";
import { Instructions } from "./pages/Instructions.js";
import { Lobby } from "./pages/Lobby.js";
import { Modal } from "./components/Modal.js";
import { RoomService } from "./services/lobbyService.js";

let menu = null;
let instructions = null;
let lobby = null;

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

// Create Room and Join Room share the same Lobby page, only the mode changes
const showCreateRoom = () => showLobby("create");
const showJoinRoom = () => showLobby("join");

const showLobby = (mode) => {
    menu.remove();
    lobby = new Lobby(
        mode,
        () => {                                  // back arrow
            lobby.remove();
            showMenu();
        },
        (result) => {                            // API call succeeded
            if (mode === "create") return showWaitingRoom(result);

            // TODO(backend): result.role is "player" or "spectator" (see RoomService.joinRoom)
            if (result.role === "spectator") return showSpectator(result);
            showGame(result);
        }
    );
    lobby.render("app");
};

// The waiting screen is the same Lobby page in "waiting" mode
const showWaitingRoom = (room) => {
    lobby.remove();
    lobby = new Lobby(
        "waiting",
        () => {                                  // back arrow: confirm before leaving
            const leaveModal = new Modal("Return to Menu?", "Room code will be invalid", "Return", "Cancel", () => {
                // TODO(backend): leaveRoom endpoint is defined in RoomService
                RoomService.leaveRoom(room.roomCode).catch((error) => console.error("Failed to leave room:", error));
                lobby.remove();
                showMenu();
            });
            leaveModal.render("app");
        },
        (updatedRoom) => {                       // second player joined
            lobby.remove();
            showGame({ ...updatedRoom, role: "player" });
        },
        room
    );
    lobby.render("app");
};

const showGame = (game) => {
    // TODO(game): build the game screen. game = { tusokName, roomCode, role: "player", ... }
    if (lobby) lobby.remove();
    console.log("start game", game);
};

const showSpectator = (game) => {
    // TODO(game): build the spectator screen. game = { tusokName, roomCode, role: "spectator", ... }
    if (lobby) lobby.remove();
    console.log("spectate game", game);
};

showMenu();