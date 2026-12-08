import { RoomService } from "../services/lobbyService.js";
import { Loading } from "../components/Loading.js";

// Everything that differs between the three screens lives here.
const MODES = {
    create: {
        theme: "create",
        title: ["Create", "Room"],
        backLabel: "Back to menu",
        avatarSrc: "/assets/img/isaw.png",          // adjust to your actual asset path
        namePlaceholder: "Player 1",
        hasRoomCode: false,
        submitLabel: "Create Game",
        loadingMessage: "Toasting the fishball...",
        submit: (data) => RoomService.createRoom(data)
    },
    join: {
        theme: "join",
        title: ["Join", "Room"],
        backLabel: "Back to menu",
        avatarSrc: "/assets/img/kwek-kwek.png",       // adjust to your actual asset path
        namePlaceholder: "Player 2",
        hasRoomCode: true,
        submitLabel: "Join Room",
        loadingMessage: "Finding your room...",      // change to whatever copy you like
        submit: (data) => RoomService.joinRoom(data)
    },
    // Shown after creating a room: read-only fields + copy button, waits for the second player
    waiting: {
        theme: "create",
        title: ["Create", "Room"],
        backLabel: "Leave room",
        avatarSrc: "/assets/img/isaw.png",          // adjust to your actual asset path
        hasRoomCode: true,
        readOnly: true,
        showCopy: true,
        statusText: "Waiting for your Ka-Tusok ..."
    }
};

export class Lobby {

    // mode: "create" | "join" | "waiting"
    // onSuccess: create/join -> called with the API result; waiting -> called when the second player joins
    // room: only for "waiting", { tusokName, roomCode } as returned by RoomService.createRoom
    // TODO(backend): if your API uses different field names, map them in RoomService.createRoom, not here
    constructor(mode, onBack, onSuccess, room = null) {
        this.config = MODES[mode];
        if (!this.config) throw new Error(`Unknown lobby mode: ${mode}`);
        if (mode === "waiting" && !room) throw new Error("Waiting mode needs a room");

        this.mode = mode;
        this.onBack = onBack;
        this.onSuccess = onSuccess;
        this.room = room;
        this.isLoading = false;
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
        this.errorText = document.createElement("p");

        this.submitBtn = document.createElement("button");
        this.status = document.createElement("p");

        this.loading = this.config.submit ? new Loading(this.config.loadingMessage) : null;
    }

    // Step 2: Set attributes and properties for elements
    setAttributes() {
        this.container.classList.add("lobby", `lobby--${this.config.theme}`);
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
        this.backIcon.alt = "";   // decorative, button already has aria-label
        this.backIcon.onerror = () => console.error("Back icon failed to load:", this.backIcon.src);

        this.title.classList.add("lobby-title");
        this.title.setAttribute("aria-label", this.config.title.join(" "));

        this.titleFirst.classList.add("lobby-title-word", "lobby-title-first");
        this.titleFirst.textContent = this.config.title[0];

        this.titleRoom.classList.add("lobby-title-word", "lobby-title-room");
        this.titleRoom.textContent = this.config.title[1];

        this.content.classList.add("lobby-content");

        this.avatarBox.classList.add("lobby-avatar");
        this.avatarImg.classList.add("lobby-avatar-img");
        this.avatarImg.src = this.config.avatarSrc;
        this.avatarImg.alt = "";   // decorative
        this.avatarImg.onerror = () => console.error("Avatar image failed to load:", this.avatarImg.src);

        this.field.classList.add("lobby-field");

        this.nameLabel.classList.add("lobby-label");
        this.nameLabel.htmlFor = "lobby-name";
        this.nameLabel.textContent = "Tusok Name:";

        this.nameInput.classList.add("lobby-input");
        this.nameInput.id = "lobby-name";
        this.nameInput.type = "text";
        this.nameInput.maxLength = 20;
        this.nameInput.autocomplete = "off";

        this.codeLabel.classList.add("lobby-label");
        this.codeLabel.htmlFor = "lobby-code";
        this.codeLabel.textContent = "Room Code:";

        this.codeWrap.classList.add("lobby-code-wrap");
        if (this.config.showCopy) this.codeWrap.classList.add("lobby-code-wrap--copyable");

        this.codeInput.classList.add("lobby-input");
        this.codeInput.id = "lobby-code";
        this.codeInput.maxLength = 6;
        this.codeInput.type = "text";
        this.codeInput.autocomplete = "off";
        this.codeInput.spellcheck = false;

        if (this.config.readOnly) {
            // Waiting screen: show what was created, nothing to edit or submit
            this.nameInput.readOnly = true;
            this.nameInput.value = this.room.tusokName;
            this.codeInput.readOnly = true;
            this.codeInput.value = this.room.roomCode;
        } else {
            this.nameInput.placeholder = this.config.namePlaceholder;
            this.nameInput.oninput = () => this.clearError();
            this.nameInput.onkeydown = (event) => {
                if (event.key === "Enter") this.handleSubmit();
            };

            this.codeInput.setAttribute("aria-describedby", "lobby-error");
            this.codeInput.oninput = () => this.clearError();
            this.codeInput.onkeydown = (event) => {
                if (event.key === "Enter") this.handleSubmit();
            };
        }

        this.copyBtn.classList.add("lobby-copy");
        this.copyBtn.type = "button";
        this.copyBtn.setAttribute("aria-label", "Copy room code");
        this.copyBtn.onclick = () => this.handleCopy();

        this.copyIcon.classList.add("lobby-copy-icon");
        this.copyIcon.src = "/assets/img/copy-icon.png";   // adjust to your actual asset path
        this.copyIcon.alt = "";   // decorative, button already has aria-label
        this.copyIcon.onerror = () => console.error("Copy icon failed to load:", this.copyIcon.src);

        this.errorText.classList.add("lobby-error");
        this.errorText.id = "lobby-error";
        this.errorText.setAttribute("role", "alert");
        this.errorText.hidden = true;

        this.submitBtn.classList.add("lobby-btn");
        this.submitBtn.type = "button";
        this.submitBtn.textContent = this.config.submitLabel ?? "";
        this.submitBtn.onclick = () => this.handleSubmit();

        this.status.classList.add("lobby-status");
        this.status.setAttribute("role", "status");
        this.status.setAttribute("aria-live", "polite");
        this.status.textContent = this.config.statusText ?? "";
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

        this.content.append(this.avatarBox);
        this.avatarBox.append(this.avatarImg);

        this.content.append(this.field);
        this.field.append(this.nameLabel);
        this.field.append(this.nameInput);

        if (this.config.hasRoomCode) {
            this.field.append(this.codeLabel);
            this.field.append(this.codeWrap);
            this.codeWrap.append(this.codeInput);

            if (this.config.showCopy) {
                this.codeWrap.append(this.copyBtn);
                this.copyBtn.append(this.copyIcon);
            }
        }

        if (this.config.submit) {
            this.field.append(this.errorText);
            this.card.append(this.submitBtn);
        } else {
            this.card.append(this.status);
        }
    }

