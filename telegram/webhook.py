"""Register the webhook for a dedicated bot. Run locally after deploying."""
from getpass import getpass
import json
import re
from urllib.request import Request, urlopen

url = input("Deployed Worker URL (https://name.account.workers.dev): ").strip().rstrip("/")
if not re.fullmatch(r"https://[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev", url):
    raise SystemExit("Expected a workers.dev deployment URL")
token = getpass("Bot token: ").strip()
secret = getpass("Worker WEBHOOK_SECRET: ").strip()
if not re.fullmatch(r"[A-Za-z0-9_-]{32,256}", secret):
    raise SystemExit("Use a random webhook secret of 32 to 256 URL-safe characters")

def telegram(method, **data):
    request = Request("https://api.telegram.org/bot" + token + "/" + method,
                      json.dumps(data).encode(), {"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=20) as response:
            result = json.load(response)
        if result["ok"]:
            return result["result"]
    except Exception:
        pass
    raise SystemExit("Telegram request failed: " + method)

if telegram("getMe")["username"].lower() != "vyomikatravelbookingbot":
    raise SystemExit("Wrong bot. Expected @VyomikaTravelBookingBot. Webhook unchanged.")
endpoint = url + "/telegram"
if telegram("getWebhookInfo")["url"] not in ("", endpoint):
    raise SystemExit("Bot already connected to another service")
telegram("setWebhook", url=endpoint, secret_token=secret,
         allowed_updates=["message", "callback_query"], max_connections=1)
if telegram("getWebhookInfo")["url"] != endpoint:
    raise SystemExit("Webhook verification failed")
print("Webhook registered. Send /id to the bot to obtain your owner ID.")
