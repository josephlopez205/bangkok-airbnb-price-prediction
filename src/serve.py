"""Serve the frozen price model and the Talat web app.

Web app + API (standard library only, no extra Python dependencies):
    python -m src.serve --port 8000          then open http://127.0.0.1:8000
    The web app must be built first: cd web && npm install && npm run build

    GET  /health          -> model name and SHA-256
    POST /predict         -> body: one listing object, or a list of them
    /api/...              -> JSON API used by the web app (see src/api.py)

Command line, without a server:
    python -m src.serve --predict examples/new_listing.json
"""

import argparse
import json
import mimetypes
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from src.inference import PricePredictor, ValidationError

MAX_BODY_BYTES = 1_000_000
MAX_BATCH = 500
WEB_DIST = Path(__file__).resolve().parents[1] / "web" / "dist"


def handle_request(predictor: PricePredictor, payload) -> tuple[int, dict]:
    """Shared by the HTTP handler and the CLI: returns (status code, JSON body)."""
    single = isinstance(payload, dict)
    listings = [payload] if single else payload
    if not isinstance(listings, list) or not listings:
        return 400, {"errors": ["body must be a listing object or a non-empty list of them"]}
    if len(listings) > MAX_BATCH:
        return 400, {"errors": [f"at most {MAX_BATCH} listings per request"]}
    try:
        preds = [p.to_dict() for p in predictor.predict(listings)]
    except ValidationError as e:
        return 422, {"errors": e.errors}
    body = {"model": predictor.model_name, "model_sha256": predictor.model_sha256[:12]}
    body.update(preds[0] if single else {"predictions": preds})
    return 200, body


def _static_file(url_path: str) -> Path | None:
    """Resolve a URL path to a file in web/dist, refusing anything outside it.
    Unknown paths without a file extension fall back to index.html (single-page app)."""
    if not WEB_DIST.is_dir():
        return None
    root = WEB_DIST.resolve()
    candidate = (root / url_path.lstrip("/")).resolve()
    if not candidate.is_relative_to(root):
        return None
    if candidate.is_file():
        return candidate
    if "." not in Path(url_path).name:
        index = root / "index.html"
        return index if index.is_file() else None
    return None


def make_handler(predictor: PricePredictor, api=None):
    class Handler(BaseHTTPRequestHandler):
        def _send(self, status: int, body: dict):
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def _read_json(self):
            """Returns (payload, None) or (None, (status, body)) on a bad request."""
            length = int(self.headers.get("Content-Length") or 0)
            if length <= 0 or length > MAX_BODY_BYTES:
                return None, (413 if length > 0 else 400,
                              {"errors": [f"body must be 1 byte to {MAX_BODY_BYTES:,} bytes"]})
            try:
                return json.loads(self.rfile.read(length)), None
            except (json.JSONDecodeError, UnicodeDecodeError):
                return None, (400, {"errors": ["body is not valid JSON"]})

        def _safely(self, fn):
            try:
                self._send(*fn())
            except Exception as e:  # keep the server up; never leak a traceback to the client
                self.log_error("request failed: %r", e)
                self._send(500, {"errors": ["internal error"]})

        def do_GET(self):
            url = urlsplit(self.path)
            if url.path == "/health":
                return self._send(200, {"status": "ok", "model": predictor.model_name,
                                        "model_sha256": predictor.model_sha256})
            if url.path.startswith("/api/"):
                if api is None:
                    return self._send(404, {"errors": ["web API not enabled"]})
                return self._safely(lambda: api.handle("GET", url.path, parse_qs(url.query), None))
            self._serve_static(url.path)

        def do_POST(self):
            url = urlsplit(self.path)
            if url.path not in ("/predict",) and not (api and url.path.startswith("/api/")):
                return self._send(404, {"errors": ["not found"]})
            payload, error = self._read_json()
            if error:
                return self._send(*error)
            if url.path == "/predict":
                return self._safely(lambda: handle_request(predictor, payload))
            self._safely(lambda: api.handle("POST", url.path, parse_qs(url.query), payload))

        def _serve_static(self, url_path: str):
            path = _static_file(url_path)
            if path is None:
                msg = ("web app not built: run `npm install && npm run build` in web/"
                       if not WEB_DIST.is_dir() else "not found")
                return self._send(404, {"errors": [msg]})
            data = path.read_bytes()
            ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
            if ctype.startswith("text/") or ctype in ("application/javascript", "image/svg+xml"):
                ctype += "; charset=utf-8"
            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            # Vite fingerprints asset names, so they can be cached; index.html must not be.
            cache = "public, max-age=31536000, immutable" if "/assets/" in url_path else "no-cache"
            self.send_header("Cache-Control", cache)
            self.end_headers()
            self.wfile.write(data)

    return Handler


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    # HOST and PORT env vars let a container (Docker, Vercel) set these without arguments.
    parser.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8000")))
    parser.add_argument("--predict", metavar="JSON_FILE",
                        help="price the listing(s) in this file and exit, without a server")
    args = parser.parse_args(argv)

    predictor = PricePredictor()
    if args.predict:
        with open(args.predict, encoding="utf-8") as f:
            status, body = handle_request(predictor, json.load(f))
        print(json.dumps(body, indent=2, ensure_ascii=False))
        return 0 if status == 200 else 1

    from src.api import RateDeskApi

    mimetypes.add_type("application/javascript", ".js")  # Windows registry can map .js wrongly
    server = ThreadingHTTPServer((args.host, args.port), make_handler(predictor, RateDeskApi(predictor)))
    if args.host == "0.0.0.0":  # in a container: the address to open depends on the -p mapping
        print(f"Talat serving {predictor.model_name} on port {args.port} inside the container. "
              f"Open the host port you mapped, e.g. http://127.0.0.1:8000 for -p 8000:{args.port} "
              "(Ctrl+C to stop)")
    else:
        print(f"Talat serving {predictor.model_name} on http://{args.host}:{args.port} (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
