import { Modal } from "./components/Modal.js";

const leaveModal = new Modal("Leaving Early?", "Leaving will lose all match progress", "Cancel", "Leave", () => {
    alert("leave");
});
leaveModal.render("app");

const winnerModal = new Modal("Quick Quick, Wins", "Ready for the next round?", "Leave", "Next Round", () => {
    alert("next round");
}, { variant: "winner" });
winnerModal.render("app");