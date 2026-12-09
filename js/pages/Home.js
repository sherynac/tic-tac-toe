import { Menu } from "../components/Menu.js";
import { Instructions } from "../components/Instructions.js";

export class Home {

    constructor({ onCreate, onJoin }) {
        this.onCreate = onCreate;
        this.onJoin = onJoin;
        this.current = null;

        this.container = document.createElement("div");
        this.container.classList.add("home");

        this.showMenu();
    }

    // Switch to current view
    show(view) {
        this.current?.remove();
        this.current = view;
        this.container.append(view.container);
    }

    // Menu Calls
    showMenu() {
        this.show(new Menu({
            onCreate: this.onCreate,
            onJoin: this.onJoin,
            onInstructions: () => this.showInstructions()
        }));
    }

    showInstructions() {
        this.show(new Instructions({
            onBack: () => this.showMenu()
        }));
    }

    render(target = "app") {
        const parent = document.getElementById(target);
    
        if (!parent) {
            console.error("Target element not found:", target);
            return;
        }
    
        parent.append(this.container);
    }


    remove() {
        if (this.current) this.current.remove();
        this.container.remove();
    }
}