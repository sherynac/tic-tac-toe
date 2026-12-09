import { Board } from "../components/Board.js";
import { Modal } from "../components/Modal.js";
import { GameService } from "../services/GameService.js";

const POLL_MS = 1500;
const MAX_MISSING_POLLS = 4;
const OPPONENT_LEFT_REDIRECT_MS = 5000;

const DEFAULT_CONFIG = {
  backLabel: "Back to lobby",
  backText: "Lobby",
  codeLabel: "CODE:",
  copyLabel: "Copy room code",
  roundsTitle: "Draw",
  pointsLabel: "PTS",
  roundsLabel: "ROUNDS",
  boardLabel: "Tic-tac-toe board",
  leafSrc: "/assets/img/leaf-pic.png",
  turnText: (name) => `${name}, itusok mo na!`,
  winText: (name) => `${name} wins!`,
  drawText: "Draw!",
  players: [
    {
      avatarSrc: "/assets/img/isaw.png",
      markSrc: "/assets/img/isaw-symbol.png",
    },
    {
      avatarSrc: "/assets/img/kwek-kwek.png",
      markSrc: "/assets/img/kwek-kwek-symbol.png",
    },
  ],

  winTitle: "You win!",
  loseTitle: "You lose!",
  drawTitle: "It's a draw!",
  winSubtext: "Nice one! Three in a row.",
  loseSubtext: "Better luck next round.",
  drawSubtext: "Nobody wins this time.",
  spectatorSubtext: "The round is over.",
  leaveText: "Leave",
  playAgainText: "Play again",
  spectatorCloseText: "Close",
};

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8], // rows
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8], // columns
  [0, 4, 8],
  [2, 4, 6], // diagonals
];

const sameBoard = (a, b) => a.every((v, i) => v === b[i]);

export class Game {
  // onBack:      top-bar "Lobby" button
  // onLeave:     "Leave" in the result modal (falls back to onBack)
  // onPlayAgain: async () => ... clears the board on the server; throw or return false if it failed
  // onCellClick: async ({ index, x, y, tile }) => ... sends the move; throw or return false if rejected
  constructor({
    config = {},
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
        `Game needs exactly two players, got: ${JSON.stringify(players)}`
      );
    }

    this.config = { ...DEFAULT_CONFIG, ...config };
    this.roomCode = roomKey;
    this.players = players.map((p) => ({
      name: p.name,
      points: p.points ?? 0,
    }));
    this.rounds = 0;
    this.currentTurn = 0;

    this.mySlot = mySlot;
    this.tile = mySlot === 0 ? "X" : mySlot === 1 ? "O" : null;

    this.startLocked = this.mySlot === null || this.mySlot !== this.currentTurn;
    this.isSending = false; // a move request is in flight
    this.isResetting = false; // a "play again" request is in flight
    this.isOver = false; // someone won, or it's a draw
    this.winner = null; // 0 | 1 | null (null + isOver = draw)
    this.finishedBoard = null; // the last finished board, used to ignore stale polls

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

