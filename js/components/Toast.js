const TYPES = {
  spectator: {
    message: "Spectator mode: Tambay muna.",
    icon: "/assets/img/spectate-toast.png",
    role: "status",
  },
  copied: {
    message: "Room key copied successfully!",
    icon: "/assets/img/link-toast.png",
    role: "status",
  },
  left: {
    message: "A player has left the cart.",
    icon: "/assets/img/left-toast.png",
    role: "alert",
  },
  error: {
    message: "Error connecting to the server.",
    icon: "/assets/img/error-toast.png",
    role: "alert",
  },
};

const DEFAULT_DURATION_MS = 3000;
const EXIT_MS = 200;

export class Toast {
  /**
   * @param {object}   opts
   * @param {"spectator"|"copied"|"left"|"error"} opts.type
   * @param {string}   [opts.message]   overrides the default text
   * @param {number}   [opts.duration]  ms before auto-close (0 = stay until closed)
   * @param {string}   [opts.iconSrc]   overrides the default icon image
   * @param {Function} [opts.onDone]    called after the toast is removed
   */
  constructor({
    type = "error",
    message = null,
    duration = DEFAULT_DURATION_MS,
    iconSrc = null,
    onDone = null,
  } = {}) {
    if (!TYPES[type]) throw new Error(`Unknown toast type: ${type}`);

    this.type = type;
    this.message = message ?? TYPES[type].message;
    this.iconSrc = iconSrc ?? TYPES[type].icon;
    this.duration = duration;
    this.onDone = onDone;

    this.closeTimer = null;
    this.exitTimer = null;
    this.isClosed = false;

    this.initializeElements();
    this.setAttributes();
    this.appendElements();
  }

  // Shortcut: Toast.show("copied") or Toast.show("error", { message: "..." })
  static show(type, options = {}) {
    const toast = new Toast({ type, ...options });
    toast.render();
    return toast;
  }

  static getStack() {
    let stack = document.getElementById("toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.id = "toast-stack";
      stack.classList.add("toast-stack");
      document.body.append(stack);
    }
    return stack;
  }

  // Step 1: Create elements
  initializeElements() {
    this.container = document.createElement("div");
    this.icon = document.createElement("img");
    this.text = document.createElement("p");
  }

  // Step 2: Set attributes and properties
  setAttributes() {
    this.container.classList.add("toast", `toast--${this.type}`);
    this.container.setAttribute("role", TYPES[this.type].role);

    this.icon.classList.add("toast-icon");
    this.icon.src = this.iconSrc;
    this.icon.alt = "";

    this.text.classList.add("toast-text");
    this.text.textContent = this.message;
  }

  // Step 3: Build the DOM structure
  appendElements() {
    this.container.append(this.icon, this.text);
  }

  render(target = null) {
    const parent = target ? document.getElementById(target) : Toast.getStack();
    if (!parent) return console.error("Target element not found");

    parent.append(this.container);

    if (this.duration > 0) {
      this.closeTimer = setTimeout(() => this.close(), this.duration);
    }
  }

  close() {
    if (this.isClosed) return;
    this.isClosed = true;

    clearTimeout(this.closeTimer);
    this.container.classList.add("toast--leaving");

    this.exitTimer = setTimeout(() => {
      this.container.remove();
      this.onDone?.();
    }, EXIT_MS);
  }

  // Remove immediately
  destroy() {
    this.isClosed = true;
    clearTimeout(this.closeTimer);
    clearTimeout(this.exitTimer);
    this.container.remove();
  }
}