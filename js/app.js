import { Home } from "./pages/Home.js";
import { Modal } from "./components/Modal.js";
import { Lobby } from "./pages/Lobby.js";
import { Game } from "./pages/Game.js";
import { LobbyService } from "./services/LobbyService.js";
import { GameService } from "./services/GameService.js";
import {
  getOpponentSession,
  saveActiveGame,
  loadActiveGame,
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

    this.show(this.lobby, () => this.lobby.render("app"));
  }

  showJoinRoom() {
    this.lobby = new Lobby({
      mode: "join",
      onBack: () => this.backToMenu(),
      onSuccess: (result) => {
        console.log("onSuccess received:", result);
        return result.role === "spectator"
          ? this.showSpectator(result)
          : this.showGame(result);
      },
    });

    this.show(this.lobby, () => this.lobby.render("app"));
  }

  showWaitingRoom(room) {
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

    this.show(this.lobby, () => this.lobby.render("app"));
  }

  confirmLeaveRoom(roomKey) {
    const modal = new Modal(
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
    modal.render("app");
  }

  // Game
  async showGame(gameData) {
    const { roomKey } = gameData;
    this.roomKey = roomKey;
    this.spectating = false;

    try {
      this.removeLobby();
      this.game = this.createGame(gameData);
      this.game.render("app");
      this.game.startSyncing();
      saveActiveGame(gameData);
    } catch (error) {
      console.error("Failed to initialize game:", error);

      this.stopGame();
      GameService.leaveGame(roomKey).catch(() => {});

      this.removeLobby();
      this.showHome();
    }
  }

  createGame(gameData) {
    const { roomKey, symbol } = gameData;
    const mySlot = symbol === "X" ? 0 : 1;

    return new Game({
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
    const result = await GameService.makeMove(roomKey, tile, x, y);
    return result;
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
      this.game = new Game({
        roomKey,
        players: [0, 1].map((i) => ({
          name: players?.[i]?.name ?? DEFAULT_NAMES[i],
        })),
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
      Toast.show("error");
      (console.error("Error encountered:", error), this.leaveSpectator());
    }
  }

  leaveSpectator() {
    this.spectating = false;
    this.stopGame();
    this.showHome();
  }
}
