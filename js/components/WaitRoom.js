import { RoomService } from "../services/lobbyService.js";

const DEFAULT_CONFIG = {
    backLabel: "Leave room",
    title: ["Waiting", "Room"],
    avatarSrc: "/assets/img/isaw.png",   // adjust to your actual asset path
    nameLabel: "Tusok Name:",
    codeLabel: "Room Code:",
    copyLabel: "Copy room code",
    statusText: "Waiting for your Ka-Tusok ...",
};

export class WaitRoom {
    // room: { tusokName, roomCode } as returned by RoomService.createRoom
    // onPlayerJoined: called once the second player joins
    constructor({ config = {}, room={}, onBack = null, onPlayerJoined = null } = {}) {
        if (!room) throw new Error("WaitRoom needs a room");

        this.config = { ...DEFAULT_CONFIG, ...config };
        this.room = room;
        this.onBack = onBack;
        this.onPlayerJoined = onPlayerJoined;
        this.stopWatching = null;
        this.copiedTimer = null;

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
        this.codeWrap = document.createElement("div");
        this.codeInput = document.createElement("input");
        this.copyBtn = document.createElement("button");
        this.copyIcon = document.createElement("img");

        this.status = document.createElement("p");
    }

    // Step 2: Set attributes and properties for elements
    setAttributes() {
        this.container.classList.add("lobby", "lobby-create");
        this.card.classList.add("lobby-card");
        this.header.classList.add("lobby-header");

        this.backBtn.classList.add("lobby-back");
        this.backBtn.type = "button";
        this.backBtn.setAttribute("aria-label", this.config.backLabel);
        this.backBtn.onclick = () => {
            if (typeof this.onBack === "function") this.onBack(this.room);
        };

        this.backIcon.classList.add("lobby-back-icon");
        this.backIcon.src = "/assets/img/back-icon.png";
        this.backIcon.alt = "";
        this.backIcon.onerror = () =>
            console.error("Back icon failed to load:", this.backIcon.src);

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
        this.nameInput.readOnly = true;
        this.nameInput.value = this.room.tusokName;

        this.codeLabel.classList.add("lobby-label");
        this.codeLabel.htmlFor = "lobby-code";
        this.codeLabel.textContent = this.config.codeLabel;

        this.codeWrap.classList.add("lobby-code-wrap", "lobby-code-wrap--copyable");

        this.codeInput.classList.add("lobby-input");
        this.codeInput.id = "lobby-code";
        this.codeInput.type = "text";
        this.codeInput.readOnly = true;
        this.codeInput.spellcheck = false;
        this.codeInput.value = this.room;

        this.copyBtn.classList.add("lobby-copy");
        this.copyBtn.type = "button";
        this.copyBtn.setAttribute("aria-label", this.config.copyLabel);
        this.copyBtn.onclick = () => this.handleCopy();

        this.copyIcon.classList.add("lobby-copy-icon");
        this.copyIcon.src = "/assets/img/copy-icon.png";   // adjust to your actual asset path
        this.copyIcon.alt = "";
        this.copyIcon.onerror = () =>
            console.error("Copy icon failed to load:", this.copyIcon.src);

        this.status.classList.add("lobby-status");
        this.status.setAttribute("role", "status");
        this.status.setAttribute("aria-live", "polite");
        this.status.textContent = this.config.statusText;
    }

    // Step 3: Append elements to build the DOM structure
    appendElements() {
        this.container.append(this.card);

        this.card.append(this.header);
        this.header.append(this.backBtn);
        this.backBtn.append(this.backIcon);
        this.header.append(this.title);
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
        this.field.append(this.codeWrap);
        this.codeWrap.append(this.codeInput);
        this.codeWrap.append(this.copyBtn);
        this.copyBtn.append(this.copyIcon);

        this.content.append(this.status);
    }

    // Render the component to a target element, then start waiting for the second player
    render(target) {
        const parent = document.getElementById(target);
        if (!parent) {
            console.error("Target element not found");
            return;
        }

        parent.append(this.container);

        this.stopWatching = RoomService.waitPlayers(
            this.room.roomCode,
            () => this.handlePlayerJoined()
        );
    }

    handlePlayerJoined() {
        if (typeof this.onPlayerJoined === "function") {
            this.onPlayerJoined(this.room);
        }
    }

    // Copy the room code and flash a "copied" state for CSS to style
    async handleCopy() {
        try {
            await navigator.clipboard.writeText(this.room.roomCode);
        } catch (error) {
            // Fallback for contexts where the Clipboard API isn't available
            this.codeInput.select();
            document.execCommand("copy");
            this.codeInput.setSelectionRange(0, 0);
        }

        this.codeWrap.classList.add("lobby-code-wrap--copied");
        clearTimeout(this.copiedTimer);
        this.copiedTimer = setTimeout(() => {
            this.codeWrap.classList.remove("lobby-code-wrap--copied");
        }, 1500);
    }

    destroy() {
        if (typeof this.stopWatching === "function") this.stopWatching();
        clearTimeout(this.copiedTimer);
        this.container.remove();
    }
}