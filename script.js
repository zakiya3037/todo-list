// =====================================================================
//  Todo Notes: everything in one file, split into 6 clearly labelled parts.
//  Each part uses the "module pattern": a function that runs once and only
//  shares (returns) what other parts are allowed to use.
//
//  1. Dates    small date helpers
//  2. Todo     factory function that creates a note
//  3. Project  factory function that creates a project
//  4. Store    all the logic and localStorage (never touches the page)
//  5. DOM      everything that draws on the page
//  6. Start    loads the saved data and shows the page
// =====================================================================

// ---------------------------------------------------------------------
// 1. Dates
// Small date helpers (plain JavaScript, no library needed).
// Dates are stored as "YYYY-MM-DD" text, the same format <input type="date"> uses.
// ---------------------------------------------------------------------
const Dates = (() => {
  const pad = (n) => String(n).padStart(2, "0");

  const toInputDate = (date = new Date()) =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

  const todayString = () => toInputDate();

  function addDays(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return toInputDate(date);
  }

  const isOverdue = (dueDate) => Boolean(dueDate) && dueDate < todayString();

  function describeDue(dueDate) {
    if (!dueDate) return "";
    if (dueDate === todayString()) return "Today";
    if (dueDate === addDays(1)) return "Tomorrow";

    const text = new Date(`${dueDate}T00:00`).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    return isOverdue(dueDate) ? `Overdue · ${text}` : text;
  }

  return { todayString, addDays, isOverdue, describeDue };
})();

// ---------------------------------------------------------------------
// 2. Todo
// A todo (note) is a plain object made by a factory function.
// Plain objects survive JSON.stringify / JSON.parse (localStorage) with nothing lost,
// so the actions that change a todo live in store.js instead of on the object.
// ---------------------------------------------------------------------
const Todo = (() => {
  const PRIORITIES = ["low", "medium", "high"];

  const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  function createTodo({
    id,
    title = "",
    description = "",
    dueDate = "",
    priority = "medium",
    completed = false,
    projectId = "inbox",
    createdAt,
  } = {}) {
    return {
      id: id ?? makeId(),
      title: String(title).trim(),
      description: String(description).trim(),
      dueDate,
      priority: PRIORITIES.includes(priority) ? priority : "medium",
      completed: Boolean(completed),
      projectId,
      createdAt: createdAt ?? Date.now(),
    };
  }

  return { PRIORITIES, makeId, createTodo };
})();

// ---------------------------------------------------------------------
// 3. Project
// A project is a named list of todos.
// ---------------------------------------------------------------------
const Project = (() => {
  function createProject(name, { id, todos = [] } = {}) {
    return {
      id: id ?? Todo.makeId(),
      name: String(name).trim(),
      todos,
    };
  }

  return { createProject };
})();

