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

const MARK_IMAGES = [
  "/assets/img/isaw-symbol.png",
  "/assets/img/kwek-kwek-symbol.png",
];

// Draws the board and reports clicks. It knows nothing about turns or the server.
export class Board {
  constructor({
    names = ["Isaw Master", "Quick Quick"],
    isLocked = false,
    onCellClick = null,
  } = {}) {
    this.names = names;
    this.owners = Array(9).fill(null); // null | 0 | 1
    this.isLocked = isLocked;
    this.onCellClick = onCellClick;

    this.initializeElements();
    this.setAttributes();
    this.appendElements();
  }

  // Step 1: Create and initialize variables
  initializeElements() {
    this.container = document.createElement("div");
    this.leaf = document.createElement("img");
    this.boardEl = document.createElement("div");
    this.boardTexture = document.createElement("div");
    this.grid = document.createElement("div");
    this.cells = Array.from({ length: 9 }, () => ({
      btn: document.createElement("button"),
      mark: document.createElement("img"),
    }));
    this.sticks = document.createElement("div");
    this.stickEls = Array.from({ length: 4 }, () =>
      document.createElement("div"),
    );
  }

  // Step 2: Set attributes and properties for elements
  setAttributes() {
    this.container.classList.add("game-board-wrap");

    this.leaf.classList.add("game-leaf");
    this.leaf.src = "/assets/img/leaf-pic.png";
    this.leaf.alt = "";
    this.leaf.onerror = () =>
      console.error("Leaf image failed to load:", this.leaf.src);

    this.boardEl.classList.add("game-board");
    this.boardTexture.classList.add("game-board-texture");
    this.boardTexture.setAttribute("aria-hidden", "true");

    this.grid.classList.add("game-grid");
    this.grid.setAttribute("role", "group");
    this.grid.setAttribute("aria-label", "Tic-tac-toe board");

    this.cells.forEach((cell, index) => {
      cell.btn.classList.add("game-cell");
      cell.btn.type = "button";
      cell.btn.dataset.index = index;
      cell.btn.onclick = () => this.handleCellClick(index);
      cell.mark.classList.add("game-cell-mark");
      cell.mark.alt = "";
      this.renderCell(index);
    });

    this.sticks.classList.add("game-sticks");
    this.sticks.setAttribute("aria-hidden", "true");
    ["v1", "v2", "h1", "h2"].forEach((id, i) => {
      this.stickEls[i].classList.add(
        "game-stick",
        `game-stick--${id[0]}`,
        `game-stick--${id}`,
      );
    });
  }

  // Step 3: Append elements to build the DOM structure
  appendElements() {
    this.container.append(this.leaf, this.boardEl);
    this.boardEl.append(this.boardTexture, this.grid);
    this.sticks.append(...this.stickEls);
    this.grid.append(this.sticks);
    this.cells.forEach((cell) => {
      cell.btn.append(cell.mark);
      this.grid.append(cell.btn);
    });
  }

  setMark(index, slot) {
    this.owners[index] = slot;
    this.renderCell(index);
  }

  clearMark(index) {
    this.setMark(index, null);
  }

  // Sync all 9 cells, redrawing only the changed ones
  setMarks(owners) {
    owners.forEach((owner, index) => {
      if (this.owners[index] !== owner) this.setMark(index, owner);
    });
  }

  lock(isLocked = true) {
    this.isLocked = isLocked;
    this.cells.forEach((_, index) => this.renderCell(index));
  }

  reset() {
    this.owners.fill(null);
    this.cells.forEach((_, index) => this.renderCell(index));
  }

  // The slot (0 or 1) with three in a row, or null
  findWinner() {
    for (const [a, b, c] of WIN_LINES) {
      const owner = this.owners[a];
      if (
        owner !== null &&
        owner === this.owners[b] &&
        owner === this.owners[c]
      ) {
        return owner;
      }
    }
    return null;
  }

  renderCell(index) {
    const cell = this.cells[index];
    const owner = this.owners[index];
    const position = `Row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}`;

    cell.mark.hidden = owner === null;
    if (owner === null) cell.mark.removeAttribute("src");
    else cell.mark.src = MARK_IMAGES[owner];

    cell.btn.disabled = owner !== null || this.isLocked;
    cell.btn.setAttribute(
      "aria-label",
      `${position}, ${owner === null ? "empty" : this.names[owner]}`,
    );
  }

  handleCellClick(index) {
    if (this.isLocked || this.owners[index] !== null) return;
    this.onCellClick?.(index);
  }

  destroy() {
    this.container.remove();
  }
}
