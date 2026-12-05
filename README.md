# Sudoku

[![Test and deploy](https://github.com/yllkaejupi/sudoku/actions/workflows/deploy.yml/badge.svg)](https://github.com/yllkaejupi/sudoku/actions/workflows/deploy.yml)

A Sudoku game built with **React** and **TypeScript**.

**[▶ Play it here](https://yllkaejupi.github.io/sudoku/)**

Every puzzle has exactly one solution and can be solved by logic alone, without guessing. Difficulty depends on which solving techniques a puzzle needs, and the Hint button explains its reasoning step by step.

![The game mid-way through a medium puzzle, with a hint explaining the next move](docs/screenshot.png)

## Features

- **Three real difficulty levels.** Each one is defined by the techniques you need, not just by how many numbers are missing.
- **Hints that explain themselves.** The next move is highlighted on the board and explained in plain words.
- **Pencil marks** for noting possible numbers in a cell.
- **Undo and redo.**
- **Mistake highlighting.** A number turns red when it clashes with another in the same row, column or box.
- **Timer, pause and best times** for each difficulty.
- **Auto-save.** Close the tab and carry on later.
- **Keyboard and mouse.** There's an on-screen number pad, so it also works on phones.

## How it works

### Making a puzzle

1. Fill an empty grid with random numbers, following the rules (a backtracking solver does this).
2. Remove numbers one at a time, in random order.
3. After each removal, try to solve the puzzle with the techniques allowed for the chosen difficulty. If it can't be solved that way, put the number back.

A puzzle that can be solved step by step with pure logic can only have one solution, so step 3 also guarantees a single answer.

### Difficulty

| Level | Techniques you'll need |
|---|---|
| Easy | Hidden singles and naked singles |
| Medium | Easy techniques, plus pointing and box/line reduction |
| Hard | Medium techniques, plus naked pairs, hidden pairs and naked triples |

The game solves each puzzle the way a person would, always choosing the easiest technique available. The hardest technique it needed decides the puzzle's level.

### Hints

The hint uses the same solver. It finds the easiest next move, highlights the cells involved, and explains why it works. Some moves only become possible after ruling out a few options first, and the hint explains those steps too.

If any of your numbers are wrong, the hint tells you that first, because a hint based on a wrong number would be wrong too.

### Background work

Hard puzzles can take a moment to generate. That work runs in a **Web Worker** (a separate background thread), so the page never freezes while you wait.

## Controls

| Key | Action |
|---|---|
| Click / arrow keys | Select a cell |
| 1–9 | Enter a number |
| Backspace / Delete | Erase |
| N | Notes on or off |
| H | Show a hint |
| P | Pause or resume |
| Esc | Close the hint |
| Ctrl+Z / Ctrl+Y | Undo / redo (Cmd on Mac) |

## Built with

- [React](https://react.dev/) and [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) for development and building
- [Vitest](https://vitest.dev/) for testing

## Running it locally

You'll need [Node.js](https://nodejs.org/) installed.

```bash
npm install     # install the dependencies
npm run dev     # start the game at http://localhost:5173/sudoku/
npm test        # run the tests
npm run build   # build the finished site into the dist folder
```

## Project structure

```
src/
├── logic/              The game rules, with no React code
│   ├── types.ts            Shared types (Grid, Puzzle, Difficulty)
│   ├── board.ts            Grid helpers and rule checks
│   ├── random.ts           Seeded random numbers and shuffling
│   ├── solver.ts           Backtracking solver
│   ├── generator.ts        Makes puzzles at each difficulty
│   ├── techniques.ts       Human-style solving techniques and difficulty rating
│   ├── hint.ts             Builds hints from the techniques
│   ├── game.ts             Game state and every action (a reducer)
│   ├── storage.ts          Saving and loading
│   ├── time.ts             Formats the timer
│   └── *.test.ts           Tests (logic, game, storage, hint)
├── components/
│   ├── Board.tsx           The 9×9 grid
│   ├── Cell.tsx            One cell: a digit, notes, and highlights
│   ├── NumberPad.tsx       On-screen 1–9 buttons
│   ├── Toolbar.tsx         Undo, redo, notes and hint buttons
│   └── HintPanel.tsx       Shows and explains a hint
├── hooks/
│   ├── useGame.ts          Game state with timer and auto-save
│   └── useKeyboardControls.ts  Keyboard shortcuts
├── workers/
│   ├── generator.worker.ts     Runs in the background thread
│   └── generateInBackground.ts Sends requests to it
└── App.tsx             Puts it all together
```

The game logic is kept separate from the user interface, so it can be tested on its own without a browser.

## Testing

The tests cover the rules, the solver, the generator, saving and loading, and every game action. The most important test solves many random puzzles with the human-style techniques and checks that they never place a wrong number.

On every push, GitHub Actions runs the tests and builds the site. The new version is only published to GitHub Pages if everything passes.

## Background

This is a rebuild of a Sudoku game I first wrote in Java with Swing. The new version fixes problems the original had:

| Original (Java) | This version |
|---|---|
| Puzzles could have more than one solution | Always exactly one solution |
| Difficulty was only the number of empty cells | Difficulty is based on solving techniques |
| Mistake checking missed the 3×3 boxes | Checks rows, columns and boxes |
| "Check" said the board was valid even when it wasn't finished | A win is only counted on a full, correct board |
| No hints, notes, undo or saving | All of these |