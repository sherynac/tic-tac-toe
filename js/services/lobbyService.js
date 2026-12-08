import { generateRoomKey, saveGameSession } from "./storage.js";


const BASE_URL = "http://localhost:8080/TicTacToeServer/tictactoeserver";

export class RoomService {

    static async getData(endpoint, params={}) {        
        try {
            const queryParams = new URLSearchParams(params);
            const url = `${BASE_URL}/${endpoint}?${queryParams}`;

            // 3. Make the GET request
            const response = await fetch(url.toString(), {
                method: 'GET',
                headers: {
                'Accept': 'application/json',
                }
            });

            if (!response.ok) {
                throw new Error(`Request failed (${response.status}): ${url}`);
            }

            const result = await response.text();

            console.log("RESPONSE:", result);


            return result;

        } catch (error) {
          console.error('Fetch failed:', error);
        }
    }
            
    static async createRoom({ tusokName, roomCode }) {
        let roomKey = generateRoomKey();
        console.log("CREATED KEY:", roomKey);

        const result = await RoomService.getData("createGame", {key: roomKey});

        console.log("2. RESPONSE:", result);

        if (result !== "X") {
            console.log("COMPARING ", result, "X");
            throw new Error("That room code is already taken. Try another.");
        }

        return result;
    }

    // Join an existing room by code.
    // Resolves with { tusokName, roomCode, role: "player", symbol: "X" | "O" },
    // or { tusokName, roomCode, role: "spectator", symbol: null } when the game already started.
    static async joinRoom({ tusokName, roomCode }) {
        const code = RoomService.normalizeCode(roomCode);

        try {
            // TODO(backend): confirm the request payload shape
            const body = await RoomService.request(ENDPOINTS.join(code), {
                method: "POST",
                body: { tusokName },
                notFoundMessage: "Room not found. Double-check and try again."
            });

            // Backend answered 200 with "Game has already started" instead of an error status
            if (RoomService.isGameStarted(200, body)) {
                return { tusokName, roomCode: code, role: "spectator", symbol: null };
            }

            // TODO(backend): confirm how the symbol comes back (plain "X"/"O" text or { symbol: "X" })
            const symbol = RoomService.parseSymbol(body);
            if (!symbol) throw new Error("Unexpected response from the server.");

            return { tusokName, roomCode: code, role: "player", symbol };
        } catch (error) {
            // Backend refused with an error status because the room already has 2 players
            if (error.code === "GAME_STARTED") {
                // TODO(backend): if spectators need their own endpoint (e.g. /rooms/:code/spectate), call it here
                return { tusokName, roomCode: code, role: "spectator", symbol: null };
            }
            throw error;
        }
    }

    // TODO(backend): match this to what your backend actually sends when the room already has 2 players
    // (status code and/or message). Currently matches the text "Game has already started" or HTTP 409.
    static isGameStarted(status, body) {
        const text = typeof body === "string" ? body : (body?.message ?? "");
        return status === 409
            || body?.status === "game_started"
            || /already started/i.test(text);
    }

    // Pull "X" or "O" out of a join response (plain text or JSON). Returns null if it isn't one of them.
    static parseSymbol(body) {
        const value = typeof body === "string" ? body : (body?.symbol ?? body?.player ?? "");
        const symbol = String(value).trim().toUpperCase();
        return symbol === "X" || symbol === "O" ? symbol : null;
    }

    // Room codes are case-insensitive: always compare and send them trimmed + uppercase
    static normalizeCode(code) {
        return String(code ?? "").trim().toUpperCase();
    }

    // Auto-generated room code
    static generateCode() {
        const values = crypto.getRandomValues(new Uint32Array(CODE_LENGTH));
        return Array.from(values, (value) => CODE_ALPHABET[value % CODE_ALPHABET.length]).join("");
    }

    // Watch a room you created until a second player joins. Returns a function that stops watching.
    static watchRoom(roomCode, onPlayerJoined, intervalMs = 2000) {
        // TODO(backend): swap this polling for sockets / server-sent events if your backend supports them
        let stopped = false;

        const stop = () => {
            stopped = true;
            clearInterval(timer);
        };

        const timer = setInterval(async () => {
            try {
                const room = await RoomService.request(ENDPOINTS.room(roomCode));

                // TODO(backend): adjust this check to match how your API reports that a second player joined
                if (!stopped && room?.players && room.players.length >= 2) {
                    stop();
                    onPlayerJoined(room);
                }
            } catch (error) {
                console.error("Room check failed:", error);
            }
        }, intervalMs);

        return stop;
    }

    // Leave (or close) a room.
    static async leaveRoom(roomCode) {
        // TODO(backend): confirm the endpoint and method
        return RoomService.request(ENDPOINTS.leave(roomCode), {
            method: "POST"
        });
    }

    // Shared request helper: every failure becomes an Error with a message safe to show to the player.
    // static async request(path, { method = "GET", body, notFoundMessage } = {}) {
    //     let response;

    //     try {
    //         response = await fetch(`${BASE_URL}${path}`, {
    //             method,
    //             headers: { "Content-Type": "application/json" },
    //             body: body ? JSON.stringify(body) : undefined
    //         });
    //     } catch (error) {
    //         throw new Error("Can't reach the server. Check your connection and try again.");
    //     }

    //     // Bodies may be JSON, plain text ("X", "Game has already started") or empty
    //     const parsed = RoomService.parseBody(await response.text());

    //     if (!response.ok) {
    //         if (response.status === 404 && notFoundMessage) {
    //             throw new Error(notFoundMessage);
    //         }

    //         if (RoomService.isGameStarted(response.status, parsed)) {
    //             const gameStartedError = new Error("Game has already started.");
    //             gameStartedError.code = "GAME_STARTED";
    //             throw gameStartedError;
    //         }

    //         const message = typeof parsed === "string" ? parsed : parsed?.message;
    //         throw new Error(message || "Something went wrong. Please try again.");
    //     }

    //     return parsed;
    // }

    static parseBody(text) {
        if (!text) return null;
        try {
            return JSON.parse(text);
        } catch (error) {
            return text.trim();
        }
    }
}