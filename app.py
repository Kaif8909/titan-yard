import json
import os
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
from urllib.request import urlopen

from flask import Flask, render_template, request, url_for


app = Flask(__name__)
app.config["CATALOG_BASE_URL"] = os.environ.get("TITAN_YARD_CATALOG_URL", "")
demo_catalog = json.loads(
    Path(app.static_folder, "js", "demo-catalog.json").read_text(encoding="utf-8")
)

navigation = (
    ("index", "Home"),
    ("membership", "Membership"),
    ("about", "About Us"),
    ("contact", "Contact Us"),
)
enquiry_types = (
    ("membership", "Membership enquiry"),
    ("general", "General question"),
    ("tour", "Gym tour"),
    ("personal-training", "Personal training"),
)


def render_page(page, **overrides):
    context = {
        "active_page": page,
        "navigation": navigation,
        "year": date.today().year,
        "site_mode": "connected",
        "enquiry_types": enquiry_types,
        "selected_type": request.args.get("type"),
        "selected_billing": "annual" if request.args.get("billing") == "annual" else "monthly",
    }
    return render_template(f"{page}.html", **(context | overrides))


@app.get("/index.html")
@app.get("/")
def index():
    return render_page("index")


@app.get("/about.html")
@app.get("/about")
def about():
    return render_page("about")


@app.get("/membership.html")
@app.get("/membership")
def membership():
    return render_page("membership")


@app.get("/contact.html")
@app.get("/contact")
def contact():
    return render_page("contact")


def catalog_response(demo_payload):
    base_url = app.config["CATALOG_BASE_URL"]
    if not base_url:
        return demo_payload

    try:
        with urlopen(base_url.rstrip("/") + request.path, timeout=3) as response:
            payload = json.load(response)
        if isinstance(payload, dict):
            return payload
    except (OSError, ValueError):
        pass

    return {"error": "Membership details are temporarily unavailable."}, 503


@app.get("/api/public/settings")
def settings():
    return catalog_response(demo_catalog["settings"])


@app.get("/api/plans")
def plans():
    return catalog_response({"plans": demo_catalog["plans"]})


def export_url_for(endpoint, **values):
    url = urlsplit(url_for(endpoint, **values))
    if endpoint == "static":
        return url.path.removeprefix("/static/")
    if endpoint in dict(navigation):
        return urlunsplit(("", "", f"{endpoint}.html", url.query, url.fragment))
    return url.geturl()


@app.cli.command("export-static")
def export_static():
    """Render the four pages for the existing static and PHP builds."""
    output = Path(app.root_path, "dist")
    output.mkdir(exist_ok=True)
    with app.test_request_context():
        for page, _ in navigation:
            html = render_page(page, site_mode="preview", url_for=export_url_for)
            (output / f"{page}.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    app.run()
