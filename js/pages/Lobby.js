import { HostRoom } from "../components/HostRoom.js";
import { WaitRoom } from "../components/WaitRoom.js";
import { RoomService } from "../services/lobbyService.js";

export class Lobby {
    constructor(onBack, onSuccess, room = null) {
        this.onBack = onBack;        // back arrow
        this.onSuccess = onSuccess;  // API call succeeded / second player joined -> app.js decides what's next
        this.room = room;            // { roomCode, tusokName }, set by renderHost or passed in for the waiting screen
        this.component = null;       // component currently on screen
    }

    renderHost(target) {
        const hostRoom = new HostRoom({
            onBack: () => this.onBack(),
            onSubmit: async ({ name }) => {
                try {
                    // The room code only exists after the server creates the room
                    const room = await RoomService.createRoom({ tusokName: name });
                    this.room = room;
                    this.onSuccess(room);
                } catch (error) {
                    console.error("Failed to create room:", error);
                    hostRoom.showError(error.message);
                }
            },
        });
        this.show(hostRoom, target);
    }

    renderJoin(target) {
        // TODO: const joinRoom = new JoinRoom({ ... });
        // this.show(joinRoom, target);
    }

    renderWait(target) {
        const waitRoom = new WaitRoom({
            room: this.room,
            onBack: () => this.onBack(),
            onPlayerJoined: (room) => this.onSuccess(room),
        });
        this.show(waitRoom, target);
    }

    // Swap whatever is on screen for the new component
    show(component, target) {
        this.component?.destroy();
        this.component = component;
        component.render(target);
    }

    remove() {
        this.component?.destroy();
        this.component = null;
    }
}