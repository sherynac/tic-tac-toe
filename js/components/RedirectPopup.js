// A pop-up card with no buttons that closes itself
export class RedirectPopup {
  constructor({ title, message, iconSrc, duration = 5000, onDone = null }) {
    this.duration = duration;
    this.onDone = onDone;
    this.timer = null;

    this.container = document.createElement("div");
    this.card = document.createElement("div");
    this.icon = document.createElement("img");
    this.title = document.createElement("h2");
    this.message = document.createElement("p");

    this.container.classList.add("redirect");
    this.card.classList.add("redirect-card");
    this.card.setAttribute("role", "alert");
    this.icon.classList.add("redirect-icon");
    this.icon.src = iconSrc;
    this.icon.alt = "";
    this.title.classList.add("redirect-title");
    this.title.textContent = title;
    this.message.classList.add("redirect-message");
    this.message.textContent = message;

    this.card.append(this.icon, this.title, this.message);
    this.container.append(this.card);
  }

  render(target) {
    (document.getElementById(target) ?? document.body).append(this.container);
    this.timer = setTimeout(() => {
      this.close();
      this.onDone?.();
    }, this.duration);
  }

  close() {
    clearTimeout(this.timer);
    this.container.remove();
  }
}
