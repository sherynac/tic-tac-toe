const AVATARS = ["/assets/img/isaw.png", "/assets/img/kwek-kwek.png"];

export class ScoreBoard {
  // players: [{ name, points }, { name, points }]
  constructor({ players }) {
    this.initializeElements();
    this.setAttributes(players);
    this.appendElements();

    players.forEach((player, i) => this.setPoints(i, player.points));
    this.setDraws(0);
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
    this.cards = [this.createPlayerCard(), this.createPlayerCard()];
    this.drawCard = document.createElement("div");
    this.drawTitle = document.createElement("span");
    this.drawPill = document.createElement("span");
  }

  // Step 2: Set attributes and properties for elements
  setAttributes(players) {
    this.container.classList.add("game-scoreboard");

    this.cards.forEach((player, i) => {
      player.card.classList.add(
        "game-player",
        i === 0 ? "game-player--one" : "game-player--two",
      );
      player.avatarBox.classList.add("game-player-avatar");
      player.avatarImg.classList.add("game-player-avatar-img");
      player.avatarImg.src = AVATARS[i];
      player.avatarImg.alt = "";
      player.avatarImg.onerror = () =>
        console.error("Avatar image failed to load:", player.avatarImg.src);
      player.info.classList.add("game-player-info");
      player.name.classList.add("game-player-name");
      player.name.textContent = players[i].name;
      player.points.classList.add("game-pill");
    });

    this.drawCard.classList.add("game-draws");
    this.drawTitle.classList.add("game-draws-title");
    this.drawTitle.textContent = "Draw";
    this.drawPill.classList.add("game-pill");
  }

  // Step 3: Append elements to build the DOM structure
  appendElements() {
    const [one, two] = this.cards;

    this.drawCard.append(this.drawTitle, this.drawPill);
    this.cards.forEach((player) => {
      player.avatarBox.append(player.avatarImg);
      player.info.append(player.name, player.points);
      player.card.append(player.avatarBox, player.info);
    });
    this.container.append(one.card, this.drawCard, two.card);
  }

  // playerIndex: 0 | 1, or null to highlight nobody
  setActive(playerIndex, { isCurrent = false } = {}) {
    this.cards.forEach((player, i) => {
      const isActive = i === playerIndex;
      player.card.classList.toggle("game-player--active", isActive);
      if (isActive && isCurrent)
        player.card.setAttribute("aria-current", "true");
      else player.card.removeAttribute("aria-current");
    });
  }

  setPoints(playerIndex, points) {
    this.cards[playerIndex].points.textContent =
      `${points} ${points === 1 ? "PT" : "PTS"}`;
  }

  setDraws(count) {
    this.drawPill.textContent = `${count} ${count === 1 ? "PT" : "PTS"}`;
  }

  destroy() {
    this.container.remove();
  }
}
