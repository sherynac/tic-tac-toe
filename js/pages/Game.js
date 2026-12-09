const DEFAULT_CONFIG = {
    backLabel: "Back to lobby",
    backText: "Lobby",
    codeLabel: "CODE:",
    copyLabel: "Copy room code",
    roundsTitle: "Tabla",
    pointsLabel: "PTS",
    roundsLabel: "ROUNDS",
    boardLabel: "Tic-tac-toe board",
    leafSrc: "/assets/img/leaf-pic.png",        // adjust to your actual asset paths
    turnText: (name) => `${name}, itusok mo na!`,
    players: [
        { avatarSrc: "/assets/img/isaw.png", markSrc: "/assets/img/isaw-symbol.png" },
        { avatarSrc: "/assets/img/kwek-kwek.png", markSrc: "/assets/img/kwek-kwek-symbol.png" },
    ],
};

export class Game {
    // roomCode: shown top-right with a copy button
    // players: [{ name, points }, { name, points }]  (index 0 = isaw / red, index 1 = kwek-kwek / blue)
    // onCellClick: called with the cell index (0-8) when an empty cell is clicked
    constructor({ config = {}, roomKey, players, rounds = 1, currentTurn = 0, onBack = null, onCellClick = null } = {}) {
        if (!roomKey) throw new Error("Game needs a roomCode");

        console.log(players);
        console.log("Players", players.length);
        console.log(!Array.isArray(players));

        if (!Array.isArray(players) || players.length !== 2) {
            throw new Error("Game needs exactly two players");
        }

        this.config = { ...DEFAULT_CONFIG, ...config };
        this.roomCode = roomKey;
        this.players = players.map((p) => ({ name: p.name, points: p.points ?? 0 }));
        this.rounds = rounds;
        this.currentTurn = currentTurn;
        this.board = Array(9).fill(null);   // null | 0 | 1 (index of the player who owns the cell)
        this.isLocked = false;
        this.onBack = onBack;
        this.onCellClick = onCellClick;
        this.copiedTimer = null;

        this.initializeElements();
        this.setAttributes();
        this.appendElements();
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

    createCell() {
        return {
            btn: document.createElement("button"),
            mark: document.createElement("img"),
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

        this.boardWrap = document.createElement("div");
        this.boardTexture = document.createElement("div");
        this.leaf = document.createElement("img");
        this.boardEl = document.createElement("div");
        this.grid = document.createElement("div");
        this.cells = Array.from({ length: 9 }, () => this.createCell());

        this.sticks = document.createElement("div");
        this.stickV1 = document.createElement("div");
        this.stickV2 = document.createElement("div");
        this.stickH1 = document.createElement("div");
        this.stickH2 = document.createElement("div");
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
        this.backIcon.src = "/assets/img/back-icon.png";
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

        // Scoreboard
        this.scoreboard.classList.add("game-scoreboard");

        this.cards.forEach((player, i) => {
            const look = this.config.players[i];

            player.card.classList.add("game-player", i === 0 ? "game-player--one" : "game-player--two");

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

        // Whose turn it is
        this.turn.classList.add("game-turn");
        this.turn.setAttribute("role", "status");
        this.turn.setAttribute("aria-live", "polite");
        this.renderTurn();

        // Board
        this.boardWrap.classList.add("game-board-wrap");
        this.boardTexture.classList.add("game-board-texture");
        this.boardTexture.setAttribute("aria-hidden", "true");

        this.leaf.classList.add("game-leaf");
        this.leaf.src = this.config.leafSrc;
        this.leaf.alt = "";
        this.leaf.onerror = () => console.error("Leaf image failed to load:", this.leaf.src);

        this.boardEl.classList.add("game-board");

        this.grid.classList.add("game-grid");
        this.grid.setAttribute("role", "group");
        this.grid.setAttribute("aria-label", this.config.boardLabel);

        this.cells.forEach((cell, index) => {
            cell.btn.classList.add("game-cell");
            cell.btn.type = "button";
            cell.btn.dataset.index = index;
            cell.btn.onclick = () => this.handleCellClick(index);

            cell.mark.classList.add("game-cell-mark");
            cell.mark.alt = "";
            cell.mark.hidden = true;

            this.renderCell(index);
        });

        // The sticks are pure CSS (see game.css)
        this.sticks.classList.add("game-sticks");
        this.sticks.setAttribute("aria-hidden", "true");
        this.stickV1.classList.add("game-stick", "game-stick--v", "game-stick--v1");
        this.stickV2.classList.add("game-stick", "game-stick--v", "game-stick--v2");
        this.stickH1.classList.add("game-stick", "game-stick--h", "game-stick--h1");
        this.stickH2.classList.add("game-stick", "game-stick--h", "game-stick--h2");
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

        this.container.append(this.boardWrap);
        this.boardWrap.append(this.leaf);
        this.boardWrap.append(this.boardEl);
        this.boardEl.append(this.boardTexture);
        this.boardEl.append(this.grid);

        this.grid.append(this.sticks);
        this.sticks.append(this.stickV1);
        this.sticks.append(this.stickV2);
        this.sticks.append(this.stickH1);
        this.sticks.append(this.stickH2);

        this.cells.forEach((cell) => {
            this.grid.append(cell.btn);
            cell.btn.append(cell.mark);
        });
    }

    // Render the component to a target element
    render(target) {
        const parent = document.getElementById(target);
        if (parent) {
            parent.append(this.container);
        } else {
            console.error("Target element not found");
        }
    }

    // ----- Public updates (call these from app.js as the game progresses) -----

    // Put a player's mark (0 or 1) on a cell (0-8)
    setCell(index, playerIndex) {
        this.board[index] = playerIndex;
        this.renderCell(index);
    }

    // Whose turn it is (0 or 1)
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

    // Lock the board while waiting for the opponent (or for spectators)
    lockBoard(isLocked = true) {
        this.isLocked = isLocked;
        this.cells.forEach((_, index) => this.renderCell(index));
    }

    // Clear every mark for a new round
    resetBoard() {
        this.board.fill(null);
        this.cells.forEach((_, index) => this.renderCell(index));
    }

    // ----- Internal rendering -----

    renderCell(index) {
        const cell = this.cells[index];
        const owner = this.board[index];
        const row = Math.floor(index / 3) + 1;
        const col = (index % 3) + 1;
        const position = `Row ${row}, column ${col}`;

        if (owner === null) {
            cell.mark.hidden = true;
            cell.mark.removeAttribute("src");
            cell.btn.disabled = this.isLocked;
            cell.btn.setAttribute("aria-label", `${position}, empty`);
        } else {
            cell.mark.src = this.config.players[owner].markSrc;
            cell.mark.hidden = false;
            cell.btn.disabled = true;
            cell.btn.setAttribute("aria-label", `${position}, ${this.players[owner].name}`);
        }
    }

    renderTurn() {
        this.cards.forEach((player, i) => {
            const isActive = i === this.currentTurn;
            player.card.classList.toggle("game-player--active", isActive);
            if (isActive) player.card.setAttribute("aria-current", "true");
            else player.card.removeAttribute("aria-current");
        });

        this.turn.textContent = this.config.turnText(this.players[this.currentTurn].name);
    }

    renderPoints(playerIndex) {
        this.cards[playerIndex].points.textContent =
            `${this.players[playerIndex].points} ${this.config.pointsLabel}`;
    }

    renderRounds() {
        this.roundsPill.textContent = `${this.rounds} ${this.config.roundsLabel}`;
    }

    // ----- Handlers -----

    handleCellClick(index) {
        if (this.isLocked || this.board[index] !== null) return;
        if (typeof this.onCellClick === "function") this.onCellClick(index);
    }

    // Copy the room code and flash a "copied" state for CSS to style
    async handleCopy() {
        try {
            await navigator.clipboard.writeText(this.roomCode);
        } catch (error) {
            // Fallback for contexts where the Clipboard API isn't available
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
        clearTimeout(this.copiedTimer);
        this.container.remove();
    }
}