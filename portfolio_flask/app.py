import hmac
import json
import os
import threading
import time
import uuid
from functools import wraps

from flask import Flask, jsonify, render_template, request, session

app = Flask(__name__)


ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Kai")
app.secret_key = os.environ.get("SECRET_KEY", "change-this-secret-key")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "content.json")
OLD_PROJECTS_FILE = os.path.join(BASE_DIR, "projects.json")  # from the previous version
_lock = threading.Lock()

# Project pages that live inside this site (static/projects/...)
MINI_POS_URL = "/static/projects/mini-pos/index.html"
REACT_NATIVE_URL = "/static/projects/react-native-lab1/index.html"
# Screenshot shown on each project card
MINI_POS_IMG = "/static/projects/mini-pos/images/pos-dashboard.png"
REACT_NATIVE_IMG = "/static/projects/react-native-lab1/images/pic1.png"
PROJECT_IMAGES = {MINI_POS_URL: MINI_POS_IMG, REACT_NATIVE_URL: REACT_NATIVE_IMG}
# Old evidence links that should now point to the project pages
OLD_EVIDENCE = {
    "/static/assets/Mini_POS_System.pdf": MINI_POS_URL,
    "/static/assets/ac2.png": REACT_NATIVE_URL,
}

# Fields of each editable list: {field: required?}
SECTION_FIELDS = {
    "projects": {"title": True, "purpose": True, "tools": True, "contribution": True, "evidence": False, "image": False},
    "skills": {"name": True, "description": True},
    "contact": {"label": True, "text": True, "url": False},
}
HOME_FIELDS = {"name": True, "subtitle": False, "about": False, "goals": False}
URL_FIELDS = {"evidence", "url", "image"}
URL_PREFIXES = ("http://", "https://", "/static/", "mailto:")


def _item(**kw):
    return dict(id=uuid.uuid4().hex, **kw)


def default_content():
    return {
        "home": {
            "name": "Jim Kaisser Lanoy",
            "subtitle": "BSIT 3rd Year student",
            "about": "I am a BSIT 3rd Year student interested in web development and system administration. This portfolio presents my work and my contributions to each project.",
            "goals": "My goal is to finish college and become a successful web developer or system administrator. I want to learn more about web development, and system administration to improve my knowledge.",
        },
        "skills": [
            _item(name="HTML", description="Built the structure of my portfolio website and my F1 project."),
            _item(name="CSS", description="Styled the layout for my portfolio website and my F1 project."),
            _item(name="VS Code", description="Where I code my projects."),
            _item(name="Git and GitHub", description="Stored my code and published my site with GitHub Pages."),
        ],
        "projects": [
            _item(title="F1 WIKI",
                  purpose="To showcase all the teams, drivers, and circuits in Formula 1.",
                  tools="VS Code",
                  contribution="I built the structure and styled the layout of the website.",
                  evidence="", image=""),
            _item(title="Act2. HelloMobileApplication",
                  purpose="This lab activity shows that I set up a React Native and Expo project and ran the Metro bundler, styled a basic card layout, and successfully displayed the app on a mobile screen.",
                  tools="VS Code, Expo go",
                  contribution="I followed the instructions of sir Kem in order to do this lab activity.",
                  evidence=REACT_NATIVE_URL,
                  image=REACT_NATIVE_IMG),
            _item(title="Mini POS System",
                  purpose="This system is meant to showcase screens for cart checkout, receipt generation, product management, and sales history tracking.",
                  tools="Visual Studio",
                  contribution="I did Form 1, helped make the flowchart, and assisted with the Canva designs.",
                  evidence=MINI_POS_URL,
                  image=MINI_POS_IMG),
        ],
        "contact": [
            _item(label="GitHub", text="github.com/K4i22er", url="https://github.com/K4i22er"),
            _item(label="Email", text="ljimkaisser@gmail.com", url="mailto:ljimkaisser@gmail.com"),
            _item(label="Teams", text="teams.microsoft/", url="https://teams.cloud.microsoft/"),
        ],
    }


