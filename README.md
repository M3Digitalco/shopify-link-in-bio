# Shoppable link in bio, for Shopify

A real storefront for the one link Instagram gives you. Your actual products,
your actual prices, add to cart, straight into your own Shopify checkout.

Not a page of buttons pointing at your homepage.

```bash
npm install
npm run dev
```

Open http://localhost:3000. You should see products already, because on most
shops the Shopify Storefront API answers without a token.

---

## What you are getting

- **Live catalogue.** Reads your real products from Shopify. Nothing to
  re-enter, nothing to keep in sync.
- **A real cart** that hands off to your own Shopify checkout, so your
  payment methods, shipping rules and order flow are untouched.
- **A bundle builder.** Pick any 3, discount applies at checkout.
- **A product finder quiz** that routes people to the right product instead of
  making them browse on a phone.
- **Email capture** wired to Klaviyo, handing out a first-order discount.
- **Meta Pixel** events, and UTMs on every outbound link so the traffic shows
  up properly in your analytics instead of as "direct".

One file controls all of it: `config/site.json`. Colours, fonts, links, copy,
bundle rules, quiz questions. No component edits to re-skin it.

## The honest part

Two things in here are genuinely fiddly, and neither is code:

**Discount codes.** The page refuses to advertise a discount Shopify will not
honour. It probes each code against a throwaway cart before showing a price
claim, so if the code does not exist, the badge and the struck-through price
quietly disappear. A missing code costs you the offer, never a misled
customer. The flip side is that you have to create the codes correctly in
Shopify admin, with the right minimum quantity and the right collection, or
nothing shows up and the page looks broken when it is in fact being careful.

**DNS.** Putting it on `link.yourbrand.com` is one CNAME record, but if your
domain is on Cloudflare the record must be DNS-only rather than proxied, or
the certificate never issues and visitors get a security warning on the link
in your bio.

`SETUP.md` walks both of these, with the exact commands to prove each step
worked rather than hoping.

## Setup order

1. `config/site.json` → your brand name, colours, domain, links
2. Create your discount codes in Shopify admin (`SETUP.md` §2)
3. Klaviyo, if you want email capture (`SETUP.md` §3)
4. Deploy to Vercel, point a subdomain at it (`SETUP.md` §5)

Realistically: an afternoon if you are comfortable in a terminal and in
Shopify admin.

## Fonts

The pack ships with Fraunces and Inter, both free from Google Fonts, so it
looks finished out of the box with nothing to licence.

If you have a licensed brand face, drop the `.woff2` into `public/fonts/` and
point `brand.fonts.display` at it. Name no fonts at all and it falls back to
system faces, which still renders correctly.

## Requirements

- A Shopify store
- Node 20+
- A Vercel account (the free tier is genuinely enough for a bio link)
- Klaviyo, only if you want the email capture

## Licence

MIT. Use it, change it, ship it for a client, charge for it. No attribution
required, though a nod is always welcome.

The fonts are the one exception: Fraunces and Inter are Google Fonts under the
SIL Open Font License, and anything you swap in is yours to licence.

---

## Want this done for you?

This is the same build we ship to clients, with the client-specific parts
taken out. If you would rather have it live on your domain this week, custom
designed to your brand, with the Shopify and Klaviyo wiring done and tested,
that is what we do.

**DM us on Instagram, or m3digital.com.au**

No hard feelings if you build it yourself. That is what the pack is for.
