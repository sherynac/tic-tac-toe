import { HostRoom } from "../components/HostRoom.js";
import { WaitRoom } from "../components/WaitRoom.js";
import { JoinRoom } from "../components/JoinRoom.js";
import { RoomService } from "../services/lobbyService.js";

export class Lobby {
  constructor(onBack, onSuccess, room) {
    this.onBack = onBack; // back arrow
    this.onSuccess = onSuccess; // API call succeeded / second player joined -> app.js decides what's next
    this.room = room ?? {
      roomKey: null,
      player: null,
      symbol: null
    };
    this.component = null; // component currently on screen
  }

  renderHost(target) {
    const hostRoom = new HostRoom({
      onBack: () => this.onBack(),
      onSubmit: async ({ name }) => {
        try {
          const result = await RoomService.createRoom(name);
          this.room.roomKey = result.roomKey;
          console.log("HOSTING PLAYER ", name);
          this.room.player = name;
          this.room.symbol = result.symbol;
          this.onSuccess(this.room);
        } catch (error) {
          console.error("Failed to create room:", error);
          hostRoom.showError(error.message);
        }
      },
    });
    this.show(hostRoom, target);
  }

  renderJoin(target) {
    const joinRoom = new JoinRoom({
        onBack: () => this.onBack(),
        onSubmit: async ({ roomKey, name }) => {
        try {
          const result = await RoomService.joinRoom({roomKey, name});
          this.room.roomKey = roomKey;
          console.log("JOINING PLAYER ", name);
          this.room.player = name;
          this.room.symbol = result.symbol;
          this.onSuccess(this.room);
        } catch (error) {
          console.error("Failed to create room:", error);
          joinRoom.showError(error.message);
        }
      },
    });
    this.show(joinRoom, target);
  }

  renderWait(target) {
    console.log("BEFORE WAIT", this.room);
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