    // Create / Join: validate, call the API through RoomService, then hand the result to onSuccess
    async handleSubmit() {
        if (this.isLoading || !this.config.submit) return;
        this.clearError();

        // Falls back to the placeholder name when the input is left empty
        const payload = {
            tusokName: this.nameInput.value.trim() || this.nameInput.placeholder
        };

        if (this.mode === "join") {
            const roomCode = this.codeInput.value.trim();
            if (!roomCode) {
                this.showError("Enter a room code.");
                return;
            }
            payload.roomCode = roomCode;
        }

        this.setLoading(true);

        try {
            const result = await this.config.submit(payload);
            if (typeof this.onSuccess === "function") this.onSuccess(result);
        } catch (error) {
            console.error(`Failed to ${this.mode} room:`, error);
            this.showError(error.message || "Something went wrong. Please try again.");
        } finally {
            this.setLoading(false);
        }
    }

    setLoading(isLoading) {
        this.isLoading = isLoading;
        this.submitBtn.disabled = isLoading;

        if (isLoading) {
            this.loading.render("app");
        } else {
            this.loading.remove();
        }
    }

    showError(message) {
        this.errorText.textContent = message;
        this.errorText.hidden = false;

        if (this.mode === "join") {
            this.codeInput.classList.add("lobby-input--invalid");
            this.codeInput.setAttribute("aria-invalid", "true");
        }
    }

    clearError() {
        this.errorText.textContent = "";
        this.errorText.hidden = true;
        this.codeInput.classList.remove("lobby-input--invalid");
        this.codeInput.removeAttribute("aria-invalid");
    }

    // Waiting: copy the room code to the clipboard and flash a "Copied!" hint
    async handleCopy() {
        try {
            await navigator.clipboard.writeText(this.room.roomCode);
        } catch (error) {
            // Fallback for browsers/contexts where the Clipboard API isn't available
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

    // Waiting: called by RoomService.watchRoom when the second player joins
    handleOpponentJoined(room) {
        // TODO(backend): room is whatever RoomService.watchRoom reports once the second player joins
        if (typeof this.onSuccess === "function") this.onSuccess(room);
    }

    // Render the component to a target element (waiting mode also starts watching for the second player)
    render(target = "app") {
        const parent = document.getElementById(target);
        if (parent) {
            parent.append(this.container);

            if (this.mode === "waiting") {
                this.stopWatching = RoomService.watchRoom(
                    this.room.roomCode,
                    (room) => this.handleOpponentJoined(room)
                );
            }
        } else {
            console.error("Target element not found");
        }
    }

    remove() {
        if (typeof this.stopWatching === "function") this.stopWatching();
        clearTimeout(this.copiedTimer);
        if (this.loading) this.loading.remove();
        this.container.remove();
    }
}