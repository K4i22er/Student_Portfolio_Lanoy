# Jim Kaisser Lanoy Portfolio (Flask)

## Run locally
1. Open a terminal in the project folder (`portfolio_flask`) and run `pip install -r requirements.txt`
2. Set your admin password (recommended):
   - Windows (PowerShell): `$env:ADMIN_PASSWORD="your-password"; python app.py`
   - Mac/Linux: `ADMIN_PASSWORD=your-password python app.py`
   - Or edit `ADMIN_PASSWORD` at the top of `app.py` (default is `Kai`).
3. Open http://127.0.0.1:5000

## Admin (hidden)
There is no Admin button in the menu. Open **/admin** (http://127.0.0.1:5000/admin)
or click the faint "Admin" text at the very bottom of any page, then log in.
You can edit the Home text, and add / edit / delete Projects, Skills and Contact info.
Everything is saved in `content.json` (created on first run).

## Folder structure
- `app.py` - Flask app, login, and content API
- `templates/index.html` - the page
- `static/css`, `static/js`, `static/assets`
- `static/projects/mini-pos` and `static/projects/react-native-lab1` - the project pages linked from the Projects tab (each has a "Back to My Projects" link)
- `content.json` - saved site content (auto-created)
