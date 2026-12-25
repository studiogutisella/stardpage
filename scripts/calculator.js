(() => {
  "use strict";
  const { store, showToast, copyText, playChime, escapeHtml } = window.BentoApp;

/* ========================================================================
   9. CALCULADORA (CON PARÉNTESIS Y POTENCIAS, SIN PORCENTAJE)
   ======================================================================== */
const calcExprEl = document.getElementById("calc-expr");
const calcScreenEl = document.getElementById("calc-screen");
let calcInput = "";
let justEvaluated = false;

function evaluateMathExpression(expr) {
  const clean = expr.replace(/\s+/g, "");
  if (!clean || !/^[0-9+\-*/.^()]+$/.test(clean)) {
    throw new Error("Expresión inválida");
  }
  let pos = 0;

  function parseExpression() {
    let left = parseTerm();
    while (pos < clean.length && (clean[pos] === "+" || clean[pos] === "-")) {
      const op = clean[pos++];
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parsePower();
    while (pos < clean.length && (clean[pos] === "*" || clean[pos] === "/")) {
      const op = clean[pos++];
      const right = parsePower();
      if (op === "/") {
        if (right === 0) throw new Error("División por cero");
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parsePower() {
    let base = parseUnary();
    if (pos < clean.length && clean[pos] === "^") {
      pos++;
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary() {
    if (clean[pos] === "+") {
      pos++;
      return parseUnary();
    }
    if (clean[pos] === "-") {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary() {
    if (clean[pos] === "(") {
      pos++;
      const val = parseExpression();
      if (clean[pos] !== ")") throw new Error("Paréntesis sin cerrar");
      pos++;
      return val;
    }
    const start = pos;
    while (pos < clean.length && /[0-9.]/.test(clean[pos])) {
      pos++;
    }
    if (start === pos) throw new Error("Token inesperado");
    const numStr = clean.slice(start, pos);
    if ((numStr.match(/\./g) || []).length > 1) throw new Error("Número inválido");
    return parseFloat(numStr);
  }

  const result = parseExpression();
  if (pos !== clean.length || !Number.isFinite(result)) {
    throw new Error("Error de sintaxis");
  }
  return Math.round(result * 1e10) / 1e10;
}

function updateCalcScreen() {
  calcScreenEl.textContent = calcInput || "0";
}

function appendCalcToken(token) {
  const isOperator = /^[+\-*/^]$/.test(token);
  if (justEvaluated) {
    if (isOperator) {
      justEvaluated = false;
    } else {
      calcInput = "";
      calcExprEl.textContent = "";
      justEvaluated = false;
    }
  }
  calcInput += token;
  updateCalcScreen();
}

function evaluateCalc() {
  if (!calcInput) return;
  try {
    const result = evaluateMathExpression(calcInput);
    calcExprEl.textContent = calcInput + " =";
    calcInput = String(result);
    calcScreenEl.textContent = result.toLocaleString("en-US", { maximumFractionDigits: 8 });
    justEvaluated = true;
  } catch {
    calcExprEl.textContent = calcInput;
    calcScreenEl.textContent = "Error";
    calcInput = "";
    justEvaluated = true;
  }
}

document.getElementById("calc-grid").addEventListener("click", e => {
  const btn = e.target.closest(".calc-btn");
  if (!btn) return;
  const action = btn.dataset.action;
  const token = btn.dataset.token;

  if (action === "clear") {
    calcInput = "";
    calcExprEl.textContent = "";
    justEvaluated = false;
    updateCalcScreen();
  } else if (action === "equals") {
    evaluateCalc();
  } else if (token) {
    appendCalcToken(token);
  }
});

document.addEventListener("keydown", e => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

  if (/^[0-9+\-*/.^()]$/.test(e.key)) {
    e.preventDefault();
    appendCalcToken(e.key);
  } else if (e.key === "Enter" || e.key === "=") {
    if (calcInput) {
      e.preventDefault();
      evaluateCalc();
    }
  } else if (e.key === "Backspace") {
    if (calcInput) {
      e.preventDefault();
      calcInput = calcInput.slice(0, -1);
      updateCalcScreen();
    }
  } else if (e.key === "Escape") {
    calcInput = "";
    calcExprEl.textContent = "";
    updateCalcScreen();
  }
});
})();
