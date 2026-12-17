"""Сборка веб-демо без сервера анализа и отправки видео."""

import shutil
from pathlib import Path

dest = Path("_site")
dest.mkdir(exist_ok=True)
for name in [
    "camera.png",
    "sample.mp4",
    "style.css",
    "monitor.css",
    "tools.js",
    "analysis.js",
    "compare.js",
    "app.js",
]:
    shutil.copy(Path("site") / name, dest)
html = Path("site/index.html").read_text(encoding="utf-8")
html = (
    html.replace('src="/', 'src="./')
    .replace('href="/', 'href="./')
    .replace("<body ", '<body data-static="yes" ')
)
html = html.replace(
    "<head>",
    """<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; form-action 'none'; object-src 'none'">""",
)
(dest / "index.html").write_text(html, encoding="utf-8")
