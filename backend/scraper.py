import httpx
from playwright.async_api import async_playwright
import logging

logger = logging.getLogger(__name__)

async def scrape_static(url: str, log_func=None) -> str:
    """Scrapes a static web page using HTTPX."""
    if log_func:
        log_func("Initiating static request using HTTPX client...")
    
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5"
    }
    
    async with httpx.AsyncClient(timeout=15.0, headers=headers, follow_redirects=True) as client:
        response = await client.get(url)
        if response.status_code != 200:
            raise Exception(f"HTTP response error: Status code {response.status_code}")
        
        html = response.text
        if log_func:
            log_func(f"Static page loaded successfully. Size: {len(html)} bytes.")
        return html

async def scrape_dynamic(url: str, log_func=None) -> str:
    """Scrapes a dynamic web page running headless Chromium via Playwright."""
    if log_func:
        log_func("Launching headless Chromium browser instance...")
    
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        
        # Configure context with viewport and standard Chrome user agent to bypass simple bot protection
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            viewport={"width": 1280, "height": 800}
        )
        
        page = await context.new_page()
        
        if log_func:
            log_func("Navigating to target URL. Awaiting network idle state...")
        
        try:
            # Try waiting for network-idle (all requests finished)
            await page.goto(url, timeout=20000, wait_until="networkidle")
            if log_func:
                log_func("Page fully loaded (network idle reached).")
        except Exception as e:
            if log_func:
                log_func(f"Wait for 'networkidle' timed out or failed. Retrying with 'domcontentloaded' fallback...")
            try:
                # Fallback: just wait for DOM loaded + a static timeout for script executions
                await page.goto(url, timeout=15000, wait_until="domcontentloaded")
                await page.wait_for_timeout(3000)
                if log_func:
                    log_func("Page loaded using DOMContentLoaded fallback with extra 3s buffer.")
            except Exception as e2:
                await browser.close()
                raise Exception(f"Playwright failed to fetch page: {str(e2)}")
        
        html = await page.content()
        await browser.close()
        
        if log_func:
            log_func(f"Dynamic page content retrieved. Size: {len(html)} bytes.")
        return html