// ---------------------------------------------------------------------
// 4. Store
// All the application logic and the localStorage code live here. No DOM in this file.
// ---------------------------------------------------------------------
const Store = (() => {
  const STORAGE_KEY = "todo-list-data";
  const DEFAULT_ID = "inbox";
  let projects = [];

  // ---------- Saving and loading ----------
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
    } catch {
      /* storage is not available: the app still works, it just will not remember */
    }
  }

  function init() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (Array.isArray(saved) && saved.length > 0) {
        // JSON gives back plain objects, so rebuild everything with the factories
        projects = saved.map((project) =>
          Project.createProject(project.name, {
            id: project.id,
            todos: (project.todos ?? []).map((todo) => Todo.createTodo(todo)),
          })
        );
        if (!getProject(DEFAULT_ID)) projects.unshift(Project.createProject("Inbox", { id: DEFAULT_ID }));
        return;
      }
    } catch {
      /* nothing saved yet, or the data was damaged: start fresh below */
    }
    seed();
  }

  function seed() {
    const inbox = Project.createProject("Inbox", { id: DEFAULT_ID });
    inbox.todos.push(
      Todo.createTodo({ title: "Click the arrow to open this note", description: "Press the + button to add a new note, then type inside it. Everything saves automatically. Use the ✕ button to delete a note.", dueDate: Dates.todayString(), priority: "high" }),
      Todo.createTodo({ title: "Buy groceries", description: "Milk, rice, tomatoes and fresh coriander.", dueDate: Dates.addDays(1), priority: "medium" })
    );

    const odin = Project.createProject("Odin Project");
    odin.todos.push(
      Todo.createTodo({ title: "Finish the Todo List project", description: "Projects, priorities, due dates and localStorage.", dueDate: Dates.addDays(3), priority: "high", projectId: odin.id }),
      Todo.createTodo({ title: "Push it to GitHub", dueDate: Dates.addDays(4), priority: "low", projectId: odin.id })
    );

    projects = [inbox, odin];
    save();
  }

  // ---------- Reading ----------
  const getProjects = () => projects;
  const getProject = (id) => projects.find((project) => project.id === id);
  const isDefault = (id) => id === DEFAULT_ID;

  function findTodo(id) {
    for (const project of projects) {
      const todo = project.todos.find((item) => item.id === id);
      if (todo) return todo;
    }
    return undefined;
  }

  const weight = { high: 0, medium: 1, low: 2 };
  const byDue = (a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999");

  const sorters = {
    newest: (a, b) => b.createdAt - a.createdAt,
    due: (a, b) => byDue(a, b) || weight[a.priority] - weight[b.priority] || b.createdAt - a.createdAt,
    priority: (a, b) => weight[a.priority] - weight[b.priority] || byDue(a, b) || b.createdAt - a.createdAt,
  };

  // view is "all", "today", or a project id. status is "all", "active" or "done".
  function getTodos(view, status = "all", sort = "newest") {
    const everything = projects.flatMap((project) => project.todos);
    let todos;
    if (view === "all") todos = everything;
    else if (view === "today") todos = everything.filter((todo) => todo.dueDate && todo.dueDate <= Dates.todayString());
    else todos = getProject(view)?.todos ?? [];

    if (status === "active") todos = todos.filter((todo) => !todo.completed);
    if (status === "done") todos = todos.filter((todo) => todo.completed);

    // finished notes always sink to the bottom
    return [...todos].sort((a, b) => a.completed - b.completed || sorters[sort](a, b));
  }

  const countActive = (view) => getTodos(view, "active").length;

  // ---------- Changing ----------
  function addTodo(projectId, data = {}) {
    const project = getProject(projectId) ?? getProject(DEFAULT_ID);
    const todo = Todo.createTodo({ ...data, projectId: project.id });
    project.todos.push(todo);
    save();
    return todo;
  }

  function updateTodo(id, changes) {
    const todo = findTodo(id);
    if (!todo) return;

    const clean = Todo.createTodo({ ...todo, ...changes });
    Object.assign(todo, {
      title: clean.title,
      description: clean.description,
      dueDate: clean.dueDate,
      priority: clean.priority,
    });

    // moved to another project?
    const target = getProject(changes.projectId);
    if (target && target.id !== todo.projectId) {
      const from = getProject(todo.projectId);
      from.todos = from.todos.filter((item) => item.id !== id);
      todo.projectId = target.id;
      target.todos.push(todo);
    }
    save();
  }

  function toggleTodo(id) {
    const todo = findTodo(id);
    if (todo) todo.completed = !todo.completed;
    save();
  }

  function deleteTodo(id) {
    projects.forEach((project) => {
      project.todos = project.todos.filter((todo) => todo.id !== id);
    });
    save();
  }

  function addProject(name) {
    if (!name.trim()) return null;
    const project = Project.createProject(name);
    projects.push(project);
    save();
    return project;
  }

  function deleteProject(id) {
    if (isDefault(id)) return false; // the default project always stays
    projects = projects.filter((project) => project.id !== id);
    save();
    return true;
  }

  return { DEFAULT_ID, init, getProjects, getProject, isDefault, findTodo, getTodos, countActive, addTodo, updateTodo, toggleTodo, deleteTodo, addProject, deleteProject };
})();

