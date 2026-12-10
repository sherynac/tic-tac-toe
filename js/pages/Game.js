import { Board } from "../components/Board.js";
import { Modal } from "../components/Modal.js";
import { RedirectPopup } from "../components/RedirectPopup.js";
import { ScoreBoard } from "../components/ScoreBoard.js";
import { GameService } from "../services/GameService.js";

const POLL_MS = 1500;
const MAX_MISSING_POLLS = 4;
const OPPONENT_LEFT_REDIRECT_MS = 5000;

const sameBoard = (a, b) => a.every((v, i) => v === b[i]);

export class Game {
  // onBack:      top-bar "Lobby" button
  // onLeave:     "Leave" in the result modal (falls back to onBack)
  // onPlayAgain: async () => ... clears the server board; throw or return false on failure
  // onCellClick: async ({ index, x, y, tile }) => ... sends the move; throw or return false if rejected
  constructor({
    roomKey,
    players,
    mySlot = 0,
    onBack = null,
    onLeave = null,
    onCellClick = null,
    onPlayAgain = null,
    onOpponentLeft = null,
  } = {}) {
    if (!roomKey) throw new Error("Game needs a roomKey");
    if (!Array.isArray(players) || players.length !== 2) {
      throw new Error(
        `Game needs exactly two players, got: ${JSON.stringify(players)}`,
      );
    }

    this.roomKey = roomKey;
    this.players = players.map((p) => ({
      name: p.name,
      points: p.points ?? 0,
    }));
    this.currentTurn = 0;
    this.draws = 0;
    this.mySlot = mySlot;
    this.tile = mySlot === 0 ? "X" : mySlot === 1 ? "O" : null;

    this.isSending = false;
    this.isResetting = false;
    this.isOver = false;
    this.winner = null;
    this.finishedBoard = null; // used to ignore stale polls

    this.onBack = onBack;
    this.onLeave = onLeave;
    this.onCellClick = onCellClick;
    this.onPlayAgain = onPlayAgain;
    this.onOpponentLeft = onOpponentLeft;

    this.resultModal = null;
    this.targetId = null;
    this.copiedTimer = null;
    this.syncStopped = true;
    this.pollTimer = null;
    this.moveChannel = null;
    this.missingPolls = 0;
    this.opponentLeftShown = false;
    this.opponentLeftModal = null;
    this.opponentLeftTimer = null;
    this.isDestroying = false;

    this.initializeElements();
    this.setAttributes();
    this.appendElements();
  }

  get board() {
    return this.boardView.owners;
  }

  get isLocked() {
    return this.boardView.isLocked;
  }

  // ----- Building the screen -----

  // Step 1: Create and initialize variables
  initializeElements() {
    this.container = document.createElement("div");
    this.topBar = document.createElement("div");
    this.backBtn = document.createElement("button");
    this.backIcon = document.createElement("img");
    this.backText = document.createElement("span");
    this.codeBox = document.createElement("div");
    this.codeLabel = document.createElement("strong");
    this.codeValue = document.createElement("span");
    this.copyBtn = document.createElement("button");
    this.copyIcon = document.createElement("img");
    this.turn = document.createElement("p");

    this.scoreBoard = new ScoreBoard({ players: this.players });
    this.boardView = new Board({
      names: this.players.map((p) => p.name),
      isLocked: this.mySlot !== this.currentTurn,
      onCellClick: (index) => this.handleCellClick(index),
    });
  }

  // Step 2: Set attributes and properties for elements
  setAttributes() {
    this.container.classList.add("game");
    this.topBar.classList.add("game-topbar");

    this.backBtn.classList.add("game-back");
    this.backBtn.type = "button";
    this.backBtn.setAttribute("aria-label", "Back to lobby");
    this.backBtn.onclick = () => this.onBack?.();
    this.backIcon.classList.add("game-back-icon");
    this.backIcon.src = "/assets/img/back-icon-white.png";
    this.backIcon.alt = "";
    this.backText.textContent = "Lobby";

    this.codeBox.classList.add("game-code");
    this.codeLabel.textContent = "CODE:";
    this.codeValue.classList.add("game-code-value");
    this.codeValue.textContent = this.roomKey;
    this.copyBtn.classList.add("game-copy");
    this.copyBtn.type = "button";
    this.copyBtn.setAttribute("aria-label", "Copy room code");
    this.copyBtn.onclick = () => this.handleCopy();
    this.copyIcon.classList.add("game-copy-icon");
    this.copyIcon.src = "/assets/img/copy-icon.png";
    this.copyIcon.alt = "";

    this.turn.classList.add("game-turn");
    this.turn.setAttribute("role", "status");
    this.turn.setAttribute("aria-live", "polite");
    this.renderTurn();
  }

