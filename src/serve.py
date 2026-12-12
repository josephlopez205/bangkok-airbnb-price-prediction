"""Serve the frozen price model.

REST (standard library only, no extra dependencies):
    python -m src.serve --port 8000
    GET  /health   -> model name and SHA-256
    POST /predict  -> body: one listing object, or a list of them

Command line, without a server:
    python -m src.serve --predict examples/new_listing.json
"""

import argparse
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from src.inference import PricePredictor, ValidationError

MAX_BODY_BYTES = 1_000_000
MAX_BATCH = 500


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


def make_handler(predictor: PricePredictor):
    class Handler(BaseHTTPRequestHandler):
        def _send(self, status: int, body: dict):
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.path == "/health":
                self._send(200, {"status": "ok", "model": predictor.model_name,
                                 "model_sha256": predictor.model_sha256})
            else:
                self._send(404, {"errors": ["not found"]})

        def do_POST(self):
            if self.path != "/predict":
                return self._send(404, {"errors": ["not found"]})
            length = int(self.headers.get("Content-Length") or 0)
            if length <= 0 or length > MAX_BODY_BYTES:
                return self._send(413 if length > 0 else 400,
                                  {"errors": [f"body must be 1 byte to {MAX_BODY_BYTES:,} bytes"]})
            try:
                payload = json.loads(self.rfile.read(length))
            except (json.JSONDecodeError, UnicodeDecodeError):
                return self._send(400, {"errors": ["body is not valid JSON"]})
            try:
                self._send(*handle_request(predictor, payload))
            except Exception as e:  # keep the server up; never leak a traceback to the client
                self.log_error("prediction failed: %r", e)
                self._send(500, {"errors": ["internal error while predicting"]})

    return Handler


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--predict", metavar="JSON_FILE",
                        help="price the listing(s) in this file and exit, without a server")
    args = parser.parse_args(argv)

    predictor = PricePredictor()
    if args.predict:
        with open(args.predict, encoding="utf-8") as f:
            status, body = handle_request(predictor, json.load(f))
        print(json.dumps(body, indent=2, ensure_ascii=False))
        return 0 if status == 200 else 1

    server = ThreadingHTTPServer((args.host, args.port), make_handler(predictor))
    print(f"Serving {predictor.model_name} on http://{args.host}:{args.port} (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
