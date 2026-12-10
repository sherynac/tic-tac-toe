import { Home } from "./pages/Home.js";
import { Modal } from "./components/Modal.js";
import { Lobby } from "./pages/Lobby.js";
import { GameController } from "./controllers/GameController.js";
import { LobbyService } from "./services/LobbyService.js";
import { GameService } from "./services/GameService.js";
import {
  getOpponentSession,
  saveActiveGame,
  clearActiveGame,
} from "./utils/Storage.js";
import { Toast } from "./components/Toast.js";

const DEFAULT_NAMES = ["Isaw Master", "Quick Quick"]; // X = P1 (isaw), O = P2 (kwek-kwek)

export class App {
  constructor() {
    this.current = null;
    this.home = null;
    this.lobby = null;
    this.game = null;
    this.roomKey = null;
    this.waitingRoomKey = null;
    this.leaveModal = null;
    this.spectating = false;
  }

  // Startup
  start() {
    window.addEventListener("pagehide", () => this.onPageHide());
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) location.reload();
    });
    this.showHome(); // no restore
  }

  onPageHide() {
    if (this.spectating) return; // spectators must never wipe the room

    if (this.game) {
      GameService.leaveGame(this.roomKey).catch(() => {});
    } else if (this.waitingRoomKey) {
      LobbyService.leaveRoom(this.waitingRoomKey).catch(() => {});
    }
  }

  show(page) {
    this.current?.remove();
    this.current = page;
    page.render();
  }

  // Menu
  showHome() {
    this.home = new Home({
      onCreate: () => this.showCreateRoom(),
      onJoin: () => this.showJoinRoom(),
    });
    this.show(this.home);
  }

  backToMenu() {
    this.waitingRoomKey = null;
    this.removeLobby();
    this.showHome();
  }

  removeLobby() {
    this.lobby?.remove();
    this.lobby = null;
  }

  // Lobby
  showCreateRoom() {
    this.lobby = new Lobby({
      mode: "host",
      onBack: () => this.backToMenu(),
      onSuccess: (room) => this.showWaitingRoom(room),
    });

    this.show(this.lobby);
  }

  showJoinRoom() {
    this.lobby = new Lobby({
      mode: "join",
      onBack: () => this.backToMenu(),
      onSuccess: (result) => {
        return result.role === "spectator"
          ? this.showSpectator(result)
          : this.showGame(result);
      },
    });

    this.show(this.lobby);
  }

  showWaitingRoom(room) {
    this.waitingRoomKey = room.roomKey;
    this.lobby = new Lobby({
      mode: "wait",
      room,
      onBack: () => this.confirmLeaveRoom(room.roomKey),
      onSuccess: () =>
        this.showGame({
          roomKey: room.roomKey,
          name: room.name,
          symbol: room.symbol ?? "X",
          role: "host",
        }),
    });

    this.show(this.lobby);
  }

  confirmLeaveRoom(roomKey) {
    this.closeLeaveModal();
    this.leaveModal = new Modal(
      "Return to Menu?",
      "Room code will be invalid",
      "Cancel",
      "Return",
      () => {
        this.backToMenu();
        LobbyService.leaveRoom(roomKey).catch((error) =>
          console.error("Failed to leave room:", error),
        );
      },
    );
    this.leaveModal.render("app");
  }

  // Game
  async showGame(gameData) {
    const { roomKey } = gameData;
    this.roomKey = roomKey;
    this.waitingRoomKey = null;
    this.spectating = false;

    try {
      this.closeLeaveModal(); // the opponent may join while it is open
      this.removeLobby();
      this.game = this.createGame(gameData);
      this.game.render("app");
      this.game.startSyncing();
      saveActiveGame(gameData);
    } catch (error) {
      console.error("Failed to initialize game:", error);

      this.stopGame();
      GameService.leaveGame(roomKey).catch(() => {});

      this.showHome();
    }
  }

  createGame(gameData) {
    const { roomKey, symbol } = gameData;
    const mySlot = symbol === "X" ? 0 : 1;

    return new GameController({
      roomKey,
      players: this.buildPlayers(gameData, mySlot),
      mySlot,

      onBack: () => this.confirmLeaveGame(roomKey),
      onLeave: () => this.leaveToMenu(roomKey),
      onPlayAgain: () => this.playAgain(roomKey),
      onCellClick: (cell) => this.makeMove(roomKey, cell),

      onOpponentLeft: (stage) => {
        if (stage === "detected") {
          this.closeLeaveModal();
        } else {
          this.handleOpponentLeft();
        }
      },
    });
  }

  buildPlayers(gameData, mySlot) {
    const opponent = getOpponentSession(gameData.roomKey, gameData.symbol);
    const players = [{ points: 0 }, { points: 0 }];

    players[mySlot].name = gameData.name ?? DEFAULT_NAMES[mySlot];
    players[1 - mySlot].name =
      opponent?.playerName ?? opponent?.name ?? DEFAULT_NAMES[1 - mySlot];

    return players;
  }

  handleOpponentLeft() {
    if (this.spectating) {
      this.leaveSpectator();
      return;
    }

    this.stopGame();
    this.showHome();
  }

  confirmLeaveGame(roomKey) {
    this.closeLeaveModal();
    this.leaveModal = new Modal(
      "Leave game?",
      "The game will end for both players",
      "Stay",
      "Leave",
      () => this.leaveToMenu(roomKey),
    );
    this.leaveModal.render("app");
  }

  // Click on an empty cell on your turn.
  async makeMove(roomKey, { x, y, tile }) {
    return GameService.makeMove(roomKey, tile, x, y);
  }

  async playAgain(roomKey) {
    const latest = await GameService.getBoard(roomKey);
    if (latest === null) return false;

    // The other player already reset
    const finished = this.game?.board;
    if (!finished) return false;
    if (latest.some((cell, i) => cell !== finished[i])) return true;

    return GameService.resetBoard(roomKey);
  }

  leaveToMenu(roomKey) {
    this.closeLeaveModal();
    this.stopGame();

    GameService.leaveGame(roomKey).catch((error) =>
      console.error("Failed to leave game:", error),
    );

    this.showHome();
  }

  closeLeaveModal() {
    this.leaveModal?.close();
    this.leaveModal = null;
  }

  stopGame() {
    this.game?.destroy();
    this.game = null;
    clearActiveGame();
  }

  // Spectator
  showSpectator({ roomKey, players }) {
    this.removeLobby();
    this.roomKey = roomKey;
    this.spectating = true;

    try {
      this.game = new GameController({
        roomKey,
        players: [
          { name: players?.[0]?.name ?? DEFAULT_NAMES[0] },
          { name: players?.[1]?.name ?? DEFAULT_NAMES[1] },
        ],
        mySlot: null,
        onBack: () => this.leaveSpectator(),
        onOpponentLeft: (stage) => {
          if (stage === "leave") this.leaveSpectator();
        },
      });
      this.game.render("app");
      this.game.startSyncing();
      saveActiveGame({ roomKey, role: "spectator", players });
      Toast.show("spectator");
    } catch (error) {
      console.error("Failed to spectate:", error);
      Toast.show("error");
      this.leaveSpectator();
    }
  }

  leaveSpectator() {
    this.spectating = false;
    this.stopGame();
    this.showHome();
  }
}