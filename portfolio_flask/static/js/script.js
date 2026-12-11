// ---------- STATE ----------
let content = { home: {}, skills: [], projects: [], contact: [] };
let isAdmin = false;
let adminSection = "home";
let editingId = null;   // null = just the list, "new" = adding, otherwise the id being edited
let flash = "";         // small "Saved." message

const $ = id => document.getElementById(id);

// What each admin section lets you edit: [key, label, type, required]
const HOME_FIELDS = [
  ["name", "Full name", "text", true],
  ["subtitle", "Subtitle (e.g. BSIT 3rd Year student)", "text", false],
  ["about", "About me", "textarea", false],
  ["goals", "My goals", "textarea", false]
];
const SECTIONS = {
  projects: {
    label: "Project", nameKey: "title",
    fields: [
      ["title", "Title", "text", true],
      ["purpose", "Purpose", "textarea", true],
      ["tools", "Tools used", "text", true],
      ["contribution", "My contribution", "textarea", true],
      ["evidence", "Project link (optional: https://... or /static/projects/your-folder/index.html)", "text", false],
      ["image", "Screenshot for the card (optional: /static/assets/file.png)", "text", false]
    ]
  },
  skills: {
    label: "Skill", nameKey: "name",
    fields: [
      ["name", "Skill name", "text", true],
      ["description", "Where I used it", "textarea", true]
    ]
  },
  contact: {
    label: "Contact", nameKey: "label",
    fields: [
      ["label", "Label (e.g. Email)", "text", true],
      ["text", "Text to show", "text", true],
      ["url", "Link (optional: https://... or mailto:you@email.com)", "text", false]
    ]
  }
};

// ---------- API ----------
async function api(url, method = "GET", body) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch (e) {}
  if (res.status === 401 && url !== "/api/login") {   // session ended
    isAdmin = false;
    updateAdminView();
  }
  return { ok: res.ok, data };
}

async function loadContent() {
  const res = await api("/api/content");
  if (res.ok) content = res.data;
  renderPublic();
  if (isAdmin) renderAdmin();
}

// ---------- PUBLIC PAGES ----------
function initials(name) {
  return (name || "").split(/\s+/).filter(Boolean).slice(0, 3).map(w => w[0].toUpperCase()).join("");
}

function emptyNote(text) {
  const p = document.createElement("p");
  p.className = "empty";
  p.textContent = text;
  return p;
}

function makeLink(url, text) {
  const a = document.createElement("a");
  a.href = url;
  a.textContent = text;
  // Project pages inside this site open in the same tab so "Back to Projects" works
  if (url.startsWith("http") || (url.startsWith("/static/") && !url.startsWith("/static/projects/"))) {
    a.target = "_blank";
    a.rel = "noopener";
  }
  return a;
}

function makeProjectCard(p) {
  const card = document.createElement("div");
  card.className = "project";

  // Screenshot (or a plain block with the first letter if there is none)
  const thumb = document.createElement("div");
  thumb.className = "project-thumb";
  if (p.image) {
    const img = document.createElement("img");
    img.src = p.image;
    img.alt = "Screenshot of " + p.title;
    img.loading = "lazy";
    thumb.appendChild(img);
  } else {
    thumb.textContent = (p.title || "?").charAt(0).toUpperCase();
    thumb.classList.add("no-image");
  }
  card.appendChild(thumb);

  const body = document.createElement("div");
  body.className = "project-body";

  const h3 = document.createElement("h3");
  h3.textContent = p.title;
  body.appendChild(h3);

  // Tools as small tags
  const tools = document.createElement("div");
  tools.className = "tools";
  (p.tools || "").split(",").map(t => t.trim()).filter(Boolean).forEach(t => {
    const tag = document.createElement("span");
    tag.className = "tag";
    tag.textContent = t;
    tools.appendChild(tag);
  });
  body.appendChild(tools);

  [["Purpose", p.purpose], ["My contribution", p.contribution]].forEach(([label, text]) => {
    const line = document.createElement("p");
    const l = document.createElement("span");
    l.className = "label";
    l.textContent = label + ": ";
    line.appendChild(l);
    line.appendChild(document.createTextNode(text));
    body.appendChild(line);
  });

  if (p.evidence) {
    const a = makeLink(p.evidence, "View Project");
    a.className = "btn-view";
    body.appendChild(a);
  }
  card.appendChild(body);
  return card;
}

