// import { Modal } from "./components/Modal.js";
// import { Menu } from "./pages/Menu.js"

// const leaveModal = new Modal("Leaving Early?", "Leaving will lose all match progress", "Leave", "Cancel", () => {
//     alert("leave");
// });
// leaveModal.render("app");


// const menu = new Menu;
// menu.render("app");

// const winnerModal = new Modal("Quick Quick Wins", "Ready for the next round?", "Leave", "Next Round", () => {
//     alert("next round");
// }, { variant: "winner" });
// winnerModal.render("app");


import { Menu } from "./pages/Menu.js";
import { Instructions } from "./pages/Instructions.js";

let menu = null;
let instructions = null;

const showMenu = () => {
    menu = new Menu(
        () => console.log("create room"),   // TODO: replace
        () => console.log("join room"),     // TODO: replace
        showInstructions
    );
    menu.render("app");
};

const showInstructions = () => {
    menu.remove();
    instructions = new Instructions(() => {
        instructions.remove();
        showMenu();
    });
    instructions.render("app");
};

showMenu();   // this call is what starts the app