export class Loading {

    constructor(message = "Loading...") {
        this.message = message;

        this.initializeElements();
        this.setAttributes();
        this.appendElements();
    }

    // Step 1: Create and initialize variables
    initializeElements() {
        this.container = document.createElement("div");
        this.card = document.createElement("div");
        this.icon = document.createElement("img");
        this.text = document.createElement("p");
    }

    // Step 2: Set attributes and properties for elements
    setAttributes() {
        this.container.classList.add("loading-overlay");
        this.container.setAttribute("role", "status");
        this.container.setAttribute("aria-live", "polite");

        this.card.classList.add("loading-overlay-card");

        this.icon.classList.add("loading-overlay-icon");
        this.icon.src = "/assets/gif/frying.gif";   // adjust to your actual asset path
        this.icon.alt = "";   // decorative
        this.icon.onerror = () => console.error("Loading icon failed to load:", this.icon.src);

        this.text.classList.add("loading-overlay-text");
        this.text.textContent = this.message;
    }

    // Step 3: Append elements to build the DOM structure
    appendElements() {
        this.container.append(this.card);
        this.card.append(this.icon);
        this.card.append(this.text);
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

    remove() {
        this.container.remove();
    }
}