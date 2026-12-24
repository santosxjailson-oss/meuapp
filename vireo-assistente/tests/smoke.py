"""Teste de fumaça. Requer: pip install playwright && playwright install chromium
Uso: python3 tests/smoke.py   (na raiz do projeto)"""
import functools, http.server, os, threading
from playwright.sync_api import sync_playwright

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=os.getcwd()))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    exe = os.environ.get("CHROMIUM")
    b = pw.chromium.launch(**({"executable_path": exe} if exe else {}))
    p = b.new_context(viewport={"width": 390, "height": 844}).new_page()
    p.add_init_script("localStorage.setItem('mt-guest','1')")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.goto(f"http://127.0.0.1:{srv.server_port}/#treino")
    p.locator('[data-day="1"]').click()
    assert p.locator("#app h1").inner_text() == "Segunda"
    assert p.locator(".ex").count() == 5
    p.locator("#k0-0").fill("27,5")
    p.locator("#r0-0").fill("10")
    p.locator(".ok").first.click()
    assert p.locator("#rest").is_visible()
    p.wait_for_timeout(900)
    p.reload()
    p.locator('[data-day="1"]').click()
    assert p.locator("#k0-0").input_value() == "27,5", "a carga não persistiu"
    assert p.locator(".ok").first.get_attribute("aria-pressed") == "true"
    p.locator("[data-a=finish]").click()
    p.locator("dialog [data-x]").click()
    assert p.locator("[data-a=reopen]").count() == 1
    p.goto(p.url.split("#")[0] + "#ficha")
    p.locator("[data-a=new]").click()
    p.locator("#fn").fill("Teste")
    p.locator("#exf [type=submit]").click()
    assert p.locator("[data-p]").count() >= 1
    p.goto(p.url.split("#")[0] + "#evolucao")
    assert "Maior carga: 27,5 kg" in p.locator("#ctitle").inner_text()
    assert p.evaluate("document.documentElement.scrollWidth") == 390
    assert not errors, errors
    b.close()
print("ok")
