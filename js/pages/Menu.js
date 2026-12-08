export class Menu {

    constructor(onCreateRoom, onJoinRoom, onInstructions) {
        this.onCreateRoom = onCreateRoom;
        this.onJoinRoom = onJoinRoom;
        this.onInstructions = onInstructions;

        this.initializeElements();
        this.setAttributes();
        this.appendElements();
    }

    // Step 1: Create and initialize variables
    initializeElements() {
        this.container = document.createElement("div");
        this.card = document.createElement("div");
        this.basketGif = document.createElement("img");

        this.title = document.createElement("h1");
        this.titleTic = document.createElement("span");
        this.titleDash1 = document.createElement("span");
        this.titleTac = document.createElement("span");
        this.titleDash2 = document.createElement("span");
        this.titleToe = document.createElement("span");

        this.badge = document.createElement("p");

        this.actions = document.createElement("div");
        this.createRoomBtn = document.createElement("button");
        this.joinRoomBtn = document.createElement("button");
        this.instructionsBtn = document.createElement("button");
    }

    // Step 2: Set attributes and properties for elements
    setAttributes() {
        this.container.classList.add("menu");
        this.card.classList.add("menu-card");

        this.basketGif.classList.add("menu-gif");
        this.basketGif.src = "/assets/gif/hot-tusok.gif";
        this.basketGif.alt = "";   // decorative
        this.basketGif.onerror = () => console.error("Menu gif failed to load:", this.basketGif.src);

        this.title.classList.add("menu-title");
        this.title.setAttribute("aria-label", "Tic-Tac-Toe");

        this.titleTic.classList.add("menu-title-word", "menu-title-tic");
        this.titleTic.textContent = "Tic";

        this.titleDash1.classList.add("menu-title-dash");
        this.titleDash1.setAttribute("aria-hidden", "true");
        this.titleDash1.textContent = "-";

        this.titleTac.classList.add("menu-title-word", "menu-title-tac");
        this.titleTac.textContent = "Tac";

        this.titleDash2.classList.add("menu-title-dash");
        this.titleDash2.setAttribute("aria-hidden", "true");
        this.titleDash2.textContent = "-";

        this.titleToe.classList.add("menu-title-word", "menu-title-toe");
        this.titleToe.textContent = "Toe";

        this.badge.classList.add("menu-badge");
        this.badge.textContent = "Streetfood Edition";

        this.actions.classList.add("menu-actions");

        this.createRoomBtn.classList.add("menu-btn");
        this.createRoomBtn.type = "button";
        this.createRoomBtn.textContent = "Create Room";
        this.createRoomBtn.onclick = () => {
            if (typeof this.onCreateRoom === "function") this.onCreateRoom();
        };

        this.joinRoomBtn.classList.add("menu-btn");
        this.joinRoomBtn.type = "button";
        this.joinRoomBtn.textContent = "Join Room";
        this.joinRoomBtn.onclick = () => {
            if (typeof this.onJoinRoom === "function") this.onJoinRoom();
        };

        this.instructionsBtn.classList.add("menu-btn");
        this.instructionsBtn.type = "button";
        this.instructionsBtn.textContent = "Instructions";
        this.instructionsBtn.onclick = () => {
            if (typeof this.onInstructions === "function") this.onInstructions();
        };
    }

    // Step 3: Append elements to build the DOM structure
    appendElements() {
        this.container.append(this.card);

        this.card.append(this.basketGif);

        this.card.append(this.title);
        this.title.append(this.titleTic);
        this.title.append(this.titleDash1);
        this.title.append(this.titleTac);
        this.title.append(this.titleDash2);
        this.title.append(this.titleToe);

        this.card.append(this.badge);

        this.card.append(this.actions);
        this.actions.append(this.createRoomBtn);
        this.actions.append(this.joinRoomBtn);
        this.actions.append(this.instructionsBtn);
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