function renderPublic() {
  const h = content.home || {};
  $("home-name").textContent = h.name || "";
  $("home-subtitle").textContent = h.subtitle || "";
  $("home-about").textContent = h.about || "";
  $("home-goals").textContent = h.goals || "";
  $("avatar-initials").textContent = initials(h.name);
  document.title = (h.name || "Portfolio") + " | Student Portfolio";

  // Skills
  const skills = $("skill-list");
  skills.innerHTML = "";
  content.skills.forEach(s => {
    const li = document.createElement("li");
    const strong = document.createElement("strong");
    strong.textContent = s.name;
    const span = document.createElement("span");
    span.textContent = " " + s.description;
    li.appendChild(strong);
    li.appendChild(span);
    skills.appendChild(li);
  });
  if (!content.skills.length) skills.appendChild(emptyNote("No skills added yet."));

  // Projects
  const projects = $("project-list");
  projects.innerHTML = "";
  content.projects.forEach(p => projects.appendChild(makeProjectCard(p)));
  if (!content.projects.length) projects.appendChild(emptyNote("No projects added yet."));

  // Contact
  const contact = $("contact-list");
  contact.innerHTML = "";
  content.contact.forEach(c => {
    const li = document.createElement("li");
    li.appendChild(document.createTextNode(c.label + ": "));
    li.appendChild(c.url ? makeLink(c.url, c.text) : document.createTextNode(c.text));
    contact.appendChild(li);
  });
  if (!content.contact.length) contact.appendChild(emptyNote("No contact info added yet."));
}

// ---------- ADMIN: BUILDING BLOCKS ----------
// Builds a form from a field list. onSubmit(data, messageElement) is called on submit.
function buildForm(fields, values, submitText, onSubmit, onCancel) {
  const form = document.createElement("form");
  form.className = "admin-form";

  fields.forEach(([key, label, type, required]) => {
    const lab = document.createElement("label");
    lab.textContent = label;
    lab.htmlFor = "f-" + key;
    const input = document.createElement(type === "textarea" ? "textarea" : "input");
    if (type === "textarea") input.rows = 3; else input.type = "text";
    input.id = "f-" + key;
    input.name = key;
    input.required = required;
    input.value = values[key] || "";
    form.appendChild(lab);
    form.appendChild(input);
  });

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "btn";
  submit.textContent = submitText;
  form.appendChild(submit);

  if (onCancel) {
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "btn btn-secondary";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", onCancel);
    form.appendChild(cancel);
  }

  const msg = document.createElement("p");
  msg.className = "error";
  msg.setAttribute("role", "status");
  form.appendChild(msg);

  form.addEventListener("submit", e => {
    e.preventDefault();
    const data = {};
    fields.forEach(([key]) => { data[key] = form.elements[key].value; });
    onSubmit(data, msg);
  });
  return form;
}

function flashMessage(box) {
  if (!flash) return;
  const p = document.createElement("p");
  p.className = "flash";
  p.textContent = flash;
  box.appendChild(p);
}

// ---------- ADMIN: SECTIONS ----------
function renderAdmin() {
  document.querySelectorAll("[data-section]").forEach(b =>
    b.classList.toggle("active", b.dataset.section === adminSection));
  const box = $("admin-content");
  box.innerHTML = "";
  flashMessage(box);
  if (adminSection === "home") renderHomeEditor(box);
  else renderListEditor(box);
}

function renderHomeEditor(box) {
  box.appendChild(buildForm(HOME_FIELDS, content.home, "Save", async (data, msg) => {
    const res = await api("/api/home", "PUT", data);
    if (res.ok) {
      content.home = res.data;
      renderPublic();
      msg.className = "flash";
      msg.textContent = "Saved.";
    } else {
      msg.className = "error";
      msg.textContent = (res.data && res.data.error) || "Could not save.";
    }
  }));
}

