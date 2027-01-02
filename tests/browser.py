"""Run from repository root with Playwright Chromium."""

import os
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), Quiet)
Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("PW_BROWSER"))
    ctx = browser.new_context()
    page = ctx.new_page()
    page.set_default_timeout(7500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url + "manifest.json")
    page.evaluate("caches.open('cs408-lab-v1')")
    page.evaluate(
        "caches.open('other-v1').then(c=>c.put('/sentinel',new Response('ok')))"
    )
    page.goto(url)
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    assert not page.evaluate("caches.has('cs408-lab-v1')")
    assert page.evaluate("caches.match('/sentinel').then(Boolean)")
    page.locator("#next").click()
    mark = page.locator("#step").inner_text()
    page.locator("#pinStep").click()
    page.locator("#practiceOne").click()
    page.locator(".exam-prompt").first.wait_for()
    page.goto(url + "#tcp")
    page.reload()
    page.locator("#resumeStep").click()
    page.wait_for_url("**/#heap")
    page.wait_for_function("text => document.getElementById('step').innerText === text", arg=mark)
    page.locator("[data-answer]").first.click()
    page.locator("#openReview").click()
    page.locator("#reviewBook li").first.wait_for()
    page.get_by_text("☆ 收藏本节", exact=True).click()
    with page.expect_download() as download:
        page.locator("#reviewBook footer button").click()
    path = download.value.path()
    page.evaluate("localStorage.clear()")
    page.reload()
    page.locator("#openReview").click()
    with page.expect_navigation():
        page.locator("#reviewBook input").set_input_files(path)
    page.locator("#openReview").click()
    page.locator("#reviewBook li").first.wait_for()
    page.locator("#reviewBook form button").click()
    ctx.set_offline(True)
    page.goto(url + "?offline=1#exam/2017/1")
    page.locator(".exam-prompt").first.wait_for()
    assert not errors, errors
    browser.close()
server.shutdown()
