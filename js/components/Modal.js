let modalCount = 0;

export class Modal {
  constructor(
    title,
    subtext,
    dismissiveText,
    affirmativeText,
    onConfirm,
    options = {},
  ) {
    this.title = title;
    this.subtext = subtext;
    this.dismissiveText = dismissiveText;
    this.affirmativeText = affirmativeText;
    this.onConfirm = onConfirm;

    this.variant = options.variant ?? "default";
    this.onDismiss = options.onDismiss ?? null; // runs when the dismiss button is clicked
    this.closable = options.closable ?? true; // false = no X button
    this.id = `modal-title-${++modalCount}`;

    this.initializeElements();
    this.setAttributes();
    this.appendElements();
  }

  initializeElements() {
    this.container = document.createElement("section");
    this.modal = document.createElement("div");
    this.closeBtn = document.createElement("button");
    this.closeIcon = document.createElement("img");
    this.titleText = document.createElement("h2");
    this.titleAccent = document.createElement("span");
    this.subtextText = document.createElement("p");
    this.actions = document.createElement("div");
    this.dismissBtn = document.createElement("button");
    this.confirmBtn = document.createElement("button");
  }

  setAttributes() {
    this.container.classList.add("modal-backdrop");

    this.modal.classList.add("modal", `modal--${this.variant}`);
    this.modal.setAttribute("role", "dialog");
    this.modal.setAttribute("aria-modal", "true");
    this.modal.setAttribute("aria-labelledby", this.id);

    this.closeBtn.classList.add("modal-close");
    this.closeBtn.type = "button";
    this.closeBtn.setAttribute("aria-label", "Close");
    this.closeBtn.onclick = () => this.close();

    this.closeIcon.src = "/assets/img/close-icon.png";
    this.closeIcon.alt = "";

    this.titleText.id = this.id;
    this.titleText.classList.add("modal-title");

    if (this.variant === "winner") {
      const words = this.title.split(" ");
      this.titleAccent.classList.add("modal-title-accent");
      this.titleAccent.textContent = words.pop();
      this.titleText.prepend(words.join(" ") + " ");
    } else {
      this.titleText.textContent = this.title;
    }

    this.subtextText.classList.add("modal-subtext");
    this.subtextText.textContent = this.subtext;

    this.actions.classList.add("modal-actions");

    this.dismissBtn.classList.add("modal-btn", "modal-btn-dismiss");
    this.dismissBtn.type = "button";
    this.dismissBtn.textContent = this.dismissiveText;
    this.dismissBtn.onclick = () => {
      if (typeof this.onDismiss === "function") this.onDismiss();
      this.close();
    };

    this.confirmBtn.classList.add("modal-btn", "modal-btn-confirm");
    this.confirmBtn.type = "button";
    this.confirmBtn.textContent = this.affirmativeText;
    this.confirmBtn.onclick = () => {
      if (typeof this.onConfirm === "function") this.onConfirm();
      this.close();
    };
  }

  appendElements() {
    this.container.append(this.modal);

    if (this.closable) {
      this.modal.append(this.closeBtn);
      this.closeBtn.append(this.closeIcon);
    }

    this.modal.append(this.titleText);
    if (this.variant === "winner") this.titleText.append(this.titleAccent);

    this.modal.append(this.subtextText);
    this.modal.append(this.actions);
    this.actions.append(this.dismissBtn);
    this.actions.append(this.confirmBtn);
  }

  render(target = "app") {
    const parent = document.getElementById(target) ?? document.body;
    parent.append(this.container);
  }

  close() {
    this.container.remove();
  }
}
