// Board text -> array of 9: null | 0 (X) | 1 (O). Index = y * 3 + x.
// Returns null when there is no board right now (game not started / being reset).
export function parseBoard(text) {
  const raw = String(text ?? "").trim();

  if (raw === "[GAME NOT YET STARTED]") return null;

  const toOwner = (value) => {
    const symbol = String(value ?? "")
      .trim()
      .toUpperCase();
    return symbol === "X" ? 0 : symbol === "O" ? 1 : null;
  };

  if (raw.includes(":")) {
    const cells = raw.split(":");
    if (cells.length === 10 && cells[9] === "")
      return cells.slice(0, 9).map(toOwner);
  }

  try {
    let data = JSON.parse(raw);
    if (data && !Array.isArray(data) && data.board) data = data.board;
    if (Array.isArray(data) && data.flat().length === 9)
      return data.flat().map(toOwner);
  } catch {
    // not JSON, fall through to plain text
  }

  const tokens = raw.includes(",")
    ? raw.replace(/[;|/\n]+/g, ",").split(",")
    : raw.replace(/[\s;|/]+/g, "").split("");

  if (tokens.length !== 9) {
    throw new Error(`Unexpected board format: "${raw}"`);
  }
  return tokens.map(toOwner);
}

export function show(page) {
    if (current) current.remove();
    current = page;
    root.append(page.container);
}
