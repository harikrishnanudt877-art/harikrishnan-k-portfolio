"""Serve the bundled website on this computer. Python 3.8+; standard library only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser

site = Path(__file__).resolve().parent / "dist"
if not (site / "index.html").is_file():
    sys.exit("Extract the complete ZIP before starting the game.")
handler = partial(SimpleHTTPRequestHandler, directory=str(site))
for port in range(4180, 4191):
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), handler)
        break
    except OSError:
        continue
else:
    sys.exit("Local ports 4180 to 4190 are busy. Close an earlier launcher and retry.")
url = f"http://127.0.0.1:{port}/"
print(f"Open {url} to play. Press Ctrl+C here to stop.", flush=True)
if "--no-browser" not in sys.argv:
    webbrowser.open(url)
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
