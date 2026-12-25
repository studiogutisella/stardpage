(() => {
  "use strict";
  const { store, showToast, copyText, playChime, escapeHtml } = window.BentoApp;

/* ========================================================================
   5. LISTA DE TAREAS (FILTROS, PERSISTENCIA Y DESHACER)
   ======================================================================== */
const DEFAULT_TODOS = [];

let todos = store.get("todos", DEFAULT_TODOS);
let todoFilter = "all";

const todosStatsEl = document.getElementById("todos-stats");
const todoInputEl = document.getElementById("todo-input");
const todoListEl = document.getElementById("todo-list");
const filterTabs = document.querySelectorAll(".filter-tab");

function saveAndRenderTodos() {
  store.set("todos", todos);
  const doneCount = todos.filter(t => t.done).length;
  todosStatsEl.textContent = `${doneCount} de ${todos.length} completadas`;

  const visible = todos.filter(t => {
    if (todoFilter === "pending") return !t.done;
    if (todoFilter === "completed") return t.done;
    return true;
  });

  todoListEl.innerHTML = "";
  visible.forEach(item => {
    const li = document.createElement("li");
    li.className = "todo-item" + (item.done ? " completed" : "");
    li.innerHTML = `
      <label class="todo-label">
        <input type="checkbox" class="todo-checkbox" ${item.done ? "checked" : ""} />
        <span class="todo-text">${escapeHtml(item.text)}</span>
      </label>
      <button type="button" class="todo-del" title="Eliminar tarea" aria-label="Eliminar tarea">&times;</button>
    `;
    li.querySelector(".todo-checkbox").addEventListener("change", () => {
      item.done = !item.done;
      saveAndRenderTodos();
    });
    li.querySelector(".todo-del").addEventListener("click", () => {
      const backup = [...todos];
      todos = todos.filter(t => t.id !== item.id);
      saveAndRenderTodos();
      showToast("Tarea eliminada", () => {
        todos = backup;
        saveAndRenderTodos();
      });
    });
    todoListEl.appendChild(li);
  });
}

todoInputEl.addEventListener("keydown", e => {
  if (e.key === "Enter") {
    const text = todoInputEl.value.trim();
    if (!text) return;
    todos.unshift({ id: Date.now(), text, done: false });
    todoInputEl.value = "";
    saveAndRenderTodos();
  }
});

filterTabs.forEach(tab => {
  tab.addEventListener("click", () => {
    filterTabs.forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    todoFilter = tab.dataset.filter;
    saveAndRenderTodos();
  });
});

document.getElementById("todos-clear-done").addEventListener("click", () => {
  const hasDone = todos.some(t => t.done);
  if (!hasDone) return;
  const backup = [...todos];
  todos = todos.filter(t => !t.done);
  saveAndRenderTodos();
  showToast("Tareas completadas eliminadas", () => {
    todos = backup;
    saveAndRenderTodos();
  });
});

saveAndRenderTodos();

})();