  startSyncing() {
    this.syncStopped = false;
    this.missingPolls = 0;
    this.opponentLeftShown = false;

    this.openMoveChannel();
    this.pollBoard();
}

async pollBoard() {
  if (this.syncStopped) return;

  if (!this.isResetting) {
      try {
          const latest = await GameService.getBoard(this.roomCode);

          if (this.syncStopped) return;

          this.handleBoardUpdate(latest);
      } catch (error) {
          console.error("Board check failed:", error);
          this.countMissingPolls();
      }
  }

  if (!this.syncStopped) {
      this.pollTimer = setTimeout(
          () => this.pollBoard(),
          POLL_MS
      );
  }
}

handleBoardUpdate(latest) {
  if (this.isResetting) {
      this.missingPolls = 0;
      return;
  }

  if (latest === null) {
      this.countMissingPolls();
      return;
  }

  this.missingPolls = 0;
  this.applyBoard(latest);
}

countMissingPolls() {
  if (this.isResetting) {
      this.missingPolls = 0;
      return;
  }

  this.missingPolls++;

  if (this.missingPolls >= MAX_MISSING_POLLS) {
      this.showOpponentLeft();
  }
}

openMoveChannel() {
  if (typeof BroadcastChannel === "undefined") return;

  this.moveChannel = new BroadcastChannel(
      `tictactoe-${this.roomCode}`
  );

  this.moveChannel.onmessage = async (event) => {
      if (this.syncStopped) return;

      if (event.data === "left") {
          this.showOpponentLeft();
          return;
      }

      if (event.data === "moved") {
          try {
              const latest = await GameService.getBoard(this.roomCode);

              if (!this.syncStopped && latest !== null) {
                  this.missingPolls = 0;
                  this.applyBoard(latest);
              }
          } catch (error) {
              console.error("Board refresh failed:", error);
          }
      }
  };
}


notifyOtherTab(message) {
  this.moveChannel?.postMessage(message);
}

stopSyncing() {
  this.syncStopped = true;

  clearTimeout(this.pollTimer);
  this.pollTimer = null;

  this.moveChannel?.close();
  this.moveChannel = null;
}

showOpponentLeft() {
  if (this.opponentLeftShown || this.syncStopped) return;

  this.opponentLeftShown = true;

  this.stopSyncing();
  this.closeResultModal();
  this.lockBoard(true);

  // Close App's leave-confirmation modal, if one is open.
  this.onOpponentLeft?.("detected");

  let handled = false;

  const goMenu = () => {
      if (handled) return;
      handled = true;

      clearTimeout(this.opponentLeftTimer);

      const modal = this.opponentLeftModal;
      this.opponentLeftModal = null;

      modal?.close();

      this.onOpponentLeft?.("leave");
  };

  const isSpectator = this.mySlot === null;

  this.opponentLeftModal = new Modal(
      isSpectator ? "Game ended" : "Opponent left",
      isSpectator
          ? "The players left the game"
          : "The other player left the game",
      "Close",
      "Back to menu",
      goMenu,
      {
          closable: false,
          onDismiss: goMenu,
      }
  );

  this.opponentLeftModal.render(this.targetId ?? "app");

  this.opponentLeftTimer = setTimeout(
      goMenu,
      OPPONENT_LEFT_REDIRECT_MS
  );
}

  get board() {
    return this.boardView.owners;
  }

  get isLocked() {
    return this.boardView.isLocked;
  }

  createPlayerCard() {
    return {
      card: document.createElement("div"),
      avatarBox: document.createElement("div"),
      avatarImg: document.createElement("img"),
      info: document.createElement("div"),
      name: document.createElement("span"),
      points: document.createElement("span"),
    };
  }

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

    this.scoreboard = document.createElement("div");
    this.cards = [this.createPlayerCard(), this.createPlayerCard()];
    this.roundsCard = document.createElement("div");
    this.roundsTitle = document.createElement("span");
    this.roundsPill = document.createElement("span");

    this.turn = document.createElement("p");

