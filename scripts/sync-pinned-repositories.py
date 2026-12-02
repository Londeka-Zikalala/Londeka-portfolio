import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen


ACCOUNT = "Londeka-Zikalala"
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "pinned-repositories.json"


def fetch(url, accept):
    request = Request(url, headers={"Accept": accept, "User-Agent": "Londeka-portfolio"})
    with urlopen(request, timeout=20) as response:
        return response.read().decode("utf-8")


class ProfilePins(HTMLParser):
    def __init__(self):
        super().__init__()
        self.has_showcase = False
        self.showcase_heading = None
        self.reading_heading = False
        self.links = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if "js-pinned-items-reorder-container" in attributes.get("class", "").split():
            self.has_showcase = True
        if tag == "h2" and self.has_showcase and self.showcase_heading is None:
            self.reading_heading = True
        if tag != "a" or not attributes.get("data-hydro-click"):
            return

        click = json.loads(attributes["data-hydro-click"])
        if click.get("event_type") != "user_profile.click" or click.get("payload", {}).get("target") != "PINNED_REPO":
            return

        path = attributes.get("href", "")
        if not re.fullmatch(r"/[A-Za-z0-9-]+/[A-Za-z0-9_.-]+", path):
            raise ValueError(f"Invalid pinned repository path: {path}")
        if path not in self.links:
            self.links.append(path)

    def handle_data(self, data):
        text = data.strip()
        if self.reading_heading and self.showcase_heading is None and text:
            self.showcase_heading = text

    def handle_endtag(self, tag):
        if tag == "h2":
            self.reading_heading = False


def main():
    profile = ProfilePins()
    profile.feed(fetch(f"https://github.com/{ACCOUNT}", "text/html"))
    if profile.showcase_heading not in ("Pinned", "Popular repositories"):
        raise RuntimeError("GitHub's profile showcase was not found; keeping the previous pins.")

    projects = []
    links = profile.links if profile.showcase_heading == "Pinned" else []
    for path in links:
        repo = json.loads(fetch(f"https://api.github.com/repos{path}", "application/vnd.github+json"))
        projects.append({
            "fullName": repo["full_name"],
            "language": repo["language"],
            "description": repo["description"],
            "homepage": repo["homepage"],
        })

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps({"account": ACCOUNT, "projects": projects}, indent=2, ensure_ascii=False)
    OUTPUT.write_text(payload + "\n", encoding="utf-8", newline="\n")
    print(f"Synced {len(projects)} pinned repositories.")


if __name__ == "__main__":
    main()
