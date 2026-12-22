# Todo Notes

A responsive todo list where the **+** button creates a blank note you can type straight into. Built with plain HTML, CSS and JavaScript.

## Features

- Press **+** to create a note, then type the title and the note text right inside it
- Every note has a title, text, due date, priority (low, medium, high) and a project
- The **✕** button deletes a note, the checkbox finishes it, and the arrow opens or closes it
- Projects: create your own and switch between them (the default Inbox always stays)
- "Today" view, filters (All, To do, Done) and sorting (newest, due date, priority)
- Everything saves automatically in the browser with localStorage
- Responsive: a slide-in menu and a round + button on phones, plus light and dark themes

## Built with

- HTML5
- CSS3 (Grid, Flexbox, custom properties, soft shadows, media queries, `prefers-color-scheme`)
- Vanilla JavaScript

## How the code is organised

```
todo-list/
├── index.html
├── style.css
└── script.js
```

`script.js` is split into 6 labelled parts, from top to bottom. Each part uses the module pattern (a function that runs once and only shares what the other parts need).

| Part | Job |
|---|---|
| 1. Dates | small date helpers |
| 2. Todo | factory function that creates a note |
| 3. Project | factory function that creates a project |
| 4. Store | all the logic and localStorage (never touches the page) |
| 5. DOM | everything that draws on the page and handles clicks |
| 6. Start | loads the saved notes and shows the page |

The main rule: **the Store never touches the page, and the DOM part never decides the rules.**

## What I practiced

- The module pattern (IIFE) and factory functions
- Separating application logic from DOM code
- Saving and loading with localStorage and `JSON.stringify` / `JSON.parse`
- Event delegation (one listener for all the buttons inside the list)
- Building the page with `createElement` and `textContent`
- Responsive design with CSS Grid, Flexbox and media queries

## Run it locally


git clone https://github.com/zakiya3037/todo-list.git
cd todo-list


Open `index.html` in your browser. No install and no server needed.


## Credits

Project idea from [The Odin Project](https://www.theodinproject.com/).