"""Exercise the shipped application against its built distribution in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(("127.0.0.1",0), partial(SimpleHTTPRequestHandler,directory=root / "dist")) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        page = browser.new_page(viewport={"width":390,"height":844})
        errors = []
        page.on('pageerror',lambda error: errors.append(str(error)))
        # Replay a verified catalogue record to exercise UI independently of the archive's availability.
        def fixture(route):
            route.fulfill(json={'response':{'numFound':1,'docs':[{'identifier':'encarta95','title':"Microsoft Encarta '95 (1995 MPEG Edition)",'mediatype':'software','creator':'Microsoft'}]}})
        page.route('https://archive.org/advancedsearch.php*',fixture)
        page.route('https://archive.org/metadata/*',lambda route:route.fulfill(json={'files':[{'name':'encarta95.iso'}]}))
        page.route('https://archive.org/services/img/*',lambda route:route.abort())
        page.route('https://archive.org/embed/*',lambda route:route.fulfill(body='<p>Fixture player</p>',content_type='text/html'))
        page.goto(base + '/')
        page.locator('#reels-list article').first.wait_for()
        assert page.locator('#reels-player iframe').count() == 0
        assert page.locator('#reels-list img').count() == 0
        assert page.locator('#reels-query').bounding_box()['y'] < 310
        assert page.is_hidden('#query')
        page.fill('#reels-query','Aftermath, Part 2')
        assert '1906' in page.inner_text('#film-SanFranc1906_2')
        assert page.locator('#film-SanFranc1906_2 h3').bounding_box()['y']<660
        page.click('#reels-reset')
        page.click('#reels-options summary')
        page.get_by_role('button',name='San Francisco in the 1900s').click()
        assert 'arthquake' in page.locator('#reels-list').inner_text()
        page.click('#reels-options summary')
        page.get_by_role('button',name='All films',exact=True).click()
        page.locator('#reels-more').click()
        assert page.locator('#reels-list article').count() > 6
        page.click('#reels-options summary')
        page.locator('#reels-group').select_option('cold-war')
        assert page.locator('#reels-list article').count() > 0
        page.get_by_role('button',name='Save to playlist',exact=True).first.click()
        page.locator('#reels-saved').check()
        assert page.locator('#reels-list article').count() == 1
        page.get_by_role('button',name='Shuffle a film',exact=True).click()
        page.locator('#reels-player iframe').wait_for()
        with page.expect_download() as downloaded:
            page.locator('#reels-export').click()
        assert downloaded.value.suggested_filename == 'mediaechoes-playlist.json'
        page.reload()
        page.locator('#reels-list article').first.wait_for()
        assert '1 saved' in page.locator('#reels-count').inner_text()
        page.click('#archive-mode')
        page.click('#suggestions summary')
        page.get_by_role('button',name='Encarta software · 1995').click()
        page.get_by_text("Microsoft Encarta '95 (1995 MPEG Edition)").wait_for()
        page.get_by_role('button',name='Inspect item').first.click()
        page.locator('#detail-body .file-list').wait_for()
        assert 'encarta95.iso' in page.inner_text('#detail-body')
        page.click('#detail-body summary')
        assert 'encarta95' in page.inner_text('#detail-body dd:first-of-type')
        page.keyboard.press('Escape')
        assert 'title%3A%22Encarta%22' in page.locator('#archive-search').get_attribute('href')
        assert page.locator('#from').input_value() == '1995'
        page.click('#search-options summary')
        page.fill('#exclude','demo')
        page.get_by_role('button',name='Search archive').click()
        assert 'exclude=demo' in page.url
        page.reload()
        assert page.locator('#exclude').input_value() == 'demo'
        page.get_by_role('button',name='Clear search').click()
        assert page.locator('#results article').count() == 0
        for width in [320,390,1280]:
            page.set_viewport_size({'width':width,'height':844})
            page.goto(base+'/?film=SanFranc1906_2#film-SanFranc1906_2')
            page.wait_for_selector('#film-SanFranc1906_2 h3')
            assert page.locator('#reels-list article').count()==1
            assert page.locator('#film-SanFranc1906_2 h3').bounding_box()['y']<620
            page.click('#reels-list summary')
            assert page.is_visible('#reels-list details a')
            page.fill('#reels-query','Duck and Cover')
            page.wait_for_function("!new URL(location.href).searchParams.has('film')",timeout=2400)
            assert 'Duck and Cover' in page.inner_text('#reels-list')
            page.click('#archive-mode')
            assert page.is_visible('#query')
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            page.click('#film-mode')
            assert 'Duck and Cover' in page.inner_text('#reels-list')
        assert not errors, errors
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        browser.close()
    server.shutdown()
