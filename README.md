# Mississippi News App Website

A premium, mobile-first landing page for the Mississippi News App, designed to drive app downloads and showcase the Mississippi News Group network.

## Project Structure

```
/
├── index.html              # Main landing page
├── styles.css              # Mobile-first styles
├── app.js                  # Carousel & form handling
├── functions/
│   └── api/
│       ├── latest.js       # RSS aggregation endpoint
│       └── contact.js      # Contact form handler
└── README.md
```

## Deployment to Cloudflare Pages

### Prerequisites

- A Cloudflare account (free tier works)
- GitHub or GitLab account
- Git installed locally

### Step 1: Push to Git Repository

```bash
# Initialize git repo (if not already)
git init

# Add all files
git add .

# Commit
git commit -m "Initial commit: Mississippi News App website"

# Add remote (GitHub example)
git remote add origin https://github.com/YOUR_USERNAME/mississippinewsapp.git

# Push
git push -u origin main
```

### Step 2: Connect to Cloudflare Pages

1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Go to **Workers & Pages** → **Create application** → **Pages**
3. Click **Connect to Git**
4. Authorize Cloudflare and select your repository
5. Configure build settings:
   - **Build command**: Leave empty (no build step)
   - **Build output directory**: `/` (root)
6. Click **Save and Deploy**

Cloudflare will automatically deploy on every push to the main branch.

### Step 3: Purchase Domain (mississippinewsapp.com)

1. Go to **Cloudflare Dashboard** → **Domain Registration** → **Register Domains**
2. Search for `mississippinewsapp.com`
3. Complete purchase (pricing varies, typically $10-15/year for .com)
4. Domain is automatically added to your Cloudflare account

### Step 4: Attach Custom Domain

1. Go to **Workers & Pages** → Select your project
2. Click **Custom domains** tab
3. Click **Set up a custom domain**
4. Enter `mississippinewsapp.com`
5. Click **Activate domain**

Cloudflare automatically configures:
- DNS records (CNAME to your Pages project)
- SSL/TLS certificate (issued within minutes)
- HTTPS redirect

### Optional: Add www subdomain

Repeat Step 4 for `www.mississippinewsapp.com` to support both root and www.

## How Caching Works

### RSS Feed Endpoint (`/api/latest`)

Cache headers applied:
```
Cache-Control: public, s-maxage=600, stale-while-revalidate=86400
```

- **s-maxage=600**: Cloudflare caches for 10 minutes
- **stale-while-revalidate=86400**: Serves stale content while refreshing in background for up to 24 hours

This means:
- First request fetches fresh data from all RSS feeds
- Subsequent requests for 10 minutes are served instantly from cache
- After 10 minutes, cached version is served while new data is fetched

### Static Assets

Cloudflare automatically caches static files (HTML, CSS, JS) at the edge. Default TTL is 4 hours.

## Free Tier Limits (Cloudflare Pages)

| Resource | Free Tier Limit |
|----------|-----------------|
| Requests | Unlimited |
| Bandwidth | Unlimited |
| Sites | Unlimited |
| Functions requests | 100,000/day |
| Functions duration | 10ms CPU time average |
| Build minutes | 500/month |

For a news landing page, you'll stay well within these limits.

## Extending the Contact Form

The contact form logs submissions to console (visible in Cloudflare dashboard). To send actual emails:

### Option 1: Cloudflare Email Workers (Free)
```javascript
// In contact.js
await context.env.EMAIL.send({
  to: 'editor@tippahnews.com',
  from: 'noreply@mississippinewsapp.com',
  subject: `Contact: ${name}`,
  text: message
});
```
Requires [Cloudflare Email Routing](https://developers.cloudflare.com/email-routing/) setup.

### Option 2: SendGrid (100 free emails/day)
```javascript
await fetch('https://api.sendgrid.com/v3/mail/send', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${context.env.SENDGRID_API_KEY}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    personalizations: [{ to: [{ email: 'editor@tippahnews.com' }] }],
    from: { email: 'noreply@mississippinewsapp.com' },
    subject: `Contact Form: ${name}`,
    content: [{ type: 'text/plain', value: `From: ${email}\n\n${message}` }]
  })
});
```
Add `SENDGRID_API_KEY` as an environment variable in Pages settings.

## Local Development

For local preview, use Wrangler (Cloudflare's CLI):

```bash
# Install Wrangler
npm install -g wrangler

# Run local dev server
wrangler pages dev .
```

This runs Pages Functions locally at `http://localhost:8788`.

## DNS Configuration (If Not Using Cloudflare Registrar)

If your domain is registered elsewhere, add these DNS records:

| Type | Name | Content |
|------|------|---------|
| CNAME | @ | `your-project.pages.dev` |
| CNAME | www | `your-project.pages.dev` |

Then add the domain in Cloudflare Pages and verify ownership.

## License

© 2025 Mississippi News Group. All rights reserved.
