# Putting creatorsconnects.com online with Vercel

The domain stays registered at Hostinger. Vercel hosts the website.

## 1. Put the website on Vercel
1. Sign in at https://vercel.com, then open https://vercel.com/drop
2. Drop in `creatorsconnects-website.zip`, choose your team, name the project `creatorsconnects` and press Deploy.
3. Open the address Vercel gives you and click through the pages.

**Plan:** Vercel's terms allow the free Hobby plan only for personal or non-commercial use. A business website needs the Pro plan, listed at US$20 a month for each developer seat, before tax.

**Later updates:** drop the new, unzipped website folder onto the same project in the Vercel dashboard. Using vercel.com/drop again creates a second project.

## 2. Connect creatorsconnects.com
When last checked on 23 December 2026, the domain pointed to Amazon (AWS) nameservers that no longer answer, so nothing on it works yet, email included. If you use AWS for anything on this domain, copy those records first.

1. Hostinger > Domains > creatorsconnects.com > DNS / Nameservers: change to Hostinger's nameservers. This can take up to 24 hours.
2. Vercel > your project > Settings > Domains: add `creatorsconnects.com` and `www.creatorsconnects.com`. Set www to redirect to creatorsconnects.com.
3. Vercel shows one A record and one CNAME record. Add those exact values in Hostinger's DNS records, and remove any other A, AAAA or CNAME record for the same names. Leave MX and TXT records alone, because email uses them.
4. Wait until Vercel marks both as valid. It adds the security certificate (https) itself.

## 3. Turn on email and the forms
Vercel does not provide mailboxes, so connect@creatorsconnects.com has to be created with an email provider, such as Hostinger Email, Google Workspace or Zoho. Add the MX and TXT records that provider gives you in Hostinger's DNS.

Then go to Vercel > your project > Settings > Environment Variables and add:

| Name | Value |
|---|---|
| `SMTP_PASS` | the mailbox password, or an app password if your provider uses them |
| `SMTP_HOST` | your provider's outgoing mail server. Leave out for Hostinger Email (`smtp.hostinger.com`) |
| `SMTP_PORT` | leave out for 465, or use 587 |
| `SMTP_USER` | leave out to use connect@creatorsconnects.com |
| `FORM_TO` | leave out to receive forms at the same mailbox |

Redeploy so the settings take effect, then send a test from the Contact page. Until `SMTP_PASS` is set, the forms tell visitors to email you instead and nothing is saved. Forms arrive only by email. No copy is kept on Vercel.

## TikTok connection test
`/app/tiktok-test` signs in with a TikTok sandbox account and shows its followers, videos and views once. Nothing is saved. TikTok returns people to `/app/social/callback`; both pages use `api/tiktok.js`. It needs two environment variables in Vercel (Production), copied from the sandbox in TikTok for Developers: `TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET`. Redeploy after adding them. Never put them in this repository.

## 4. Verify the domain with TikTok
TikTok for Developers > your app > URL properties > Verify.
- **Domain (recommended):** add the text TikTok gives you as a TXT record in Hostinger's DNS, then press Verify.
- **URL prefix:** put TikTok's file next to `index.html`, update the site on Vercel, then verify https://creatorsconnects.com/

Links for the TikTok app page:
- Website: https://creatorsconnects.com/
- Privacy Policy: https://creatorsconnects.com/privacy/
- Terms: https://creatorsconnects.com/terms/
- Data deletion (Meta asks for this): https://creatorsconnects.com/data-deletion/

## 5. Change details later
Edit `src/config.json` (brand name, email, registered company name, address, phone, social links), then run `node build.mjs`. The new site is written to `site/`.
Social links look like: "social": {"Instagram": "https://instagram.com/yourpage"}
