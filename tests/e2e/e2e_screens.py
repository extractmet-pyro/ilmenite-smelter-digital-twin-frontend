"""End-to-end check + screenshots of every operator-desk view.

Prerequisites: backend on http://localhost:8000 and `npm run preview` on
http://localhost:4173 (or set FRONTEND_URL / API_URL). Requires
`pip install playwright` and a Chromium/Chrome (CHROME_PATH or playwright's).

Usage:  python tests/e2e/e2e_screens.py [--steps 150] [--out docs/screenshots]
Exit code 1 if any view raises a page error or fails to render.
"""
import argparse
import json
import os
import pathlib
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

VIEWS = ["overview", "flowsheet", "furnace3d", "schematic", "dynamic", "alarms", "steady", "materials", "shaft", "settler",
         "heat", "thermo", "estimation", "ml", "mpc", "scenarios", "calibration", "admin"]


def api(base, path, body=None, token=None):
    req = urllib.request.Request(base + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": f"Bearer {token}"} if token else {})},
                                 method="POST" if body is not None else "GET")
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.loads(r.read())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--steps", type=int, default=150)
    ap.add_argument("--out", default=str(pathlib.Path(__file__).resolve().parents[2] / "docs" / "screenshots"))
    a = ap.parse_args()
    web = os.environ.get("FRONTEND_URL", "http://localhost:4173")
    base = os.environ.get("API_URL", "http://localhost:8000")
    out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
    tok = api(base, "/api/v1/auth/login", {"username": "engineer", "password": os.environ.get("E2E_PASSWORD", "engineer-demo")})
    sess = api(base, "/api/v1/simulations", {"scenario": "blend_change", "mpc_enabled": True}, tok["access_token"])
    sid = sess["id"]
    done = 0
    while done < a.steps:
        n = min(60, a.steps - done)
        api(base, f"/api/v1/simulations/{sid}/step", {"n": n}, tok["access_token"])
        done += n
        print(f"stepped {done}/{a.steps}", flush=True)
    errors = {}
    with sync_playwright() as p:
        kw = {"args": ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]}
        exe = os.environ.get("CHROME_PATH", "/usr/bin/google-chrome")
        if os.path.exists(exe):
            kw["executable_path"] = exe
        b = p.chromium.launch(**kw)
        pg = b.new_page(viewport={"width": 1680, "height": 1050})
        pg.goto(web)
        pg.evaluate("""([t, r, u, s]) => { sessionStorage.setItem('fsf_token', t); sessionStorage.setItem('fsf_role', r);
                        sessionStorage.setItem('fsf_user', u); sessionStorage.setItem('fsf_session', s); }""",
                    [tok["access_token"], tok["role"], tok["user"], sid])
        for v in VIEWS:
            errs = []
            pg.on("pageerror", lambda e, errs=errs: errs.append(str(e)))
            pg.goto(f"{web}/#/{v}")
            pg.reload()
            pg.wait_for_selector("#view h1", timeout=60000)
            time.sleep(6 if v in ("furnace3d", "ml", "mpc", "estimation", "steady") else 3)
            if v == "estimation":
                pg.click("#rc-go"); time.sleep(3)
            if v == "scenarios":
                pg.click("#tor-go"); pg.click("#par-go"); time.sleep(12)
            if v == "steady":
                pg.click("#sw-go"); time.sleep(8)
            if v == "materials":
                pg.click("#b-go"); time.sleep(2)
            view_err = pg.locator("#view").inner_text()
            if "View error" in view_err:
                errs.append(view_err[:300])
            pg.add_style_tag(content="html,body{height:auto!important;overflow:visible!important}body{grid-template-rows:54px auto 38px!important}"
                                     "#view{overflow:visible!important}#nav{position:sticky;top:0}")
            time.sleep(1.0)
            pg.screenshot(path=str(out / f"{VIEWS.index(v)+1:02d}_{v}.png"), full_page=True)
            errors[v] = errs
            print(v, "OK" if not errs else errs, flush=True)
        b.close()
    bad = {k: v for k, v in errors.items() if v}
    (out / "e2e_result.json").write_text(json.dumps({"session": sid, "steps": a.steps, "errors": errors}, indent=1))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
