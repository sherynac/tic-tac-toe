import { Home } from "./pages/Home.js";
import { Modal } from "./components/Modal.js";
import { Lobby } from "./pages/Lobby.js";
import { Game } from "./pages/Game.js";
import { LobbyService } from "./services/LobbyService.js";
import { GameService } from "./services/GameService.js";
import { getOpponentSession } from "./utils/storage.js";
import { ApiClient } from "./services/apiClient.js";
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
    window.addEventListener("pagehide", () => this.onPageHide());
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) location.reload();
    });
    this.showHome();
  }

  onPageHide() {
    if (!this.game || this.spectating) return;
    this.notifyOtherTab("left");
    GameService.leaveGame(this.roomKey).catch(() => {});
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
      onSuccess: (result) => this.showGame(result),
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
      "Return",
      "Cancel",
      () => {
        this.backToMenu();
        LobbyService.leaveRoom(roomKey).catch((error) =>
          console.error("Failed to leave room:", error)
        );
      }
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
    this.opponentLeftShown = false;
    this.spectating = false;

    try {
      const cells = (await this.fetchBoard(roomKey)) ?? Array(9).fill(null);

      this.removeLobby();
      this.game = this.createGame(gameData);
      this.game.render("app");
      this.game.applyBoard(cells);

      this.openMoveChannel(roomKey);
      // Everyone polls: this is how each player sees the other's moves and rematches.
      // Never stop it when a round ends. The other player needs it to see "Play again".
      this.watchBoard(roomKey);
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
      rounds: 1,
      onBack: () => this.confirmLeaveGame(roomKey), // top-bar button: ask first
      onLeave: () => this.leaveToMenu(roomKey), // result modal: round is over, no confirmation
      onPlayAgain: () => this.playAgain(roomKey),
      onCellClick: (cell) => this.makeMove(roomKey, cell),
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

  // ===================================================================
  // Game: player actions
  // ===================================================================

  confirmLeaveGame(roomKey) {
    this.leaveModal = new Modal(
      "Leave game?",
      "The game will end for both players",
      "Stay",
      "Leave",
      () => this.leaveToMenu(roomKey)
    );
    this.leaveModal.render("app");
  }

  // Click on an empty cell on your turn. Throw (or return false) to reject the move.
  async makeMove(roomKey, { x, y, tile }) {
    const result = await GameService.makeMove(roomKey, tile, x, y);
    this.notifyOtherTab("moved");
    return result;
  }

  // New board on the server, same room, scores kept
  async playAgain(roomKey) {
    const latest = await this.fetchBoard(roomKey);

    // No board: the opponent is mid-reset or the room is gone.
    // Fail, so the modal stays. A new board will reset it, otherwise the poll shows "Opponent left".
    if (latest === null) return false;

    // The other player already reset
    const finished = this.game.board;
    if (latest.some((cell, i) => cell !== finished[i])) return true;

    const result = await GameService.resetBoard(roomKey);
    this.notifyOtherTab("moved");
    return result;
  }

  leaveToMenu(roomKey) {
    this.closeLeaveModal();
    this.notifyOtherTab("left"); // instant notice (same browser)
    this.stopGame();
    // the server reset is the notice for other devices
    GameService.leaveGame(roomKey).catch((error) =>
      console.error("Failed to leave game:", error)
    );
    this.showHome();
  }

  // ===================================================================
  // Game: keeping in sync with the other player
  // ===================================================================

  async fetchBoard(roomKey) {
    const text = await ApiClient.getData("board", { key: roomKey });
    return parseBoard(text);
  }

  // Polls the room. A missing board or failed request 4 times in a row = the room is gone.
  watchBoard(roomKey) {
    let missing = 0;

    const countMissing = () => {
      if (this.game?.isResetting) {
        missing = 0; // we are the one running a rematch
        return;
      }
      if (++missing >= MAX_MISSING_POLLS) this.showOpponentLeft();
    };

    this.stopBoardWatch = GameService.watchBoard(
      roomKey,
      (latest) => {
        if (!this.game) return;
        if (latest === null) return countMissing();
        missing = 0;
        this.game.applyBoard(latest);
      },
      POLL_MS,
      countMissing // failed requests count too
    );
  }

  // Same-browser shortcut: react right away when the other tab says it moved or left
  openMoveChannel(roomKey) {
    if (typeof BroadcastChannel === "undefined") return;

    this.moveChannel = new BroadcastChannel(`tictactoe-${roomKey}`);
    this.moveChannel.onmessage = async (event) => {
      if (!this.game) return;
      if (event.data === "left") return this.showOpponentLeft();

      try {
        const latest = await this.fetchBoard(roomKey);
        if (latest && this.game) this.game.applyBoard(latest);
      } catch (error) {
        console.error("Board refresh failed:", error);
      }
    };
  }

  notifyOtherTab(message) {
    this.moveChannel?.postMessage(message);
  }

  // ===================================================================
  // Game: ending
  // ===================================================================

  closeLeaveModal() {
    this.leaveModal?.close();
    this.leaveModal = null;
  }

  stopWatching() {
    this.stopBoardWatch?.();
    this.stopBoardWatch = null;
  }

  // Stops polling and removes the game screen (and any open result modal)
  stopGame() {
    this.stopWatching();
    this.moveChannel?.close();
    this.moveChannel = null;
    this.game?.destroy();
    this.game = null;
  }

  showOpponentLeft() {
    if (this.opponentLeftShown || !this.game) return;
    this.opponentLeftShown = true;

    this.closeLeaveModal();
    this.game.closeResultModal();
    this.stopWatching();
    this.game.lockBoard(true);

    let done = false;
    const goMenu = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      modal.close();

      if (this.spectating) {
        this.leaveSpectator(); // never resets the room
      } else {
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

    const timer = setTimeout(goMenu, OPPONENT_LEFT_REDIRECT_MS);
  }

  // ===================================================================
  // Spectator (not built yet)
  // ===================================================================

  showSpectator(spectatorGame) {
    // TODO(game): build the spectator screen
    this.lobby?.remove();
    console.log("spectate game", spectatorGame);
  }

  leaveSpectator() {
    this.spectating = false;
    this.stopGame();
    this.showHome();
  }
}
