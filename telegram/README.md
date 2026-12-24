# Telegram trip requests

GitHub Pages shows the existing WhatsApp option until telegramEndpoint is set.
Activation switches the form to Telegram only. A request is not a reservation.
The customer must open the unique link and press Start within one hour and before pickup.
The first private chat to redeem the link owns the booking. Do not forward that link.
Status links work only for the linked chat. Contact numbers are self-reported.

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
5. Set telegramEndpoint in trip.html to the deployed Worker URL plus /trip.
   Test from https://www.vyomikaenterprises.in with a second account before advertising.
   Verify owner buttons, customer notification and private status link. Clear the endpoint to roll back.

D1 cleanup runs hourly for unclaimed links past one hour and trips over 30 days
past pickup. Telegram chat copies are separate. Telegram retries may repeat a
notification after a transport error. A decision cannot be reversed by pressing
a different button. Run `node --test worker.test.mjs` for local SQLite tests.
