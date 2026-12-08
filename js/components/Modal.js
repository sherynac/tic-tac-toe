export class Modal {

    /**
     * @param {string} title
     * @param {string} subtext
     * @param {string} dismissiveText
     * @param {string} affirmativeText
     * @param {Function} onConfirm
     * @param {object} [options]
     * @param {"default"|"winner"} [options.variant="default"]  "winner" = red title with green last word
     */
    constructor(title, subtext, dismissiveText, affirmativeText, onConfirm, options = {}) {
        this.title = title;
        this.subtext = subtext;
        this.dismissiveText = dismissiveText;
        this.affirmativeText = affirmativeText;
        this.onConfirm = onConfirm;

        this.variant = options.variant ?? "default";

        this.initializeElements();
        this.setAttributes();
        this.appendElements();
    }

    // Step 1: Create and initialize variables
    initializeElements() {
        this.container = document.createElement("div");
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

    // Step 2: Set attributes and properties for elements
    setAttributes() {
        this.container.classList.add("modal-backdrop");

        this.modal.classList.add("modal", `modal--${this.variant}`);
        this.modal.setAttribute("role", "dialog");
        this.modal.setAttribute("aria-modal", "true");
        this.modal.setAttribute("aria-labelledby", "modal-title");

        this.closeBtn.classList.add("modal-close");
        this.closeBtn.type = "button";
        this.closeBtn.setAttribute("aria-label", "Close");
        this.closeBtn.onclick = () => this.close();

        this.closeIcon.src = "/assets/img/close-icon.png";
        this.closeIcon.alt = "";

        this.titleText.id = "modal-title";
        this.titleText.classList.add("modal-title");

        if (this.variant === "winner") {
            // Last word gets its own span so CSS can color it green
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
        this.dismissBtn.onclick = () => this.close();

        this.confirmBtn.classList.add("modal-btn", "modal-btn-confirm");
        this.confirmBtn.type = "button";
        this.confirmBtn.textContent = this.affirmativeText;
        this.confirmBtn.onclick = () => {
            if (typeof this.onConfirm === "function") this.onConfirm();
            this.close();
        };
    }

    // Step 3: Append elements to build the DOM structure
    appendElements() {
        this.container.append(this.modal);

        this.modal.append(this.closeBtn);
        this.closeBtn.append(this.closeIcon);

        this.modal.append(this.titleText);
        if (this.variant === "winner") {
            this.titleText.append(this.titleAccent);
        }

        this.modal.append(this.subtextText);

        this.modal.append(this.actions);
        this.actions.append(this.dismissBtn);
        this.actions.append(this.confirmBtn);
    }

    // Render the component to a target element
    render(target = "app") {
        const parent = document.getElementById(target);
        if (parent) {
            parent.append(this.container);
        } else {
            console.error("Target element not found");
        }
    }

    close() {
        this.container.remove();
    }
}