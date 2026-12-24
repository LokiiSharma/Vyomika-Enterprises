# WhatsApp owner alerts

The website continues to offer direct WhatsApp enquiries. Automatic alerts require a separate WhatsApp Cloud API sender. The callback form sends trip details and a phone number to the owner only. It does not store bookings, confirm availability or message the customer.

1. Sign in to [Meta for Developers](https://developers.facebook.com/apps/), create a business app with WhatsApp and connect the business portfolio. In WhatsApp API Setup, start with the test sender and verify the owner's opted-in recipient number ending in 4145. For production, register a separate sender, finish required verification and billing, and issue a system user token with whatsapp_business_messaging access to the WhatsApp account. Use the sender's **Phone Number ID**, not the phone number. Keep tokens out of this repo and chat.
2. In [WhatsApp Manager](https://business.facebook.com/wa/manage/message-templates/), request approval for an English (US) template named vyomika_trip_enquiry using positional parameters. Example body:

   New Vyomika trip enquiry. Pickup {{1}}, destination {{2}}, departure {{3}}. Trip type {{4}}, vehicle {{5}}. Call back {{6}} to confirm availability and fare.

   Supply fictional samples for approval. Match the approved name and language in wrangler.toml. Review Meta pricing and consent requirements before activation.
3. In [Cloudflare](https://dash.cloudflare.com/), enable Workers and create a managed Turnstile widget restricted to www.vyomikaenterprises.in. Keep the secret private. From this directory with Node 22+ run:

   ```sh
   node --test worker.test.mjs
   npx wrangler@4 login
   npx wrangler@4 deploy
   npx wrangler@4 secret put PHONE_NUMBER_ID
   npx wrangler@4 secret put TOKEN
   npx wrangler@4 secret put TURNSTILE_SECRET
   ```

   Enter each value only in its secure prompt. Until configured, the Worker rejects submissions. Review usage alerts and rate limits before public use.
4. Set enquiryEndpoint in trip.html to the deployed HTTPS Worker URL ending in /enquiry and turnstileSiteKey to the public widget key. Publish via main. Test with an agreed callback number. Confirm the owner actually receives one message. HTTP 202 means Meta accepted the submission. Delivery requires separate verification. To disable automatic requests, clear both public settings and revoke the Worker token.
