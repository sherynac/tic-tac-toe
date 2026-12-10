import { Board } from "../components/Board.js";
import { ScoreBoard } from "../components/ScoreBoard.js";
import { Modal } from "../components/Modal.js";
import { Toast } from "../components/Toast.js";
import { RedirectPopup } from "../components/RedirectPopup.js";

const COPIED_STATE_MS = 1500;

/** The game screen: builds the DOM and displays what it is told to. */
export class Game {
  constructor({
    roomKey,
    players,
    mySlot,
    isLocked,
    onBack,
    onCellClick,
  }) {
    this.roomKey = roomKey;
    this.players = players;
    this.mySlot = mySlot;
    this.onBack = onBack;
    this.onCellClick = onCellClick;

    this.targetId = null;
    this.resultModal = null;
    this.opponentLeftPopup = null;
    this.copiedTimer = null;

    this.initializeElements(isLocked);
    this.setAttributes();
    this.appendElements();
  }

  // Step 1: Create and initialize variables
  initializeElements(isLocked) {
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

    this.scoreBoard = new ScoreBoard({
      players: this.players.map((p, i) => ({
        ...p,
        name: i === this.mySlot ? `${p.name} (You)` : p.name,
      })),
    });
    this.boardView = new Board({
      names: this.players.map((p) => p.name),
      isLocked,
      onCellClick: (index) => this.onCellClick(index),
    });
  }

  // Step 2: Set attributes and properties for elements
  setAttributes() {
    this.container.classList.add("game");
    this.topBar.classList.add("game-topbar");

    this.backBtn.classList.add("game-back");
    this.backBtn.type = "button";
    this.backBtn.setAttribute("aria-label", "Back to lobby");
    this.backBtn.onclick = () => this.onBack();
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
  }

  // Step 3: Append elements to build the DOM structure
  appendElements() {
    this.backBtn.append(this.backIcon, this.backText);
    this.copyBtn.append(this.copyIcon);
    this.codeBox.append(this.codeLabel, this.codeValue, this.copyBtn);
    this.topBar.append(this.backBtn, this.codeBox);
    if (this.mySlot === null) this.topBar.append(this.createSpectatorBadge());
    this.container.append(
      this.topBar,
      this.scoreBoard.container,
      this.turn,
      this.boardView.container
    );
  }

  createSpectatorBadge() {
    const badge = document.createElement("div");
    badge.classList.add("game-spectator-badge");
    badge.setAttribute("role", "status");
    badge.textContent = "You are spectating";
    return badge;
  }

  render(target) {
    const parent = document.getElementById(target);
    if (!parent) return console.error("Target element not found");
    this.targetId = target;
    parent.append(this.container);
  }

  // Board
  get board() {
    return this.boardView.owners;
  }

  get isLocked() {
    return this.boardView.isLocked;
  }

  findWinner() {
    return this.boardView.findWinner();
  }

  setMarks(cells) {
    this.boardView.setMarks(cells);
  }

  lockBoard(isLocked) {
    this.boardView.lock(isLocked);
  }

  resetBoard() {
    this.boardView.reset();
  }

  // Status and scores
  showTurn(playerIndex) {
    this.scoreBoard.setActive(playerIndex, { isCurrent: true });
    const name = this.players[playerIndex].name;

    if (this.mySlot === null) {
      this.turn.textContent = `${name}'s turn`;
    } else if (playerIndex === this.mySlot) {
      this.turn.textContent = "Your turn, itusok mo na!";
    } else {
      this.turn.textContent = `Waiting for ${name}...`;
    }
  }

  showWinner(winnerSlot) {
    this.scoreBoard.setActive(winnerSlot);
    this.turn.textContent =
      winnerSlot === null ? "Draw!" : `${this.players[winnerSlot].name} wins!`;
  }

  setPoints(playerIndex, points) {
    this.scoreBoard.setPoints(playerIndex, points);
  }

  setDraws(draws) {
    this.scoreBoard.setDraws(draws);
  }

  // Popups and toasts
  showResultModal(winnerSlot, { onPlayAgain, onLeave }) {
    this.closeResultModal();

    const isSpectator = this.mySlot === null;
    let title = "You lose!";
    let subtext = "Better luck next round.";
    let variant = "loser";

    if (winnerSlot === null) {
      title = "It's a draw!";
      subtext = "Nobody wins this time.";
      variant = "default";
    } else if (isSpectator) {
      title = `${this.players[winnerSlot].name} wins!`;
      subtext = "The round is over.";
      variant = "default";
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
      isSpectator ? null : onPlayAgain,
      { variant, closable: false, onDismiss: onLeave }
    );
    this.resultModal.render(this.targetId ?? undefined);
  }

  closeResultModal() {
    this.resultModal?.close();
    this.resultModal = null;
  }

  showOpponentLeft({ duration, onDone }) {
    Toast.show("left", { duration });

    this.opponentLeftPopup = new RedirectPopup({
      title: this.mySlot === null ? "Game ended" : "Player has left",
      message: "Going back to the menu...",
      iconSrc: "/assets/gif/banana-leaf.gif",
      duration,
      onDone,
    });
    this.opponentLeftPopup.render(this.targetId ?? "app");
  }

  showMoveError() {
    Toast.show("move-error");
  }

  // UI-only behaviour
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
    Toast.show("copied");
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(
      () => this.codeBox.classList.remove("game-code--copied"),
      COPIED_STATE_MS
    );
  }

  destroy() {
    clearTimeout(this.copiedTimer);
    this.closeResultModal();
    this.opponentLeftPopup?.close();
    this.opponentLeftPopup = null;
    this.scoreBoard.destroy();
    this.boardView.destroy();
    this.container.remove();
  }
}