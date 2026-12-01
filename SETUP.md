# Setup checklist

Everything the page claims is verified against the live shop before it is shown.
Nothing here needs a developer; all of it is Shopify and Klaviyo admin plus one
JSON file.

Work top to bottom. Each step says how to prove it worked.

---

## 1. Point it at the shop

`config/site.json` → `brand`:

| Field | What it is |
|---|---|
| `domain` | the shop's public domain, e.g. `your-store.myshopify.com` |
| `currencyCode` | `NZD`, `AUD`, `USD` … |
| `locale` | `en-NZ`. This formats money — the wrong one prints `NZD 14.00` instead of `$14.00` |

One env var, in Vercel → Settings → Environment Variables:

```
NEXT_PUBLIC_SHOPIFY_CHECKOUT_DOMAIN=your-store.myshopify.com
```

**Prove it:** the page lists real products with real prices.

### Where the catalogue comes from

Four sources, tried in order. You do not choose; it falls down the list.

1. **Storefront API with a token** — set `SHOPIFY_STOREFRONT_PRIVATE_TOKEN`
   (Headless channel) or `SHOPIFY_STOREFRONT_ACCESS_TOKEN` (legacy custom app).
   Best option: access the merchant controls and can revoke.
2. **Storefront API with no token** — many shops serve this. Same data, except
   `quantityAvailable`, which needs an inventory scope. No setup at all.
3. **The public `/products.json` feed** — no app, no permission, but it is
   unversioned and a merchant can switch it off.
4. **Mock data** — development only, never production.

**Prove which one you are on:** if products appear with no token set, you are on
2 or 3. The server log says `Storefront API unavailable, using public feed`
whenever it drops to 3.

---

## 2. Create the discount codes in Shopify

**This is the step people skip, and it is the one that misleads customers.**

The page refuses to advertise a discount that Shopify would not honour. It
probes each code with a throwaway cart and caches the answer for an hour. If a
code does not exist:

- the bundle hides its `−10%` badge, its struck-through price and its
  "applies automatically at checkout" line
- the signup reward is withheld rather than handed out dead

So a missing code costs you the offer, never a misled customer. Create the code
and the claims reappear on their own within the hour.

Two codes, both in **Shopify admin → Discounts**:

| Config field | Suggested code | What to create |
|---|---|---|
| `bundle.discount.code` | `BUNDLE3` | Amount off products, % off, minimum quantity = your `bundle.slots`, limited to the bundle collection |
| `email.discountCode` | `WELCOME5` | Amount off order, % off, one use per customer |

Set `bundle.discount.percentOff` to the same number you used in Shopify. The
page does not read the percentage from Shopify, only whether the code applies —
so if the two disagree, the displayed saving is wrong.

**Prove it:** the `−10%` badge is visible on the bundle, and signing up shows a
code. If either is missing, the code is not live.

---

## 3. Email capture

The page posts to `/api/subscribe`. Three ways to run it, best first.

**a. Klaviyo with a private key** — full consented subscription.

```
KLAVIYO_PRIVATE_API_KEY=pk_…
KLAVIYO_LIST_ID=XXXXXX
```

**b. Klaviyo with no key.** Every Klaviyo shop serves its public company ID in
its own page source. Put it in `config/site.json` → `email.klaviyoCompanyId`.
Find it by viewing source on the shop and searching `company_id=`.

With `KLAVIYO_LIST_ID` also set, this is a real consented subscription. Without
it, the signup only creates the profile and fires a `Linktree Discount Signup`
event — **the person is not marked as subscribed to marketing**, because consent
they did not give is not ours to record. Get the list ID from Klaviyo →
Audience → Lists & Segments → open the list → it is in the URL.

**c. Neither** — signups return 503 and the section should be turned off
(`email.enabled: false`) rather than left failing.

**Prove it:** sign up with a real address, then find the profile in Klaviyo. The
response says `"consented": true` when it is a real subscription.

### The welcome email

Showing the code on screen means the offer works with no flow at all. A flow is
still worth building so people who close the tab keep the code:

Klaviyo → Flows → trigger on the list join (a) or the
`Linktree Discount Signup` metric (b) → send the code.

---

## 4. Wording

Everything a shopper reads lives in `config/site.json` under `copy`. No string
is hard-coded in a component. Change the shipping line, the quiz questions, the
button labels and the success messages there.

`offer.label` is the announcement bar. Keep it to one line — it is sized to fit
a phone and will wrap if you get greedy.

---

## 5. Domain

See `DOMAIN.md` for the live example. In short: add the subdomain in Vercel →
Settings → Domains, then add the CNAME it shows you at the registrar. A
`.vercel.app` URL in a bio looks unfinished and hurts the click-through you
are paying for. On Cloudflare the record must be DNS-only, not proxied.

---

## 6. Before you send traffic

- [ ] Products, prices and images are the real catalogue
- [ ] Collection chips each return products
- [ ] Add to cart → checkout opens on the shop's real checkout
- [ ] The discount actually comes off at checkout, not just on the page
- [ ] A signup appears in the email platform
- [ ] Open it on mobile data, not just desktop — in-app browsers are the real
      audience, and a bot-protection challenge on a bio link kills the click
- [ ] UTMs arrive in analytics (`?utm_source=instagram&utm_medium=bio`)

---

## Checking a discount yourself

Shopify will tell you directly, no admin login needed:

```bash
curl -s -X POST "https://<shop-domain>/api/2025-01/graphql.json" \
  -H "Content-Type: application/json" \
  --data '{"query":"mutation{cartCreate(input:{lines:[{merchandiseId:\"gid://shopify/ProductVariant/VARIANT_ID\",quantity:1}],discountCodes:[\"YOURCODE\"]}){cart{cost{subtotalAmount{amount}totalAmount{amount}}discountCodes{code applicable}}}}"}'
```

`"applicable": true` and a total below the subtotal means it is live. This
creates nothing and reserves no stock.