// ---------------------------------------------------------------------
// 5. DOM
// Everything that touches the page lives here. It asks Store for data and for changes.
// ---------------------------------------------------------------------
const DOM = (() => {
  const $ = (selector) => document.querySelector(selector);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text; // textContent keeps typed text safe
    return node;
  }

  // ---------- What the screen is showing right now ----------
  let view = "all"; // "all", "today" or a project id
  let status = "all"; // "all", "active" or "done"
  let sort = "newest"; // "newest", "due" or "priority"
  const expanded = new Set(); // ids of notes that are open for writing

  const PRIORITY_LABEL = { low: "Low", medium: "Medium", high: "High" };
  const isProjectView = () => view !== "all" && view !== "today";

  function viewTitle() {
    if (view === "all") return "All notes";
    if (view === "today") return "Today";
    return Store.getProject(view)?.name ?? "All notes";
  }

  // ---------- Sidebar ----------
  function navButton(id, label, count) {
    const button = el("button", "nav-btn");
    button.type = "button";
    button.dataset.view = id;
    button.setAttribute("aria-current", String(view === id));
    button.append(el("span", null, label), el("span", "count", String(count)));
    return button;
  }

  function renderSidebar() {
    $("#views").replaceChildren(
      navButton("all", "All notes", Store.countActive("all")),
      navButton("today", "Today", Store.countActive("today"))
    );

    const list = $("#project-list");
    list.replaceChildren();
    Store.getProjects().forEach((project) => {
      const item = el("li", "project-item");
      item.append(navButton(project.id, project.name, Store.countActive(project.id)));

      if (!Store.isDefault(project.id)) {
        const remove = el("button", "project-del", "✕");
        remove.type = "button";
        remove.dataset.deleteProject = project.id;
        remove.setAttribute("aria-label", `Delete project ${project.name}`);
        item.append(remove);
      }
      list.append(item);
    });
  }

  // ---------- Notes ----------
  function buildMeta(todo) {
    const meta = el("div", "todo-meta");
    if (todo.dueDate) {
      const overdue = Dates.isOverdue(todo.dueDate) && !todo.completed;
      meta.append(el("span", `tag${overdue ? " overdue" : ""}`, Dates.describeDue(todo.dueDate)));
    }
    if (!isProjectView()) meta.append(el("span", "tag", Store.getProject(todo.projectId)?.name ?? ""));
    meta.append(el("span", `tag priority-tag ${todo.priority}`, PRIORITY_LABEL[todo.priority]));
    return meta;
  }

  // the part you write in: note text, due date, project, priority
  function buildDetails(todo) {
    const details = el("div", "todo-details");

    const bodyField = el("label", "field", "Note");
    const body = el("textarea", "note-body");
    body.value = todo.description;
    body.placeholder = "Write your note here…";
    body.maxLength = 1000;
    body.dataset.field = "description";
    bodyField.append(body);

    const dateField = el("label", "field", "Due date");
    const date = el("input");
    date.type = "date";
    date.value = todo.dueDate;
    date.dataset.field = "dueDate";
    dateField.append(date);

    const projectField = el("label", "field", "Project");
    const select = el("select");
    select.dataset.field = "projectId";
    Store.getProjects().forEach((project) => select.add(new Option(project.name, project.id)));
    select.value = todo.projectId;
    projectField.append(select);

    const row = el("div", "detail-row");
    row.append(dateField, projectField);

    const priority = el("fieldset", "priority");
    priority.append(el("legend", null, "Priority"));
    Todo.PRIORITIES.forEach((level) => {
      const label = el("label");
      const radio = el("input");
      radio.type = "radio";
      radio.name = `priority-${todo.id}`;
      radio.value = level;
      radio.checked = todo.priority === level;
      radio.dataset.field = "priority";
      label.append(radio, el("span", null, PRIORITY_LABEL[level]));
      priority.append(label);
    });

    details.append(bodyField, row, priority, el("p", "hint", "Saved automatically"));
    return details;
  }

  function renderTodo(todo) {
    const isOpen = expanded.has(todo.id);
    const item = el("li", `todo priority-${todo.priority}${todo.completed ? " done" : ""}${isOpen ? " open" : ""}`);
    item.dataset.id = todo.id;

    const check = el("input", "check");
    check.type = "checkbox";
    check.checked = todo.completed;
    check.dataset.action = "toggle";
    check.setAttribute("aria-label", "Mark note as done");

    // the title is a real text box, so you can type straight into the note
    const title = el("input", "note-title");
    title.type = "text";
    title.value = todo.title;
    title.placeholder = "Untitled note";
    title.maxLength = 80;
    title.dataset.field = "title";
    title.setAttribute("aria-label", "Note title");

    const main = el("div", "todo-main");
    main.append(title);
    if (!isOpen) main.append(buildMeta(todo));

    const expand = el("button", "icon-btn");
    expand.type = "button";
    expand.dataset.action = "expand";
    expand.setAttribute("aria-expanded", String(isOpen));
    expand.setAttribute("aria-label", isOpen ? "Close note" : "Open note");
    expand.append(el("span", "chev", "⌄"));

    const remove = el("button", "icon-btn delete", "✕");
    remove.type = "button";
    remove.dataset.action = "delete";
    remove.setAttribute("aria-label", "Delete note");

    const tools = el("div", "todo-tools");
    tools.append(expand, remove);

    const row = el("div", "todo-row");
    row.append(check, main, tools);
    item.append(row);
    if (isOpen) item.append(buildDetails(todo));
    return item;
  }

  function emptyMessage() {
    if (status === "done") return "No finished notes yet.";
    if (status === "active") return "Everything here is done. Nice work!";
    if (view === "today") return "Nothing is due today. Enjoy the calm.";
    return "No notes yet. Press the + button to write your first one.";
  }

  function renderMain() {
    const todos = Store.getTodos(view, status, sort);
    const left = Store.countActive(view);

    $("#view-title").textContent = viewTitle();
    $("#view-sub").textContent = left === 1 ? "1 note to do" : `${left} notes to do`;

    document.querySelectorAll(".chip").forEach((chip) => {
      chip.setAttribute("aria-pressed", String(chip.dataset.status === status));
    });
    $("#sort").value = sort;

    $("#todo-list").replaceChildren(...todos.map(renderTodo));
    $("#empty").hidden = todos.length > 0;
    $("#empty-text").textContent = emptyMessage();
  }

  function renderAll() {
    renderSidebar();
    renderMain();
  }

  // ---------- Mobile menu ----------
  function setNav(open) {
    document.body.classList.toggle("nav-open", open);
    $("#menu-btn").setAttribute("aria-expanded", String(open));
  }

  // ---------- The + button: create a blank note and let you type in it ----------
  function addNote() {
    // make sure the new note will be visible
    status = "all";
    sort = "newest";

    const todo = Store.addTodo(isProjectView() ? view : Store.DEFAULT_ID, {
      dueDate: view === "today" ? Dates.todayString() : "",
    });
    expanded.add(todo.id);
    renderAll();

    const card = $(`[data-id="${todo.id}"]`);
    card.scrollIntoView({ block: "nearest", behavior: "smooth" });
    card.querySelector(".note-title").focus();
  }

  // ---------- Wiring up the events ----------
  function setup() {
    $("#add-task").addEventListener("click", addNote);

    // sidebar: switch view, delete a project
    $("#sidebar").addEventListener("click", (event) => {
      const viewButton = event.target.closest("[data-view]");
      const deleteButton = event.target.closest("[data-delete-project]");

      if (viewButton) {
        view = viewButton.dataset.view;
        setNav(false);
        renderAll();
      }

      if (deleteButton) {
        const project = Store.getProject(deleteButton.dataset.deleteProject);
        if (confirm(`Delete "${project.name}" and its ${project.todos.length} note(s)?`)) {
          Store.deleteProject(project.id);
          if (view === project.id) view = "all";
          renderAll();
        }
      }
    });

    // new project
    $("#project-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const input = $("#project-name");
      const project = Store.addProject(input.value);
      input.value = "";
      if (project) {
        view = project.id;
        setNav(false);
        renderAll();
      }
    });

    // filter chips and sort
    $("#filters").addEventListener("click", (event) => {
      const chip = event.target.closest("[data-status]");
      if (!chip) return;
      status = chip.dataset.status;
      renderMain();
    });
    $("#sort").addEventListener("change", (event) => {
      sort = event.target.value;
      renderMain();
    });

    const list = $("#todo-list");

    // typing inside a note saves instantly (no re-draw, so your cursor stays put)
    list.addEventListener("input", (event) => {
      const field = event.target.dataset.field;
      if (field !== "title" && field !== "description") return;
      Store.updateTodo(event.target.closest(".todo").dataset.id, { [field]: event.target.value });
    });

    // date, project and priority save when you pick a new value
    list.addEventListener("change", (event) => {
      const field = event.target.dataset.field;
      if (!["dueDate", "projectId", "priority"].includes(field)) return;
      Store.updateTodo(event.target.closest(".todo").dataset.id, { [field]: event.target.value });
      renderAll();
    });

    // Enter in the title jumps into the note text
    list.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || !event.target.classList.contains("note-title")) return;
      event.preventDefault();
      const id = event.target.closest(".todo").dataset.id;
      expanded.add(id);
      renderAll();
      $(`[data-id="${id}"] .note-body`)?.focus();
    });

    // one click listener for the checkbox, the open arrow and the ✕ button
    list.addEventListener("click", (event) => {
      const target = event.target.closest("[data-action]");
      if (!target) return;
      const id = target.closest(".todo").dataset.id;
      const action = target.dataset.action;

      if (action === "toggle") Store.toggleTodo(id);

      if (action === "expand") {
        if (expanded.has(id)) expanded.delete(id);
        else expanded.add(id);
      }

      if (action === "delete") {
        const todo = Store.findTodo(id);
        const isEmpty = !todo.title && !todo.description;
        if (!isEmpty && !confirm("Delete this note?")) return; // blank notes vanish straight away
        Store.deleteTodo(id);
        expanded.delete(id);
      }

      renderAll();
      if (action === "expand") $(`[data-id="${id}"] [data-action="expand"]`)?.focus();
    });

    // mobile menu
    $("#menu-btn").addEventListener("click", () => setNav(!document.body.classList.contains("nav-open")));
    $("#scrim").addEventListener("click", () => setNav(false));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setNav(false);
    });

    renderAll();
  }

  return { setup };
})();

// ---------------------------------------------------------------------
// 6. Start: load the saved data, then show the page
// ---------------------------------------------------------------------
Store.init();
DOM.setup();