# ---------------- storage ----------------
def load_content():
    if not os.path.exists(DATA_FILE):
        content = default_content()
        # keep projects saved by the previous version
        if os.path.exists(OLD_PROJECTS_FILE):
            try:
                with open(OLD_PROJECTS_FILE, "r", encoding="utf-8") as f:
                    content["projects"] = json.load(f)
            except (json.JSONDecodeError, OSError):
                pass
        save_content(content)
        return content
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            content = json.load(f)
    except (json.JSONDecodeError, OSError):
        return default_content()
    # Upgrade an existing content.json: old evidence links -> project pages
    changed = False
    for project in content.get("projects", []):
        new_url = OLD_EVIDENCE.get(project.get("evidence"))
        if new_url:
            project["evidence"] = new_url
            changed = True
        image = PROJECT_IMAGES.get(project.get("evidence"))
        if image and not project.get("image"):
            project["image"] = image
            changed = True
    if changed:
        save_content(content)
    return content


def save_content(content):
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(content, f, indent=2, ensure_ascii=False)


def clean(fields, data):
    """Trim text, check required fields and links. Returns (values, error)."""
    out = {}
    for field, required in fields.items():
        value = str(data.get(field, "")).strip()[:1500]
        if required and not value:
            return None, f"{field} is required."
        if field in URL_FIELDS and value and not value.startswith(URL_PREFIXES):
            return None, "Links must start with http://, https://, mailto: or /static/."
        out[field] = value
    return out, None


# ---------------- auth ----------------
def admin_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if not session.get("admin"):
            return jsonify(error="Please log in again."), 401
        return view(*args, **kwargs)
    return wrapped


@app.post("/api/login")
def login():
    password = (request.get_json(silent=True) or {}).get("password", "")
    if hmac.compare_digest(str(password).encode(), ADMIN_PASSWORD.encode()):
        session["admin"] = True
        return jsonify(admin=True)
    time.sleep(1)  # slows down password guessing
    return jsonify(error="Wrong password."), 401


@app.post("/api/logout")
def logout():
    session.pop("admin", None)
    return jsonify(admin=False)


@app.get("/api/session")
def get_session():
    return jsonify(admin=bool(session.get("admin")))


# ---------------- pages ----------------
@app.route("/")
def index():
    return render_template("index.html", start_page="home")


@app.route("/projects")
def projects_page():
    # Used by the "Back to Projects" links on the project pages
    return render_template("index.html", start_page="projects")


@app.route("/admin")
def admin_page():
    # Hidden page: no button in the menu, open it by typing /admin
    return render_template("index.html", start_page="admin")


# ---------------- API ----------------
@app.get("/api/content")
def get_content():
    with _lock:
        return jsonify(load_content())


@app.put("/api/home")
@admin_required
def update_home():
    values, error = clean(HOME_FIELDS, request.get_json(silent=True) or {})
    if error:
        return jsonify(error=error), 400
    with _lock:
        content = load_content()
        content["home"] = values
        save_content(content)
    return jsonify(values)


@app.post("/api/items/<section>")
@admin_required
def add_item(section):
    if section not in SECTION_FIELDS:
        return jsonify(error="Unknown section."), 404
    values, error = clean(SECTION_FIELDS[section], request.get_json(silent=True) or {})
    if error:
        return jsonify(error=error), 400
    values["id"] = uuid.uuid4().hex
    with _lock:
        content = load_content()
        content.setdefault(section, []).append(values)
        save_content(content)
    return jsonify(values), 201


@app.put("/api/items/<section>/<item_id>")
@admin_required
def update_item(section, item_id):
    if section not in SECTION_FIELDS:
        return jsonify(error="Unknown section."), 404
    values, error = clean(SECTION_FIELDS[section], request.get_json(silent=True) or {})
    if error:
        return jsonify(error=error), 400
    with _lock:
        content = load_content()
        for item in content.get(section, []):
            if item["id"] == item_id:
                item.update(values)
                save_content(content)
                return jsonify(item)
    return jsonify(error="Not found."), 404


@app.delete("/api/items/<section>/<item_id>")
@admin_required
def delete_item(section, item_id):
    if section not in SECTION_FIELDS:
        return jsonify(error="Unknown section."), 404
    with _lock:
        content = load_content()
        items = content.get(section, [])
        remaining = [i for i in items if i["id"] != item_id]
        if len(remaining) == len(items):
            return jsonify(error="Not found."), 404
        content[section] = remaining
        save_content(content)
    return jsonify(ok=True)


if __name__ == "__main__":
    app.run(debug=True)