  // Step 3: Append elements to build the DOM structure
  appendElements() {
    this.backBtn.append(this.backIcon, this.backText);
    this.copyBtn.append(this.copyIcon);
    this.codeBox.append(this.codeLabel, this.codeValue, this.copyBtn);
    this.topBar.append(this.backBtn, this.codeBox);
    this.container.append(
      this.topBar,
      this.scoreBoard.container,
      this.turn,
      this.boardView.container,
    );
  }

  render(target) {
    const parent = document.getElementById(target);
    if (!parent) return console.error("Target element not found");
    this.targetId = target;
    parent.append(this.container);
  }

  // ----- Syncing -----

  startSyncing() {
    this.syncStopped = false;
    this.missingPolls = 0;
    this.opponentLeftShown = false;
    this.openMoveChannel();
    this.pollBoard();
  }

  stopSyncing() {
    this.syncStopped = true;
    clearTimeout(this.pollTimer);
    this.pollTimer = null;
    this.moveChannel?.close();
    this.moveChannel = null;
  }

  async pollBoard() {
    if (this.syncStopped) return;

    if (!this.isResetting) {
      try {
        const latest = await GameService.getBoard(this.roomKey);
        if (this.syncStopped) return;
        this.handleBoardUpdate(latest);
      } catch (error) {
        console.error("Board check failed:", error);
        this.countMissingPolls();
      }
    }

    if (!this.syncStopped) {
      this.pollTimer = setTimeout(() => this.pollBoard(), POLL_MS);
    }
  }

  handleBoardUpdate(latest) {
    if (this.isResetting) this.missingPolls = 0;
    else if (latest === null) this.countMissingPolls();
    else {
      this.missingPolls = 0;
      this.applyBoard(latest);
    }
  }

  countMissingPolls() {
    if (this.isResetting) {
      this.missingPolls = 0;
      return;
    }
    this.missingPolls++;
    if (this.missingPolls >= MAX_MISSING_POLLS) this.showOpponentLeft();
  }

  openMoveChannel() {
    if (typeof BroadcastChannel === "undefined") return;

    this.moveChannel = new BroadcastChannel(`tictactoe-${this.roomKey}`);
    this.moveChannel.onmessage = async (event) => {
      if (this.syncStopped) return;
      if (event.data === "left") return this.showOpponentLeft();
      if (event.data !== "moved") return;

      try {
        const latest = await GameService.getBoard(this.roomKey);
        if (!this.syncStopped && latest !== null)
          this.handleBoardUpdate(latest);
      } catch (error) {
        console.error("Board refresh failed:", error);
      }
    };
  }

  notifyOtherTab(message) {
    this.moveChannel?.postMessage(message);
  }

  showOpponentLeft() {
    if (this.opponentLeftShown || this.syncStopped) return;
    this.opponentLeftShown = true;

    this.stopSyncing();
    this.closeResultModal();
    this.lockBoard(true);
    this.onOpponentLeft?.("detected");

    this.opponentLeftToast = new RedirectPopup({
      title: this.mySlot === null ? "Game ended" : "Opponent left",
      message: "Going back to the menu...",
      iconSrc: "/assets/gif/banana-leaf.gif",
      duration: OPPONENT_LEFT_REDIRECT_MS,
      onDone: () => this.onOpponentLeft?.("leave"),
    });
    this.opponentLeftToast.render(this.targetId ?? "app");
  }
  // ----- Match state -----

  // cells: 9 values (null | 0 | 1) from the server
  applyBoard(cells) {
    if (!cells || this.isSending || this.isResetting) return;

    if (this.isOver) {
      if (sameBoard(cells, this.board)) return;
      this.resetBoard(); // the other player started a new round
    } else if (this.finishedBoard && sameBoard(cells, this.finishedBoard)) {
      return; // late reply from before the reset
    }

    this.finishedBoard = null;
    this.boardView.setMarks(cells);
    this.updateStatus();
  }

  updateStatus() {
    const winner = this.boardView.findWinner();
    const moves = this.board.filter((owner) => owner !== null).length;

    if (winner !== null || moves === 9) return this.setResult(winner);

    const next = moves % 2;
    this.setTurn(next);
    this.lockBoard(this.mySlot !== next);
  }

