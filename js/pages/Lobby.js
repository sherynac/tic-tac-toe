import { HostRoom } from "../components/HostRoom.js";
import { WaitRoom } from "../components/WaitRoom.js";
import { JoinRoom } from "../components/JoinRoom.js";
import { LobbyService } from "../services/LobbyService.js";

export class Lobby {
  constructor({ onBack, onSuccess, room, mode }) {
      this.onBack = onBack;
      this.onSuccess = onSuccess;

      this.room = room ?? {
          roomKey: null,
          name: null,
          symbol: null
      };

      this.mode = mode;
      this.component = null;
  }

  render(target = "app") {
    switch (this.mode) {
        case "host":
            this.showHost(target);
            break;

        case "join":
            this.showJoin(target);
            break;

        case "wait":
            this.showWait(target);
            break;

        default:
            throw new Error(`Invalid lobby mode: ${this.mode}`);
    }
}

  showHost(target) {
    const hostRoom = new HostRoom({
      onBack: () => this.onBack(),
      onSubmit: async ({ name }) => {
        try {
          const result = await LobbyService.createRoom(name);
          this.room.roomKey = result.roomKey;
          console.log("HOSTING name ", name);
          this.room.name = name;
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

  showJoin(target) {
    const joinRoom = new JoinRoom({
        onBack: () => this.onBack(),
        onSubmit: async ({ roomKey, name }) => {
        try {
          const result = await LobbyService.joinRoom({roomKey, name});
          this.room.roomKey = roomKey;
          console.log("JOINING name ", name);
          this.room.name = name;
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

  showWait(target) {
    console.log("BEFORE WAIT", this.room);
    const waitRoom = new WaitRoom({
      room: this.room,
      onBack: () => this.onBack(),
      onnameJoined: (room) => this.onSuccess(room),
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
