const DEFAULT_CONFIG = {
  backLabel: "Back to menu",
  title: ["Join", "Room"],
  avatarSrc: "/assets/img/kwek-kwek.png", // adjust to your actual asset path
  nameLabel: "Tusok Name:",
  namePlaceholder: "Quick Quick",
  codeLabel: "Room Code:",
  codePlaceholder: "Enter room code",
  submitLabel: "Join Room",
};

export class JoinRoom {
  constructor({ config = {}, onBack = null, onSubmit = null } = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.onBack = onBack;
    this.onSubmit = onSubmit;

    this.initializeElements();
    this.setAttributes();
    this.appendElements();
  }

  // Step 1: Create and initialize variables
  initializeElements() {
    this.container = document.createElement("div");
    this.card = document.createElement("div");

    this.header = document.createElement("div");
    this.backBtn = document.createElement("button");
    this.backIcon = document.createElement("img");

    this.titleWrap = document.createElement("div");
    this.title = document.createElement("h1");
    this.titleFirst = document.createElement("span");
    this.titleRoom = document.createElement("span");

    this.content = document.createElement("div");
    this.row = document.createElement("div");

    this.avatarBox = document.createElement("div");
    this.avatarImg = document.createElement("img");

    this.field = document.createElement("div");
    this.nameLabel = document.createElement("label");
    this.nameInput = document.createElement("input");
    this.codeLabel = document.createElement("label");
    this.codeInput = document.createElement("input");
    this.errorText = document.createElement("p");

    this.submitBtn = document.createElement("button");
  }

  // Step 2: Set attributes and properties for elements
  setAttributes() {
    this.container.classList.add("lobby", "lobby-join");
    this.card.classList.add("lobby-card");
    this.header.classList.add("lobby-header");

    this.backBtn.classList.add("lobby-back");
    this.backBtn.type = "button";
    this.backBtn.setAttribute("aria-label", this.config.backLabel);
    this.backBtn.onclick = () => {
      if (typeof this.onBack === "function") this.onBack();
    };

    this.backIcon.classList.add("lobby-back-icon");
    this.backIcon.src = "/assets/img/back-icon.png";
    this.backIcon.alt = "";
    this.backIcon.onerror = () =>
      console.error("Back icon failed to load:", this.backIcon.src);

    this.titleWrap.classList.add("lobby-title-wrap");
    this.title.classList.add("lobby-title");
    this.title.setAttribute("aria-label", this.config.title.join(" "));

    this.titleFirst.classList.add("lobby-title-word", "lobby-title-first");
    this.titleFirst.textContent = this.config.title[0];

    this.titleRoom.classList.add("lobby-title-word", "lobby-title-room");
    this.titleRoom.textContent = this.config.title[1];

    this.content.classList.add("lobby-content");
    this.row.classList.add("lobby-row");

    this.avatarBox.classList.add("lobby-avatar");
    this.avatarImg.classList.add("lobby-avatar-img");
    this.avatarImg.src = this.config.avatarSrc;
    this.avatarImg.alt = "";
    this.avatarImg.onerror = () =>
      console.error("Avatar image failed to load:", this.avatarImg.src);

    this.field.classList.add("lobby-field");

    this.nameLabel.classList.add("lobby-label");
    this.nameLabel.htmlFor = "lobby-name";
    this.nameLabel.textContent = this.config.nameLabel;

    this.nameInput.classList.add("lobby-input");
    this.nameInput.id = "lobby-name";
    this.nameInput.type = "text";
    this.nameInput.maxLength = 15;
    this.nameInput.autocomplete = "off";
    this.nameInput.placeholder = this.config.namePlaceholder;
    this.nameInput.oninput = () => this.clearError();
    this.nameInput.onkeydown = (event) => {
      if (event.key === "Enter") this.handleSubmit();
    };

    this.codeLabel.classList.add("lobby-label");
    this.codeLabel.htmlFor = "lobby-code";
    this.codeLabel.textContent = this.config.codeLabel;

    this.codeInput.classList.add("lobby-input");
    this.codeInput.id = "lobby-code";
    this.codeInput.type = "text";
    this.codeInput.maxLength = 6;
    this.codeInput.autocomplete = "off";
    this.codeInput.placeholder = this.config.codePlaceholder
    this.codeInput.spellcheck = false;
    this.codeInput.setAttribute("aria-describedby", "lobby-error");
    this.codeInput.oninput = () => this.clearError();
    this.codeInput.onkeydown = (event) => {
      if (event.key === "Enter") this.handleSubmit();
    };

    this.errorText.classList.add("lobby-error");
    this.errorText.id = "lobby-error";
    this.errorText.setAttribute("role", "alert");
    this.errorText.hidden = true;

    this.submitBtn.classList.add("lobby-btn");
    this.submitBtn.type = "button";
    this.submitBtn.textContent = this.config.submitLabel;
    this.submitBtn.onclick = () => this.handleSubmit();
  }

  // Step 3: Append elements to build the DOM structure
  appendElements() {
    this.container.append(this.card);

    this.card.append(this.header);
    this.header.append(this.backBtn);
    this.backBtn.append(this.backIcon);
    this.header.append(this.titleWrap);
    this.titleWrap.append(this.title);
    this.title.append(this.titleFirst);
    this.title.append(this.titleRoom);

    this.card.append(this.content);

    this.content.append(this.row);
    this.row.append(this.avatarBox);
    this.avatarBox.append(this.avatarImg);

    this.row.append(this.field);
    this.field.append(this.nameLabel);
    this.field.append(this.nameInput);
    this.field.append(this.codeLabel);
    this.field.append(this.codeInput);
    this.field.append(this.errorText);

    this.content.append(this.submitBtn);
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

  async handleSubmit() {
    if (this.submitBtn.disabled) return;

    const name = this.nameInput.value.trim() || this.nameInput.placeholder;
    const roomKey = this.codeInput.value.trim();

    if (!roomKey) {
      this.showError("Enter a room code.");
      this.codeInput.focus();
      return;
    }

    this.clearError();
    this.submitBtn.disabled = true;

    try {
      if (typeof this.onSubmit === "function") {
        await this.onSubmit({ roomKey, name });
      }
    } finally {
      this.submitBtn.disabled = false;
    }
  }

  showError(message) {
    this.errorText.textContent = message;
    this.errorText.hidden = false;
    this.codeInput.classList.add("lobby-input--invalid");
    this.codeInput.setAttribute("aria-invalid", "true");
  }

  clearError() {
    this.errorText.textContent = "";
    this.errorText.hidden = true;
    this.codeInput.classList.remove("lobby-input--invalid");
    this.codeInput.removeAttribute("aria-invalid");
  }

  destroy() {
    this.container.remove();
  }
}
