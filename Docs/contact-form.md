# Contact Form

## Overview

COPY|index.html/#about+meta-description|independent-studio/multiplayer-co-op/no-location|#contact:studio-voice.
NAV|#about/Get-in-touch->#contact-form|header/Contact->#contact|public-email-and-Formspree-endpoint-unchanged.

The homepage contact form in `index.html` submits to the Formspree endpoint `https://formspree.io/f/mbdqwpyg` with JavaScript `fetch`, so visitors stay on `mercygames.studio` until the request is accepted. The contact section also exposes the public contact email `alexander.gamedev34@gmail.com` as a visible `mailto:` link for direct outreach and search indexing.

## Domain email forwarding

MAIL|mercygames.studio|Cloudflare Email Routing/exact-address->verified studio Gmail|inbound only; replies use Gmail's sender address.
OPS|Cloudflare/Compute/Email Service/Email Routing/mercygames.studio/Routing rules|check recipient+destination+Active; catch-all disabled.
DNS|apex MX->route1.mx.cloudflare.net,route2.mx.cloudflare.net,route3.mx.cloudflare.net|direct domain mail is independent of Formspree and the homepage mailto link.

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