    this.boardView = new Board({
      config: {
        boardLabel: this.config.boardLabel,
        leafSrc: this.config.leafSrc,
        marks: this.config.players.map((look, i) => ({
          src: look.markSrc,
          label: this.players[i].name,
        })),
      },
      isLocked: this.startLocked,
      onCellClick: (index) => this.handleCellClick(index),
    });
  }

  // Step 2: Set attributes and properties for elements
  setAttributes() {
    this.container.classList.add("game");
    this.topBar.classList.add("game-topbar");

    this.backBtn.classList.add("game-back");
    this.backBtn.type = "button";
    this.backBtn.setAttribute("aria-label", this.config.backLabel);
    this.backBtn.onclick = () => {
      if (typeof this.onBack === "function") this.onBack();
    };

    this.backIcon.classList.add("game-back-icon");
    this.backIcon.src = "/assets/img/back-icon-white.png";
    this.backIcon.alt = "";
    this.backIcon.onerror = () =>
      console.error("Back icon failed to load:", this.backIcon.src);

    this.backText.textContent = this.config.backText;

    this.codeBox.classList.add("game-code");
    this.codeLabel.textContent = this.config.codeLabel;
    this.codeValue.classList.add("game-code-value");
    this.codeValue.textContent = this.roomCode;

    this.copyBtn.classList.add("game-copy");
    this.copyBtn.type = "button";
    this.copyBtn.setAttribute("aria-label", this.config.copyLabel);
    this.copyBtn.onclick = () => this.handleCopy();

    this.copyIcon.classList.add("game-copy-icon");
    this.copyIcon.src = "/assets/img/copy-icon.png";
    this.copyIcon.alt = "";
    this.copyIcon.onerror = () =>
      console.error("Copy icon failed to load:", this.copyIcon.src);

    this.scoreboard.classList.add("game-scoreboard");

    this.cards.forEach((player, i) => {
      const look = this.config.players[i];

      player.card.classList.add(
        "game-player",
        i === 0 ? "game-player--one" : "game-player--two"
      );

      player.avatarBox.classList.add("game-player-avatar");
      player.avatarImg.classList.add("game-player-avatar-img");
      player.avatarImg.src = look.avatarSrc;
      player.avatarImg.alt = "";
      player.avatarImg.onerror = () =>
        console.error("Avatar image failed to load:", player.avatarImg.src);

      player.info.classList.add("game-player-info");
      player.name.classList.add("game-player-name");
      player.name.textContent = this.players[i].name;
      player.points.classList.add("game-pill");
      this.renderPoints(i);
    });

    this.roundsCard.classList.add("game-rounds");
    this.roundsTitle.classList.add("game-rounds-title");
    this.roundsTitle.textContent = this.config.roundsTitle;
    this.roundsPill.classList.add("game-pill");
    this.renderRounds();

    this.turn.classList.add("game-turn");
    this.turn.setAttribute("role", "status");
    this.turn.setAttribute("aria-live", "polite");
    this.renderTurn();
  }

  // Step 3: Append elements to build the DOM structure
  appendElements() {
    this.container.append(this.topBar);

    this.topBar.append(this.backBtn);
    this.backBtn.append(this.backIcon);
    this.backBtn.append(this.backText);

    this.topBar.append(this.codeBox);
    this.codeBox.append(this.codeLabel);
    this.codeBox.append(this.codeValue);
    this.codeBox.append(this.copyBtn);
    this.copyBtn.append(this.copyIcon);

    this.container.append(this.scoreboard);

    const [one, two] = this.cards;

    this.scoreboard.append(one.card);
    one.card.append(one.avatarBox);
    one.avatarBox.append(one.avatarImg);
    one.card.append(one.info);
    one.info.append(one.name);
    one.info.append(one.points);

    this.scoreboard.append(this.roundsCard);
    this.roundsCard.append(this.roundsTitle);
    this.roundsCard.append(this.roundsPill);

    this.scoreboard.append(two.card);
    two.card.append(two.avatarBox);
    two.avatarBox.append(two.avatarImg);
    two.card.append(two.info);
    two.info.append(two.name);
    two.info.append(two.points);

    this.container.append(this.turn);
    this.container.append(this.boardView.container);
  }

  render(target) {
    const parent = document.getElementById(target);
    if (parent) {
      this.targetId = target;
      parent.append(this.container);
    } else {
      console.error("Target element not found");
    }
  }

  // ----- Public updates (call these from app.js) -----

  // Sync the board from the server: 9 values, each null | 0 (X) | 1 (O), or null if there is no board right now.
  // Safe to call on every poll.
  applyBoard(cells) {
    if (!cells || this.isSending || this.isResetting) return;

    if (this.isOver) {
      // Same board as the finished round: nothing new yet
      if (sameBoard(cells, this.board)) return;
      // The server board changed after the round ended: the other player started a new round
      this.resetBoard();
    } else if (this.finishedBoard && sameBoard(cells, this.finishedBoard)) {
      // A late reply from before the reset: ignore it, or the round would be scored twice
      return;
    }

    this.finishedBoard = null;
    this.boardView.setMarks(cells);
    this.updateStatus();
  }

  setCell(index, playerIndex) {
    this.boardView.setMark(index, playerIndex);
  }

  clearCell(index) {
    this.boardView.clearMark(index);
  }

  setTurn(playerIndex) {
    this.currentTurn = playerIndex;
    this.renderTurn();
  }

  setPoints(playerIndex, points) {
    this.players[playerIndex].points = points;
    this.renderPoints(playerIndex);
  }

  setRounds(rounds) {
    this.rounds = rounds;
    this.renderRounds();
  }

  lockBoard(isLocked = true) {
    this.boardView.lock(isLocked);
  }

  // Clear every mark for a new round. Scores are kept.
  resetBoard() {
    this.closeResultModal();
    this.boardView.reset();
    this.isOver = false;
    this.winner = null;
    this.updateStatus();
  }

  // ----- Game state -----

  findWinner() {
    for (const [a, b, c] of WIN_LINES) {
      const owner = this.board[a];
      if (
        owner !== null &&
        owner === this.board[b] &&
        owner === this.board[c]
      ) {
        return owner;
      }
    }
    return null;
  }

  updateStatus() {
    const winner = this.findWinner();
    const moves = this.board.filter((owner) => owner !== null).length;

    if (winner !== null || moves === 9) {
      this.setResult(winner);
      return;
    }

    const next = moves % 2 === 0 ? 0 : 1;

    this.setTurn(next);
    this.lockBoard(this.mySlot === null || this.mySlot !== next);
  }

  // winnerSlot: 0 | 1, or null for a draw. Runs once per round.
  setResult(winnerSlot) {
    if (this.isOver) return;
    this.isOver = true;
    this.winner = winnerSlot;
    this.finishedBoard = [...this.board];
    this.lockBoard(true);

    // Score: a point for the winner, or +1 on the middle "Draw" card
    if (winnerSlot === null) {
      this.setRounds(this.rounds + 1);
    } else {
      this.setPoints(winnerSlot, this.players[winnerSlot].points + 1);
    }

    this.cards.forEach((player, i) => {
      player.card.classList.toggle("game-player--active", i === winnerSlot);
      player.card.removeAttribute("aria-current");
    });

    this.turn.textContent =
      winnerSlot === null
        ? this.config.drawText
        : this.config.winText(this.players[winnerSlot].name);

    this.showResultModal(winnerSlot);
  }

  // ----- Result modal -----

  showResultModal(winnerSlot) {
    this.closeResultModal();

    const c = this.config;
    let title,
      subtext,
      variant = "default";

    if (winnerSlot === null) {
      title = c.drawTitle;
      subtext = c.drawSubtext;
    } else if (this.mySlot === null) {
      title = c.winText(this.players[winnerSlot].name);
      subtext = c.spectatorSubtext;
    } else if (winnerSlot === this.mySlot) {
      title = c.winTitle;
      subtext = c.winSubtext;
      variant = "winner";
    } else {
      title = c.loseTitle;
      subtext = c.loseSubtext;
    }

    const isSpectator = this.mySlot === null;

    this.resultModal = new Modal(
      title,
      subtext,
      c.leaveText, // dismiss = Leave
      isSpectator ? c.spectatorCloseText : c.playAgainText, // confirm = Play again
      isSpectator ? null : () => this.handlePlayAgain(),
      {
        variant,
        closable: false,
        onDismiss: () => {
          const leave = this.onLeave ?? this.onBack;
          if (typeof leave === "function") leave();
        },
      }
    );
    this.resultModal.render(this.targetId ?? undefined);
  }

  closeResultModal() {
    if (this.resultModal) {
      this.resultModal.close();
      this.resultModal = null;
    }
  }

  async handlePlayAgain() {
    this.isResetting = true;
    try {
      if (typeof this.onPlayAgain === "function") {
        const result = await this.onPlayAgain();
        if (result === false) throw new Error("Reset rejected");
      }
      this.resetBoard(); // new round on this screen, scores kept
    } catch (error) {
      console.error("Play again failed:", error);
      this.showResultModal(this.winner); // let the player retry
    } finally {
      this.isResetting = false;
    }
  }

  // ----- Internal rendering -----

  renderTurn() {
    this.cards.forEach((player, i) => {
      const isActive = i === this.currentTurn;
      player.card.classList.toggle("game-player--active", isActive);
      if (isActive) player.card.setAttribute("aria-current", "true");
      else player.card.removeAttribute("aria-current");
    });

    this.turn.textContent = this.config.turnText(
      this.players[this.currentTurn].name
    );
  }

  renderPoints(playerIndex) {
    this.cards[
      playerIndex
    ].points.textContent = `${this.players[playerIndex].points} ${this.config.pointsLabel}`;
  }

  renderRounds() {
    this.roundsPill.textContent = `${this.rounds} ${this.config.roundsLabel}`;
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

    const x = index % 3;
    const y = Math.floor(index / 3);

    this.isSending = true;
    this.setCell(index, this.mySlot);
    this.lockBoard(true);

    try {
      if (typeof this.onCellClick === "function") {
        const result = await this.onCellClick({ index, x, y, tile: this.tile });
        if (result === false) throw new Error("Move rejected");
      }
      this.isSending = false;
    } catch (error) {
      console.error("Move failed:", error);
      this.isSending = false;
      this.clearCell(index);
    }

    this.updateStatus();
  }

  async handleCopy() {
    try {
      await navigator.clipboard.writeText(this.roomCode);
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
    this.copiedTimer = setTimeout(() => {
      this.codeBox.classList.remove("game-code--copied");
    }, 1500);
  }

  destroy() {
    this.isDestroying = true;

    this.stopSyncing();

    clearTimeout(this.copiedTimer);
    clearTimeout(this.opponentLeftTimer);

    this.closeResultModal();

    this.opponentLeftModal?.close();
    this.opponentLeftModal = null;

    this.boardView.destroy();
    this.container.remove();
}
}
