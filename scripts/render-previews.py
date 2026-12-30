"""Render original, fictional KinoPult layouts. No network, Lampa account or media API."""
import base64
import os
import re
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
s = (ROOT / "src/kinopult.js").read_text(encoding="utf-8")
poster = "data:image/svg+xml;base64," + base64.b64encode((ROOT / "docs/assets/demo-poster.svg").read_bytes()).decode()
rules = []
for line in s.splitlines():
    line = line.strip().rstrip(",")
    if line.startswith("'") and any(x in line for x in ("kinopult-pause", "kinopult-buffering", "kinopult-buffer-poster")):
        rules.append(line[1:-1])
css = "".join(rules)
pause = re.search(r"""var root = \$\('(<div class="kinopult-pause[^']*)'\);""", s).group(1)
pause = pause.replace(" kinopult-pause--no-cover", "", 1)
for name, value in {
    "clock": "21:10",
    "title": "Зелёный горизонт",
    "episode": "Сезон 1 · Серия 4",
    "episode-title": "Сигнал из леса",
    "cover": f'<img src="{poster}" alt="">',
}.items():
    pause = pause.replace(f'<div class="kinopult-pause__{name}"></div>', f'<div class="kinopult-pause__{name}">{value}</div>')
pause = pause.replace('<span class="kinopult-pause__time"></span>', '<span class="kinopult-pause__time">07:04 / 42:31</span>')
pause = pause.replace('<span class="kinopult-pause__remaining"></span>', '<span class="kinopult-pause__remaining">Осталось 35:27 · 16%</span>')
pause = pause.replace('<div class="kinopult-pause__track"><div></div>', '<div class="kinopult-pause__track"><div style="width:16%"></div>')
# Original demonstration markup; native Lampa stylesheet is not copied.
buffer = f'''<div class="media-loading--standalone kinopult-buffering demo-loading">
<div class="media-loading__content"><img src="{poster}" class="kinopult-buffer-poster kinopult-buffer-poster--loaded" alt="">
<div class="media-loading__mark"><div class="media-loading__mark-content"><div class="media-loading__title">Зелёный горизонт</div></div></div>
<div class="demo-sub">Сезон 1 · Серия 4</div><div class="demo-track"><span></span></div>
<div class="media-loading__status">Подготовка буфера · 68% · 8,4 Мбит/с</div></div></div>'''
base = """html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#0a1810;color:#d8eddf;font-family:Arial,sans-serif}
.kinopult-pause__panel{animation:none}
.demo-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center}
.demo-loading .media-loading__content{display:flex;flex-direction:column;align-items:center}
.demo-loading .media-loading__mark{position:relative}
.demo-loading .media-loading__mark-content{display:flex;align-items:center;justify-content:center}
.demo-loading .media-loading__status{box-sizing:border-box;margin:1.5em 0 .5em;padding:.7em 1.5em;font-size:1.35em}
.demo-sub{font-size:1.45em;color:#a0cfb0}
.demo-track{width:30em;max-width:70vw;height:.4em;margin:1em 0;border-radius:1em;background:#244b36;overflow:hidden}
.demo-track span{display:block;width:68%;height:100%;background:#81bc99}"""
chrome = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
with tempfile.TemporaryDirectory(prefix="kinopult-public-preview-") as td:
    td = Path(td)
    for name, body in (("pause", pause), ("prebuffer", buffer)):
        page = td / (name + ".html")
        page.write_text('<!doctype html><meta charset="utf-8"><style>'+base+css+'</style>'+body, encoding="utf-8")
        target = ROOT / "docs/assets" / (name + "-preview.png")
        subprocess.run([chrome, "--headless", "--disable-gpu", "--disable-background-networking",
                        "--disable-extensions", "--no-first-run", "--no-default-browser-check",
                        f"--user-data-dir={td/'profile'}", "--hide-scrollbars", "--window-size=1600,900",
                        "--virtual-time-budget=1200", f"--screenshot={target}", page.as_uri()],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(target.name, target.stat().st_size)
