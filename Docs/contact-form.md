# Contact Form

## Overview

COPY|index.html/#about+meta-description|independent-studio/multiplayer-co-op/no-location|#contact:studio-voice.
NAV|#about/Get-in-touch->#contact-form|header/Contact->#contact|public-email-and-Formspree-endpoint-unchanged.

The homepage contact form in `index.html` submits to the Formspree endpoint `https://formspree.io/f/mbdqwpyg` with JavaScript `fetch`, so visitors stay on `mercygames.studio` until the request is accepted. The contact section also exposes the public contact email `alexander.gamedev34@gmail.com` as a visible `mailto:` link for direct outreach and search indexing.

## Domain email forwarding

MAIL|mercygames.studio|Cloudflare Email Routing/exact-address->verified studio Gmail|inbound only; replies use Gmail's sender address.
OPS|Cloudflare/Compute/Email Service/Email Routing/mercygames.studio/Routing rules|check recipient+destination+Active; catch-all disabled.
DNS|apex MX->route1.mx.cloudflare.net,route2.mx.cloudflare.net,route3.mx.cloudflare.net|direct domain mail is independent of Formspree and the homepage mailto link.

## Private outgoing mail

ENTRY|https://mail.mercygames.studio/ -> Cloudflare Access/Cloudflare login -> mercy-studio-mail|all traffic / Mercy Games mail owner / exact Gmail address; Worker rechecks trusted ctx.access identity.
UI|_mail/compose.html + mail.css|desktop: compact From/To/Subject rows, plain-text editor, send and status in footer|mobile <=42rem: full-width window grows to dynamic viewport; Russian labels.
FLOW|_mail/compose.html -> same-origin POST /send -> owner Outbox -> SMTP2GO email/send|fixed sender alex@mercygames.studio; plain text; replies follow existing MX forwarding.
STATE|SQLite Durable Object retains request ID, outcome and time only; seven-day deduplication (cleanup on use); /status never submits mail. Unknown delivery -> inspect SMTP2GO Activity before composing again.
OPS|run from _mail: node --test worker.test.mjs (Node 22.15+) / wrangler deploy --config wrangler.jsonc|workers.dev and previews off|SMTP2GO_API_KEY via Worker secret only; verify sender with provider; preserve apex mail routing.

## Files

- `index.html` contains the form markup, the public email link, and the Formspree endpoint. `assets/community.js` runs the anti-abuse checks and handles responses.
- `contact-success.html` is the local success page after a completed submission.
- `privacy-policy.html` documents the third-party processing used by the form and must include a plain, clickable email address for privacy and data protection inquiries.

## Abuse Protection

FLOW|#contact-form:focusin->Cloudflare/Turnstile:explicit+managed+dark|compact<300px|FormData:cf-turnstile-response->Formspree:mbdqwpyg/CAPTCHA:Turnstile|Formshield:off.
CONFIG|Mercy Games Contact:mercygames.studio|pre-clearance:off|public-sitekey:index.html|secret:Cloudflare->Formspree/Custom-Key-only|never-commit.
FAIL|missing-token:block+retry|script-blocked:direct-mail|POST-error:keep-fields+reset-single-use-token|2xx:submission-accepted-only|delivery-check:Formspree/inbox+spam->recipient-mailbox.

- Formspree form ID endpoint keeps the form destination separate from the public direct-contact email.
- `_gotcha` honeypot catches simple bots.
- The homepage script rejects submissions sent in under 4 seconds.
- Messages shorter than 20 characters are blocked.
- Messages with more than 2 links are blocked.
- The submit button is locked while the request is in flight to reduce duplicate sends.

## Changing Provider

If the form provider changes again, update the endpoint in `index.html` and AJAX handling in `assets/community.js`, adjust the legal wording in `privacy-policy.html`, and keep this note in sync.
