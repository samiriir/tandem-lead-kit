# Tandem Lead Kit

A small, dependency-free Node.js landing-page starter for independent businesses. It includes an accessible responsive layout, English / Russian / Uzbek copy, and a server-side Telegram enquiry integration. No client names, private customer sites or credentials are included.

## Try locally

Requires Node.js 22+.

```sh
npm test
npm start
```

Open http://localhost:3000. By default the form is in **demo mode**: it validates the request and returns an explicit demo confirmation, with no outgoing Telegram request. Use fictional details only.

## Connect your own Telegram bot

1. Create a bot with Telegram's verified @BotFather. Start a conversation with your new bot, or add it to a group you control.
2. Obtain the destination chat ID using Telegram's documented Bot API `getUpdates` in a private environment. Never share or paste your token into a public URL, issue or client code.
3. Copy `.env.example` to `.env`. Set `DEMO_MODE=false`, the bot token, the numeric chat ID, and `PUBLIC_ORIGIN` to your exact site origin (scheme + hostname + optional port, no trailing slash). Restart.
4. Deploy on a Node-compatible host behind HTTPS. Send a fictional test request and verify it reaches the intended chat.

The server sends plain text, never logs request data or the bot token, bounds input size, validates consent, checks origin and rate-limits by socket IP. The rate limit is intentionally in memory; a reverse proxy shares a socket IP across visitors. For production behind a trusted proxy, implement a trusted-proxy-aware limiter or enforce limits at the proxy. Use a private chat for leads and publish a privacy notice tailored to the deployment. This starter has no database, authentication or booking confirmation; an enquiry is not a confirmed appointment. Bot delivery is subject to Telegram availability and limits.

## Customize

- `public/index.html`: sections and form; do not remove the consent field.
- `public/style.css`: colors, spacing, responsive layout.
- `public/app.js`: EN, RU, UZ translations and submission UI.
- `server.js`: validation, limits and Telegram integration.
- `test/server.test.js`: automated HTTP and mocked Telegram tests.

## Contributions

See [CONTRIBUTING.md](CONTRIBUTING.md). This is the initial release; feedback on accessibility, localization and safe deployment is welcome. For a security issue, see [SECURITY.md](SECURITY.md). Licensed under [MIT](LICENSE). Telegram is an external third-party service; the template is not affiliated with it.
