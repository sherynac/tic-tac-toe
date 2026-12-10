import { Game } from "../pages/Game.js";
import { GameService } from "../services/GameService.js";

const POLL_MS = 1000;
const MAX_MISSING_POLLS = 3;
const OPPONENT_LEFT_REDIRECT_MS = 2000;

const sameBoard = (a, b) => a.every((v, i) => v === b[i]);

/** The game flow: turns, scores, moves, rounds and syncing. */
export class GameController {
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
        `Game needs exactly two players, got: ${JSON.stringify(players)}`
      );
    }

    this.roomKey = roomKey;
    this.players = players.map((p) => ({
      name: p.name,
      points: p.points ?? 0,
    }));
    this.mySlot = mySlot;
    this.tile = mySlot === 0 ? "X" : mySlot === 1 ? "O" : null;
    this.currentTurn = 0;
    this.draws = 0;

    this.isSending = false;
    this.isResetting = false;
    this.isOver = false;
    this.isDestroyed = false;
    this.winner = null;
    this.finishedBoard = null;

    this.syncStopped = true;
    this.pollTimer = null;
    this.missingPolls = 0;
    this.opponentLeftShown = false;

    this.onBack = onBack;
    this.onLeave = onLeave;
    this.onCellClick = onCellClick;
    this.onPlayAgain = onPlayAgain;
    this.onOpponentLeft = onOpponentLeft;

    this.view = new Game({
      roomKey,
      players: this.players,
      mySlot,
      isLocked: mySlot !== this.currentTurn,
      onBack: () => this.onBack?.(),
      onCellClick: (index) => this.handleCellClick(index),
    });
    this.view.showTurn(this.currentTurn);
  }

  get container() {
    return this.view.container;
  }

  get board() {
    return this.view.board;
  }

  get isLocked() {
    return this.view.isLocked;
  }

  render(target) {
    this.view.render(target);
  }

  // Syncing
  startSyncing() {
    this.syncStopped = false;
    this.missingPolls = 0;
    this.opponentLeftShown = false;
    this.pollBoard();
  }

  stopSyncing() {
    this.syncStopped = true;
    clearTimeout(this.pollTimer);
    this.pollTimer = null;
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

  showOpponentLeft() {
    if (this.opponentLeftShown || this.syncStopped) return;
    this.opponentLeftShown = true;

    this.stopSyncing();
    this.view.closeResultModal();
    this.lockBoard(true);
    this.onOpponentLeft?.("detected");
    this.view.showOpponentLeft({
      duration: OPPONENT_LEFT_REDIRECT_MS,
      onDone: () => this.onOpponentLeft?.("leave"),
    });
  }

  // Match states
  applyBoard(cells) {
    if (!cells || this.isSending || this.isResetting) return;

    if (this.isOver) {
      if (sameBoard(cells, this.board)) return;
      this.resetBoard(); // the other player started a new round
    } else if (this.finishedBoard && sameBoard(cells, this.finishedBoard)) {
      return; // late reply from before the reset
    }

    this.finishedBoard = null;
    this.view.setMarks(cells);
    this.updateStatus();
  }

  updateStatus() {
    const winner = this.view.findWinner();
    const moves = this.board.filter((owner) => owner !== null).length;

    if (winner !== null || moves === 9) return this.setResult(winner);

    const next = moves % 2;
    this.setTurn(next);
    this.lockBoard(this.mySlot !== next);
  }

  setResult(winnerSlot) {
    if (this.isOver) return;
    this.isOver = true;
    this.winner = winnerSlot;
    this.finishedBoard = [...this.board];
    this.lockBoard(true);

    if (winnerSlot === null) this.setDraws(this.draws + 1);
    else this.setPoints(winnerSlot, this.players[winnerSlot].points + 1);

    this.view.showWinner(winnerSlot);
    this.showResultModal(winnerSlot);
  }

  showResultModal(winnerSlot) {
    this.view.showResultModal(winnerSlot, {
      onPlayAgain: () => this.handlePlayAgain(),
      onLeave: () => (this.onLeave ?? this.onBack)?.(),
    });
  }

  resetBoard() {
    this.view.closeResultModal();
    this.view.resetBoard();
    this.isOver = false;
    this.winner = null;
    this.updateStatus();
  }

  lockBoard(isLocked = true) {
    this.view.lockBoard(isLocked);
  }

  setTurn(playerIndex) {
    this.currentTurn = playerIndex;
    this.view.showTurn(playerIndex);
  }

  setPoints(playerIndex, points) {
    this.players[playerIndex].points = points;
    this.view.setPoints(playerIndex, points);
  }

  setDraws(draws) {
    this.draws = draws;
    this.view.setDraws(draws);
  }

  // Handlers
  async handleCellClick(index) {
    if (
      this.isLocked ||
      this.isOver ||
      this.isSending ||
      this.board[index] !== null
    )
      return;

    this.isSending = true;
    this.lockBoard(true);

    try {
      await this.onCellClick?.({
        index,
        x: index % 3,
        y: Math.floor(index / 3),
        tile: this.tile,
      });
    } catch (error) {
      console.error("Move failed:", error);
      this.view.showMoveError();
    } finally {
      this.isSending = false;
    }
  }

  async handlePlayAgain() {
    this.isResetting = true;
    try {
      const result = await this.onPlayAgain?.();
      if (this.isDestroyed) return;
      if (result === false) throw new Error("Reset rejected");
      this.resetBoard();
    } catch (error) {
      console.error("Play again failed:", error);
      if (!this.isDestroyed) this.showResultModal(this.winner); // let the player retry
    } finally {
      this.isResetting = false;
    }
  }

  destroy() {
    this.isDestroyed = true;
    this.stopSyncing();
    this.view.destroy();
  }
}