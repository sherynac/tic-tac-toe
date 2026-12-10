# Tic-Tac-Toe

A tusok-tusok-themed, multiplayer Tic-Tac-Toe game built using HTML5, CSS3, and vanilla JavaScript, with a Java backend running on Payara Server.

## Technologies

**Frontend**
- HTML5
- CSS3
- Vanilla JavaScript

**Backend**
- Java 8
- Payara Server 5

## Getting Started

### Prerequisites

Make sure you have the following installed:
- Java 8
- Payara Server 5
- Visual Studio Code
- Live Server extension for Visual Studio Code

### Installation and Setup

1. Clone the repository:

   ```bash
   git clone https://github.com/sherynac/tic-tac-toe.git
   ```

2. Open the project folder in Visual Studio Code.

3. Start the Payara Server domain:

   Navigate to the Payara 5 `bin` directory and execute:

   ```bash
   asadmin start-domain
   ```

4. Start the frontend using the Live Server extension in Visual Studio Code.

5. Open the application in your browser:

   ```text
   http://localhost:5500
   ```

> **Note:** Ensure that the backend API is deployed and running on Payara Server before starting a game.

## Project Objective

Develop a responsive, browser-based multiplayer Tic-Tac-Toe game that allows two players to compete on a 3×3 grid.

The application enforces turn order, validates player moves, and automatically detects wins and draws. It provides a room-based multiplayer experience where players can create or join games using a unique room key.

The game also supports rematches between existing players and handles game termination when a player leaves. Its interface uses interactive overlays and pop-ups instead of browser alerts, providing a consistent experience across desktop and mobile devices.

Additional features include spectator mode and score tracking.

## Features

- **Two-player gameplay** – Supports two players per game, with X and O as their respective symbols.
- **Room creation** – Create a game room with a unique room key.
- **Join existing games** – Join another player's game using a room key.
- **Turn-based gameplay** – Automatically manages player turns and validates moves.
- **Win and draw detection** – Detects horizontal, vertical, and diagonal winning combinations, as well as draws.
- **Rematch support** – Allows players to start another game with the same opponent.
- **Session management** – Ends the game when a player leaves.
- **Spectator mode** – Allows additional users to watch an ongoing game.
- **Score tracking** – Keeps track of player scores across rematches.
- **Responsive interface** – Supports both desktop and mobile browsers.
- **Interactive UI** – Uses modals, overlays, and pop-ups instead of browser alerts.

## Game Mechanics

1. Each game consists of a 3×3 grid with nine playable squares.
2. A game requires two players before gameplay can begin.
3. The first player is assigned **X**, and the second player is assigned **O**.
4. Player X takes the first turn.
5. Players alternate turns, placing their assigned symbols in vacant squares.
6. A player cannot place a symbol in an occupied square or make a move outside their turn.
7. The first player to form a line of three matching symbols wins. Winning combinations can be horizontal, vertical, or diagonal.
8. If all nine squares are occupied and neither player has won, the game ends in a draw.
9. After a game ends, players can start a rematch with the same opponent.
10. If a player leaves the game, the session ends for both players.

## Optional Features

The application also implements the following optional enhancements:

- **Spectator Mode (+3)** – Allows users to watch an ongoing multiplayer game without participating.
- **Score Tracking (+3)** – Tracks player scores across consecutive games as long as the players remain in the session.