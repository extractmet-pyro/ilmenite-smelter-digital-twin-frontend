"""End-to-end smoke test (Playwright for Python): opens every page of the built
frontend against a running backend, captures console/page errors and a
screenshot per page.  Usage:
    pip install playwright && python -m playwright install chromium
    npm run build && npx vite preview --port 4173   (backend on :8000)
    python tests/e2e_smoke.py
"""
import json
import sys

from playwright.sync_api import sync_playwright

PAGES = ["dashboard", "furnace3d", "schematic", "flowsheet", "configuration", "materials", "charge", "simulation", "iosummary",
         "massBalance", "energyBalance", "slagChemistry", "metalChemistry", "slagProperties", "thermo", "electrical", "freezeLining",
         "cooling", "emissions", "machineLearning", "hybridModel", "mpc", "optimization", "tapping", "diagnostics", "history",
         "validation", "settings"]
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173"
fails = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 1600, "height": 1000})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    for name in PAGES:
        errs.clear()
        pg.goto(f"{BASE}/#/{name}")
        pg.wait_for_timeout(6000)
        pg.screenshot(path=f"screenshot_{name}.png")
        if errs:
            fails[name] = list(errs)
    b.close()
print(json.dumps({"pages": len(PAGES), "failures": fails}, indent=1))
sys.exit(1 if fails else 0)
