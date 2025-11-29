function appendMessage(sender, text) {
  const chatBox = document.getElementById("chat-box");
  if (!chatBox) return;

  const messageDiv = document.createElement("div");
  messageDiv.classList.add("message");
  messageDiv.classList.add(sender === "user" ? "user-message" : "bot-message");
  messageDiv.innerText = text;

  chatBox.appendChild(messageDiv);
  chatBox.scrollTop = chatBox.scrollHeight; // auto-scroll
}

function prependMessageAtTop(sender, text) {
  const chatBox = document.getElementById("chat-box");
  if (!chatBox) return;

  const messageDiv = document.createElement("div");
  messageDiv.classList.add("message");
  messageDiv.classList.add(sender === "user" ? "user-message" : "bot-message");
  messageDiv.innerText = text;

  chatBox.insertBefore(messageDiv, chatBox.firstChild);
}

function showTransientBotMessage(text, timeout = 3000) {
  appendMessage("bot", text);
}

function getCookie(name) {
  let cookieValue = null;
  if (document.cookie && document.cookie !== "") {
    const cookies = document.cookie.split(";");
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      if (cookie.substring(0, name.length + 1) === (name + "=")) {
        cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
        break;
      }
    }
  }
  return cookieValue;
}
const csrftoken = getCookie("csrftoken");

// ----- chat history (load saved messages) -----
async function loadChatHistory() {
  const chatBox = document.getElementById("chat-box");
  if (!chatBox) return;

  try {
    const resp = await fetch("/chatbot/history/", {
      method: "GET",
      headers: { "Accept": "application/json" },
      credentials: "same-origin"
    });

    if (resp.status === 401 || resp.status === 403) {
      // not authenticated — redirect to login
      window.location.href = "/login/";
      return;
    }

    if (!resp.ok) {
      console.warn("Could not load history:", resp.status);
      return;
    }

    const data = await resp.json();
    if (Array.isArray(data.history)) {
      data.history.forEach(msg => {
        appendMessage(msg.sender, msg.message);
      });
    }
  } catch (err) {
    console.error("History load error:", err);
  }
}

function makeTypingIndicator() {
  const typingDiv = document.createElement("div");
  typingDiv.classList.add("typing");
  typingDiv.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span>';
  return typingDiv;
}

let pending = false;

async function sendMessage() {
  if (pending) return;

  const input = document.getElementById("user-input");
  if (!input) return;

  const text = input.value.trim();
  if (text === "") return;

  appendMessage("user", text);
  input.value = "";

  const chatBox = document.getElementById("chat-box");
  const typingDiv = makeTypingIndicator();
  chatBox.appendChild(typingDiv);
  chatBox.scrollTop = chatBox.scrollHeight;

  input.setAttribute("disabled", "true");
  pending = true;

  try {
    const resp = await fetch("/chatbot/api/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": csrftoken,
        "Accept": "application/json"
      },
      credentials: "same-origin",
      body: JSON.stringify({ message: text })
    });

    typingDiv.remove();

    if (resp.status === 401 || resp.status === 403) {
      showTransientBotMessage("Session expired — redirecting to login...");
      setTimeout(() => window.location.href = "/login/", 1200);
      return;
    }

    if (!resp.ok) {
      const errText = await resp.text().catch(() => resp.statusText || "Server error");
      appendMessage("bot", "Error: " + errText);
      return;
    }

    const data = await resp.json();
    const reply = data.reply || "No reply.";
    appendMessage("bot", reply);

  } catch (err) {
    try { typingDiv.remove(); } catch (e) {}
    appendMessage("bot", "Network error. Try again.");
    console.error(err);
  } finally {
    input.removeAttribute("disabled");
    input.focus();
    pending = false;
  }
}

function initNavToggle() {
  const toggle = document.getElementById("nav-toggle");
  const menu = document.getElementById("nav-menu");
  if (!toggle || !menu) return;

  function setExpanded(val) {
    toggle.setAttribute("aria-expanded", String(val));
    if (val) {
      menu.classList.add("show");
      toggle.classList.add("active");
    } else {
      menu.classList.remove("show");
      toggle.classList.remove("active");
    }
  }

  toggle.addEventListener("click", function (e) {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    setExpanded(!expanded);
  });

  document.addEventListener("click", function (e) {
    const target = e.target;
    if (!menu.contains(target) && !toggle.contains(target)) {
      setExpanded(false);
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setExpanded(false);
  });
}

document.addEventListener("DOMContentLoaded", function () {
  loadChatHistory();

  const input = document.getElementById("user-input");
  const sendBtn = document.getElementById("send-btn");

  if (input) {
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        sendMessage();
      }
    });
  }

  if (sendBtn) {
    sendBtn.addEventListener("click", function (e) {
      e.preventDefault();
      sendMessage();
    });
  }

  initNavToggle();
});