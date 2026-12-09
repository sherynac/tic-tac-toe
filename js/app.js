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

const backToMenu = () => {
    lobby.remove();
    showMenu();
};

const showCreateRoom = () => {
    menu.remove();
    lobby = new Lobby(backToMenu, (room={}) => showWaitingRoom(room));
    lobby.renderHost("app");
};

const showJoinRoom = () => {
    menu.remove();
    lobby = new Lobby(backToMenu, (result) => {
        if (result.role === "spectator") return showSpectator(result);
        showGame(result);
    });
    lobby.renderJoin("app");
};

const showWaitingRoom = (room) => {
    lobby.remove();
    lobby = new Lobby(
        () => {                                  // back arrow: confirm before leaving
            const leaveModal = new Modal("Return to Menu?", "Room code will be invalid", "Return", "Cancel", () => {
                RoomService.leaveRoom(room.roomCode).catch((error) => console.error("Failed to leave room:", error));
                backToMenu();
            });
            leaveModal.render("app");
        },
        (updatedRoom) => {                       // second player joined
            lobby.remove();
            showGame({ ...updatedRoom, role: "player" });
        },
        room
    );
    lobby.renderWait("app");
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