# Putting the Modul site live on Vercel, with working forms

The `web` folder is the whole website. Its `api` folder holds small server functions:

- `api/enquiry.js` emails the enquiry form.
- `api/layout.js` emails Design your stand requests.
- `api/admin/…` serves the admin page.

`admin.html` is the admin page. It isn't linked from the site and isn't indexed by search engines.

You need four things:
- a Vercel project;
- an app password for the info@modul-labs.com mailbox;
- a free Upstash Redis store, which holds the admin settings;
- an admin password.

## 1. Create the Vercel project

1. In Vercel, choose **Add New → Project**. Import the repository, or deploy the folder with the Vercel CLI by running `vercel` inside `web`.
2. Set the **Root Directory** to `web`.
3. Leave **Framework Preset** as *Other*. There's no build command, and the output directory is the folder itself.

## 2. Get a Gmail app password for info@modul-labs.com

Mail for modul-labs.com runs on Google Workspace, so the site sends through Gmail as info@modul-labs.com.

1. Sign in to the Google account for **info@modul-labs.com**.
2. Turn on **2-Step Verification**, under Google Account → Security.
3. Go to **Google Account → Security → App passwords**. Create one called "Modul website" and copy the 16 characters.
   - If App passwords isn't listed, a Workspace admin needs to allow 2-Step Verification for the account. They do this in admin.google.com → Security → Authentication → 2-Step Verification.

If you later change the mailbox's password, the app password stops working. Make a new one and update it in Vercel.

## 3. Add the settings in Vercel

Go to **Project → Settings → Environment Variables** and add these for Production (and Preview, if you want previews to send):

| Name | Value |
|---|---|
| `GMAIL_USER` | `info@modul-labs.com` |
| `GMAIL_APP_PASSWORD` | the 16-character app password |
| `ADMIN_PASSWORD` | a long password for the admin page. Changing it later signs everyone out. |
| `MAIL_TO` *(optional)* | where forms go before anyone saves settings. Defaults to info@modul-labs.com. |

## 4. Connect storage, for the admin page's settings

1. Go to **Project → Storage → Create Database → Upstash for Redis**. The free plan is plenty.
2. Connect it to this project. Vercel adds the `KV_REST_API_URL` and `KV_REST_API_TOKEN` variables itself.

Until storage is connected, the forms still send to info@modul-labs.com, but changes on the admin page can't be saved. The admin page says so.

## 5. Redeploy, then set it up

1. Redeploy, under Deployments → ⋯ → Redeploy, so the new variables take effect.
2. Open **https://your-site/admin.html** and sign in with `ADMIN_PASSWORD`.
3. For each form, set:
   - who gets it, with CC and BCC if needed;
   - the subject line;
   - whether the person gets an automatic reply.

   Then **Save changes**.
4. Press **Send a test email** on each form and check that it arrives. Check spam the first time.
5. Send a real enquiry from the home page, and a layout from Design your stand. Both appear under **Recent sends**.

## 6. The domain, and keeping emails out of spam

- Under **Project → Settings → Domains**, add `modul-labs.com` and `www.modul-labs.com`, then follow Vercel's DNS instructions.
- **Add an SPF record.** modul-labs.com doesn't have one yet, and without it mail from info@ is more likely to be marked as spam. In the domain's DNS, add a TXT record on `@` with the value `v=spf1 include:_spf.google.com ~all`.
- **Turn on DKIM** in Google Admin (Apps → Google Workspace → Gmail → Authenticate email). Add the TXT record it gives you, then press Start authentication.

## How it behaves

- **Who gets what:**
  - The studio's copy of each enquiry has the visitor as its *reply-to*, so pressing Reply answers them directly.
  - Layout requests come with a picture of the layout (shown in the email), the artwork they uploaded, and a `modul-layout.json` file listing the parts.
  - Artwork that's too big to send (over Vercel's 4.5 MB limit) is listed in the email instead of attached.
- **Auto-replies** are off by default. When they're on, the reply includes only the person's first name, so nobody can use the form to send their own text to someone else's address.
- **Spam protection:**
  - a hidden field that bots fill in;
  - a check for forms sent faster than a person could fill them in;
  - at most 6 sends per 10 minutes from one address.
- **Admin sign-in:**
  - Five wrong passwords from one place lock sign-in for 15 minutes.
  - A sign-in lasts 12 hours.
- **The send log:** **Recent sends** keeps the last 100: time, form, name, email and whether it worked. The messages themselves are only in the inbox.

## Trying it locally

You'll need Node 20 or newer.

```bash
cd web
npm install
npm test
npm run dev
```

- `npm test` runs 21 tests against a fake mailer and storage.
- `npm run dev` serves the site at http://127.0.0.1:5182. Settings are kept in memory and emails are captured, not sent; view them at /__dev/sent. The admin password is `modul-dev`.

The published Claude artifact preview has no server behind it. Forms there say they can't send and point to info@modul-labs.com.
