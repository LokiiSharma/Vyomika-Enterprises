# Website bookings and Telegram owner alerts

Customers submit POST /request on trip.html without signing into Telegram. A random
128-bit UUID (version 4) in the URL fragment serves as a private receipt. Keep it
private. POST /status takes it as a bearer credential and returns only the state.
The page polls every 20 seconds while pending. Save the link to reopen it.
The owner receives the supplied contact and trip on Telegram. Verify the
self-reported mobile number and fare before accepting. A queued notification
retries every five minutes until pickup. Browser retries with the same key
do not create another record. Telegram deliveries may repeat on network errors.
A legacy /trip link still requires Telegram Start within one hour and before pickup.
The owner alone can decide. Status rows expire 30 days after pickup.

1. Create a dedicated bot via @BotFather with /newbot. Keep its token private.
2. Sign in to Cloudflare. From this directory with Node 22.13+ and Python 3 run
   `npx wrangler@4 login` and `npx wrangler@4 d1 create vyomika-trips`.
   For a new deployment, put the returned database UUID in wrangler.toml in place of the existing deployment ID.
   Run `npx wrangler@4 d1 execute vyomika-trips --remote --file schema.sql`
   then `npx wrangler@4 deploy`.
3. Keep the existing WEBHOOK_SECRET. For a fresh installation only, generate a
   random 64-character hex secret and store it under WEBHOOK_SECRET.
   Add BOT_TOKEN as an encrypted Worker secret in Cloudflare and deploy.
   Every five minutes until OWNER_ID is set, the production Worker verifies
   @VyomikaTravelBookingBot and registers its own production URL only when
   no webhook exists. Do not use production credentials on test deployments.
   For a preexisting hook, inspect it before changing anything.
4. Send /id to your bot from the owner's personal Telegram account.
   Set its numeric reply using `npx wrangler@4 secret put OWNER_ID`.
   Only this private account can decide requests. Accept confirms immediately.
   Verify fare, advance and availability separately before accepting.
5. Set the API base in trip.html to the deployed origin. Run node --test worker.test.mjs.
   Verify both web and legacy requests. Production uses https://www.vyomikaenterprises.in.
