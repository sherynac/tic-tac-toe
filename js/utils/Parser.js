const BOARD_SIZE = 9;
const EMPTY_BOARD_MESSAGE = "[GAME NOT YET STARTED]";

function toOwner(value) {
  const symbol = String(value ?? "").trim().toUpperCase();

  if (symbol === "X") return 0;
  if (symbol === "O") return 1;

  return null;
}

// Parses server board text into an array of 9 cells.
export function parseBoard(text) {
  const raw = String(text ?? "").trim();

  if (raw === EMPTY_BOARD_MESSAGE) {
    return null;
  }

  const cells = raw.split(":");

  if (cells.length !== BOARD_SIZE + 1 || cells[BOARD_SIZE] !== "") {
    throw new Error(`Unexpected board format: "${raw}"`);
  }

  return cells.slice(0, BOARD_SIZE).map(toOwner);
}