function renderListEditor(box) {
  const cfg = SECTIONS[adminSection];
  const section = adminSection;
  const items = content[section];

  const bar = document.createElement("div");
  bar.className = "admin-bar";
  const h2 = document.createElement("h2");
  h2.textContent = cfg.label + (section === "contact" ? " info" : "s");
  bar.appendChild(h2);
  if (editingId === null) {
    const add = document.createElement("button");
    add.type = "button";
    add.className = "btn";
    add.textContent = "+ Add " + cfg.label.toLowerCase();
    add.addEventListener("click", () => { flash = ""; editingId = "new"; renderAdmin(); });
    bar.appendChild(add);
  }
  box.appendChild(bar);

  // Add / edit form
  if (editingId !== null) {
    const existing = items.find(i => i.id === editingId) || {};
    box.appendChild(buildForm(cfg.fields, existing,
      editingId === "new" ? "Add" : "Save changes",
      async (data, msg) => {
        const isNew = editingId === "new";
        const res = isNew
          ? await api("/api/items/" + section, "POST", data)
          : await api("/api/items/" + section + "/" + editingId, "PUT", data);
        if (res.ok) {
          flash = isNew ? cfg.label + " added." : "Changes saved.";
          editingId = null;
          await loadContent();
        } else {
          msg.textContent = (res.data && res.data.error) || "Could not save.";
        }
      },
      () => { editingId = null; renderAdmin(); }));
  }

  // List with Edit + Delete
  if (!items.length) box.appendChild(emptyNote("Nothing here yet."));
  items.forEach(item => {
    const row = document.createElement("div");
    row.className = "admin-item";

    const name = document.createElement("span");
    name.textContent = item[cfg.nameKey];

    const actions = document.createElement("div");
    actions.className = "admin-actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "btn-edit";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => { flash = ""; editingId = item.id; renderAdmin(); window.scrollTo(0, 0); });

    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn-delete";
    del.textContent = "Delete";
    del.addEventListener("click", async () => {
      if (!confirm('Delete "' + item[cfg.nameKey] + '"?')) return;
      const res = await api("/api/items/" + section + "/" + item.id, "DELETE");
      if (res.ok) {
        flash = cfg.label + " deleted.";
        if (editingId === item.id) editingId = null;
        await loadContent();
      } else {
        alert((res.data && res.data.error) || "Could not delete.");
      }
    });

    actions.appendChild(edit);
    actions.appendChild(del);
    row.appendChild(name);
    row.appendChild(actions);
    box.appendChild(row);
  });
}

document.querySelectorAll("[data-section]").forEach(btn => {
  btn.addEventListener("click", () => {
    adminSection = btn.dataset.section;
    editingId = null;
    flash = "";
    renderAdmin();
  });
});

// ---------- ADMIN: LOGIN / LOGOUT ----------
function updateAdminView() {
  $("login-box").hidden = isAdmin;
  $("admin-panel").hidden = !isAdmin;
  if (isAdmin) renderAdmin();
}

$("login-form").addEventListener("submit", async function (e) {
  e.preventDefault();
  const msg = $("login-message");
  const res = await api("/api/login", "POST", { password: $("password").value });
  if (res.ok) {
    isAdmin = true;
    msg.textContent = "";
    this.reset();
    updateAdminView();
  } else {
    msg.textContent = (res.data && res.data.error) || "Login failed.";
  }
});

$("logout-btn").addEventListener("click", async () => {
  await api("/api/logout", "POST");
  isAdmin = false;
  editingId = null;
  flash = "";
  updateAdminView();
});

// ---------- TAB NAVIGATION ----------
function showPage(name) {
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === name));
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.page === name));
  window.scrollTo(0, 0);
}

document.querySelectorAll("[data-page]").forEach(el => {
  el.addEventListener("click", () => showPage(el.dataset.page));
});

// ---------- START ----------
(async function init() {
  const s = await api("/api/session");
  isAdmin = !!(s.data && s.data.admin);
  updateAdminView();
  await loadContent();
  showPage(document.body.dataset.start || "home");
})();
