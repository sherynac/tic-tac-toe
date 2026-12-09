export class Instructions {

    constructor({onBack}) {
        this.onBack = onBack;

        this.rules = [
            "The goal of the game is to be the first name to get three in a row on a 3x3 grid.",
            "The game is to be played by two (2) names",
            "Once the game starts, name 1 will select one of the squares in the grid to place their tusok-tusok.",
            "Followed by name 2's turn to put down their tusok-tusok.",
            "name 2 can either try to block the first name from creating a row of three or focus on creating their own row of three.",
            "Keep alternating moves until one of the names has placed a row of three symbols or until no one can win.",
            "The first name to draw three of his or her symbols in a row, whether it is horizontal, vertical, or diagonal, will win.",
            "If the game board has no more vacant square and both names fail to place a row of three symbols, then it will be a draw"
        ];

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
        this.titleHow = document.createElement("span");
        this.titleTo = document.createElement("span");
        this.titlePlay = document.createElement("span");

        this.rulesBlock = document.createElement("div");
        this.rulesList = document.createElement("ol");
        this.ruleItems = this.rules.map(() => document.createElement("li"));
    }

    // Step 2: Set attributes and properties for elements
    setAttributes() {
        this.container.classList.add("instructions");
        this.card.classList.add("instructions-card");

        this.header.classList.add("instructions-header");

        this.backBtn.classList.add("instructions-back");
        this.backBtn.type = "button";
        this.backBtn.setAttribute("aria-label", "Back to menu");
        this.backBtn.addEventListener("click", () => {
            console.log("INSTRUCTIONS TO BACK")
            this.onBack?.();
        });

        this.backIcon.classList.add("instructions-back-icon");
        this.backIcon.src = "/assets/img/back-icon.png";
        this.backIcon.alt = "";   // decorative, button already has aria-label
        this.backIcon.onerror = () => console.error("Back icon failed to load:", this.backIcon.src);

        this.titleWrap.classList.add("instructions-title-wrap");

        this.title.classList.add("instructions-title");
        this.title.setAttribute("aria-label", "How to play");

        this.titleHow.classList.add("instructions-title-word", "instructions-title-how");
        this.titleHow.textContent = "How";

        this.titleTo.classList.add("instructions-title-word", "instructions-title-to");
        this.titleTo.textContent = "To";

        this.titlePlay.classList.add("instructions-title-word", "instructions-title-play");
        this.titlePlay.textContent = "Play?";

        this.rulesBlock.classList.add("instructions-rules");
        this.rulesList.classList.add("instructions-list");

        this.ruleItems.forEach((item, index) => {
            item.classList.add("instructions-item");
            item.textContent = this.rules[index];
        });
    }

    // Step 3: Append elements to build the DOM structure
    appendElements() {
        this.container.append(this.card);

        this.card.append(this.header);
        this.header.append(this.backBtn);
        this.backBtn.append(this.backIcon);

        this.header.append(this.titleWrap);
        this.titleWrap.append(this.title);
        this.title.append(this.titleHow);
        this.title.append(this.titleTo);
        this.title.append(this.titlePlay);

        this.card.append(this.rulesBlock);
        this.rulesBlock.append(this.rulesList);
        this.ruleItems.forEach((item) => this.rulesList.append(item));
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