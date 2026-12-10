import { Home } from "./pages/Home.js";
import { Modal } from "./components/Modal.js";
import { Lobby } from "./pages/Lobby.js";
import { Game } from "./pages/Game.js";
import { LobbyService } from "./services/LobbyService.js";
import { GameService } from "./services/GameService.js";
import { getOpponentSession } from "./utils/storage.js";
import { parseBoard } from "./utils/format.js";

const DEFAULT_NAMES = ["Isaw Master", "Quick Quick"]; // X = P1 (isaw), O = P2 (kwek-kwek)
const POLL_MS = 1500;
const MAX_MISSING_POLLS = 4; // ~6 seconds without a board = the room is gone
const OPPONENT_LEFT_REDIRECT_MS = 5000;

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

  // ===================================================================
  // Startup
  // ===================================================================

  start() {
    const savedGame = sessionStorage.getItem("activeGame");

    if (savedGame) {
      const gameData = JSON.parse(savedGame);
      this.showGame(gameData);
    } else {
      this.showHome();
    }
  }

  onPageHide() {
    if (!this.game || this.spectating) return;
    this.game.notifyOtherTab("left"); // was this.notifyOtherTab
  }

  // ===================================================================
  // Menu
  // ===================================================================

  show(page) {
    this.current?.remove();
    this.current = page;
    page.render();
  }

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

  // ===================================================================
  // Lobby
  // ===================================================================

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
      onSuccess: (result) =>
  result.role === "spectator"
    ? this.showSpectator(result)
    : this.showGame(result),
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

  // ===================================================================
  // Game: start
  // ===================================================================

  // gameData: { roomKey, name, symbol: "X" | "O" }
  async showGame(gameData) {
    const { roomKey } = gameData;
    this.roomKey = roomKey;
    this.spectating = false;

    try {
      this.removeLobby();
      this.game = this.createGame(gameData);
      this.game.render("app");
      this.game.startSyncing();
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

    sessionStorage.setItem(
      "activeGame",
      JSON.stringify({
        roomKey: roomKey,
        mySlot: mySlot,
      }),
    );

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

  // ===================================================================
  // Game: player actions
  // ===================================================================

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

  // Click on an empty cell on your turn. Throw (or return false) to reject the move.
  async makeMove(roomKey, { x, y, tile }) {
    const result = await GameService.makeMove(roomKey, tile, x, y);
    this.game?.notifyOtherTab("moved");
    return result;
  }

  // New board on the server, same room, scores kept
  async playAgain(roomKey) {
    const latest = await GameService.getBoard(roomKey);

    // No board: the opponent is mid-reset or the room is gone.
    // Fail, so the modal stays. A new board will reset it, otherwise the poll shows "Opponent left".
    if (latest === null) return false;

    // The other player already reset
    const finished = this.game.board;
    if (latest.some((cell, i) => cell !== finished[i])) return true;

    const result = await GameService.resetBoard(roomKey);
    this.game?.notifyOtherTab("moved");
    return result;
  }

  leaveToMenu(roomKey) {
    this.closeLeaveModal();

    this.game?.notifyOtherTab("left");

    this.stopGame();

    GameService.leaveGame(roomKey).catch((error) =>
      console.error("Failed to leave game:", error),
    );

    this.showHome();
  }

  // ===================================================================
  // Game: ending
  // ===================================================================

  closeLeaveModal() {
    this.leaveModal?.close();
    this.leaveModal = null;
  }

  stopGame() {
    this.game?.destroy();
    this.game = null;
  }

  // ===================================================================
  // Spectator (not built yet)
  // ===================================================================

showSpectator({ roomKey, players }) {
  this.removeLobby();
  this.roomKey = roomKey;
  this.spectating = true; // stops onPageHide from ending the match

  try {
    this.game = new Game({
      roomKey,
      players: [0, 1].map((i) => ({
        name: players?.[i]?.name ?? DEFAULT_NAMES[i],
      })),
      mySlot: null,
      onBack: () => this.leaveSpectator(), // also used by the result popup
      onOpponentLeft: (stage) => {
        if (stage === "leave") this.leaveSpectator();
      },
    });
    this.game.render("app");
    this.game.startSyncing();
  } catch (error) {
    console.error("Failed to spectate:", error);
    this.leaveSpectator();
  }
}

  leaveSpectator() {
    this.spectating = false;
    this.stopGame();
    this.showHome();
  }
}