  // winnerSlot: 0 | 1, or null for a draw
  setResult(winnerSlot) {
    if (this.isOver) return;
    this.isOver = true;
    this.winner = winnerSlot;
    this.finishedBoard = [...this.board];
    this.lockBoard(true);

    if (winnerSlot === null) this.setDraws(this.draws + 1);
    else this.setPoints(winnerSlot, this.players[winnerSlot].points + 1);

    this.scoreBoard.setActive(winnerSlot);
    this.turn.textContent =
      winnerSlot === null ? "Draw!" : `${this.players[winnerSlot].name} wins!`;
    this.showResultModal(winnerSlot);
  }

  resetBoard() {
    this.closeResultModal();
    this.boardView.reset();
    this.isOver = false;
    this.winner = null;
    this.updateStatus();
  }

  setCell(index, playerIndex) {
    this.boardView.setMark(index, playerIndex);
  }

  clearCell(index) {
    this.boardView.clearMark(index);
  }

  lockBoard(isLocked = true) {
    this.boardView.lock(isLocked);
  }

  setTurn(playerIndex) {
    this.currentTurn = playerIndex;
    this.renderTurn();
  }

  setPoints(playerIndex, points) {
    this.players[playerIndex].points = points;
    this.scoreBoard.setPoints(playerIndex, points);
  }

  setDraws(draws) {
    this.draws = draws;
    this.scoreBoard.setDraws(draws);
  }

  renderTurn() {
    this.scoreBoard.setActive(this.currentTurn, { isCurrent: true });
    this.turn.textContent = `${this.players[this.currentTurn].name}, itusok mo na!`;
  }

  // ----- Result modal -----

  showResultModal(winnerSlot) {
    this.closeResultModal();

    const isSpectator = this.mySlot === null;
    let title = "You lose!";
    let subtext = "Better luck next round.";
    let variant = "default";

    if (winnerSlot === null) {
      title = "It's a draw!";
      subtext = "Nobody wins this time.";
    } else if (isSpectator) {
      title = `${this.players[winnerSlot].name} wins!`;
      subtext = "The round is over.";
    } else if (winnerSlot === this.mySlot) {
      title = "You win!";
      subtext = "Nice one! Three in a row.";
      variant = "winner";
    }

    this.resultModal = new Modal(
      title,
      subtext,
      "Leave",
      isSpectator ? "Close" : "Play again",
      isSpectator ? null : () => this.handlePlayAgain(),
      {
        variant,
        closable: false,
        onDismiss: () => (this.onLeave ?? this.onBack)?.(),
      },
    );
    this.resultModal.render(this.targetId ?? undefined);
  }

  closeResultModal() {
    this.resultModal?.close();
    this.resultModal = null;
  }

  // ----- Handlers -----

  async handleCellClick(index) {
    if (
      this.isLocked ||
      this.isOver ||
      this.isSending ||
      this.board[index] !== null
    )
      return;

    this.isSending = true;
    this.setCell(index, this.mySlot);
    this.lockBoard(true);

    try {
      const result = await this.onCellClick?.({
        index,
        x: index % 3,
        y: Math.floor(index / 3),
        tile: this.tile,
      });
      if (result === false) throw new Error("Move rejected");
    } catch (error) {
      console.error("Move failed:", error);
      this.clearCell(index);
    } finally {
      this.isSending = false;
    }

    this.updateStatus();
  }

  async handlePlayAgain() {
    this.isResetting = true;
    try {
      const result = await this.onPlayAgain?.();
      if (result === false) throw new Error("Reset rejected");
      this.resetBoard();
    } catch (error) {
      console.error("Play again failed:", error);
      this.showResultModal(this.winner); // let the player retry
    } finally {
      this.isResetting = false;
    }
  }

  async handleCopy() {
    try {
      await navigator.clipboard.writeText(this.roomKey);
    } catch (error) {
      const range = document.createRange();
      range.selectNodeContents(this.codeValue);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      document.execCommand("copy");
      selection.removeAllRanges();
    }

    this.codeBox.classList.add("game-code--copied");
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(
      () => this.codeBox.classList.remove("game-code--copied"),
      1500,
    );
  }

  destroy() {
    this.isDestroying = true;
    this.stopSyncing();
    clearTimeout(this.copiedTimer);
    clearTimeout(this.opponentLeftTimer);
    this.closeResultModal();
    this.opponentLeftModal?.close();
    this.opponentLeftModal = null;
    this.scoreBoard.destroy();
    this.boardView.destroy();
    this.container.remove();
  }
}
