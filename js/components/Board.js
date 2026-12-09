const DEFAULT_CONFIG = {
    boardLabel: "Tic-tac-toe board",
    leafSrc: "/assets/img/leaf-pic.png",        // adjust to your actual asset paths
    // One entry per player slot (0 = X, 1 = O): the mark to draw, and the name read out by screen readers
    marks: [
        { src: "/assets/img/isaw-symbol.png", label: "X" },
        { src: "/assets/img/kwek-kwek-symbol.png", label: "O" },
    ],
};

// Draws the board and reports clicks. It knows nothing about players, turns or the server.
export class Board {
    // onCellClick: called with the cell index (0-8) when an empty cell is clicked while unlocked
    constructor({ config = {}, isLocked = false, onCellClick = null } = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.owners = Array(9).fill(null);   // null | 0 | 1 (slot of the player who owns the cell). Read-only from outside.
        this.isLocked = isLocked;
        this.onCellClick = onCellClick;

        this.initializeElements();
        this.setAttributes();
        this.appendElements();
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
        this.leaf = document.createElement("img");
        this.boardEl = document.createElement("div");
        this.boardTexture = document.createElement("div");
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
        this.container.classList.add("game-board-wrap");

        this.leaf.classList.add("game-leaf");
        this.leaf.src = this.config.leafSrc;
        this.leaf.alt = "";
        this.leaf.onerror = () =>
            console.error("Leaf image failed to load:", this.leaf.src);

        this.boardEl.classList.add("game-board");

        this.boardTexture.classList.add("game-board-texture");
        this.boardTexture.setAttribute("aria-hidden", "true");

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
        this.container.append(this.leaf);
        this.container.append(this.boardEl);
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

    // Render the board straight into a target element (a parent component can use `container` instead)
    render(target) {
        const parent = document.getElementById(target);
        if (parent) {
            parent.append(this.container);
        } else {
            console.error("Target element not found");
        }
    }

    // ----- Public updates -----

    // Put a mark (slot 0 or 1) on a cell (0-8)
    setMark(index, slot) {
        this.owners[index] = slot;
        this.renderCell(index);
    }

    // Remove one mark
    clearMark(index) {
        this.owners[index] = null;
        this.renderCell(index);
    }

    // Sync every cell from an array of 9 values (null | 0 | 1). Only cells that changed are redrawn.
    setMarks(owners) {
        owners.forEach((owner, index) => {
            if (this.owners[index] !== owner) {
                this.owners[index] = owner;
                this.renderCell(index);
            }
        });
    }

    // Lock or unlock every empty cell
    lock(isLocked = true) {
        this.isLocked = isLocked;
        this.cells.forEach((_, index) => this.renderCell(index));
    }

    // Clear every mark
    reset() {
        this.owners.fill(null);
        this.cells.forEach((_, index) => this.renderCell(index));
    }

    // ----- Internal -----

    renderCell(index) {
        const cell = this.cells[index];
        const owner = this.owners[index];
        const row = Math.floor(index / 3) + 1;
        const col = (index % 3) + 1;
        const position = `Row ${row}, column ${col}`;

        if (owner === null) {
            cell.mark.hidden = true;
            cell.mark.removeAttribute("src");
            cell.btn.disabled = this.isLocked;
            cell.btn.setAttribute("aria-label", `${position}, empty`);
        } else {
            cell.mark.src = this.config.marks[owner].src;
            cell.mark.hidden = false;
            cell.btn.disabled = true;
            cell.btn.setAttribute("aria-label", `${position}, ${this.config.marks[owner].label}`);
        }
    }

    handleCellClick(index) {
        if (this.isLocked || this.owners[index] !== null) return;
        if (typeof this.onCellClick === "function") this.onCellClick(index);
    }

    destroy() {
        this.container.remove();
    }
}