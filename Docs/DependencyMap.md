# AAAK:WEBSITE-DEPENDENCY-MAP

SCOPE|task-reviewed-boundaries/not-a-full-retrospective-audit-of-existing-website.

## lernen-bayern

SYSTEM|LERNEN_BAYERN|ROUTE:/lernen/|OWNER:lernen/index.html+app.mjs+engine.mjs.
EDGE|official-BAMF-PDF+online-Bayern-answer-key->scripts/lernen/catalog-de.json+provenance.json+lernen/assets/*.png.
EDGE|catalog-de.json+translations.tsv->scripts/lernen/build-data.mjs->lernen/questions.json;catalog-de.json/correct-answers+answer-translations.tsv->build-data.mjs->lernen/answer-translations.json.
EDGE|index.html->styles.css+icon.svg+app.mjs;app.mjs->engine.mjs+questions.json+answer-translations.json;question-record.image->local-PNG.
EDGE|app.mjs->scoped-localStorage-session+settings;engine.mjs->pure-queue-contract;validated-saved-state->app-render;DOM-input->queue-transition->save->render.
EDGE|pending-feedback+question-ID+translation-setting->validated-answer-dictionary->German+italic-RU-or-EN-result-lines;queue-empty+pending-dismissed->completion-invitation->exam.html/explicit-start.
EDGE|test.mjs->engine.mjs+catalogue+provenance+PNG-SHA256;README+Docs/README->Docs/lernen.md->this-map.
EDGE|test.mjs->answer-translations.json/exact-correct-answer-binding+310translations-per-language+balanced-emphasis+negation-number-key-spotchecks.
EDGE|catalog-de.json/correct-answer+explanations.tsv+explanation-sources.json->build-data.mjs+explanation-data.mjs->lernen/explanations.json/310bilingual-records+primary-source-registry.
EDGE|app.mjs->explanation-data.mjs/parseExplanations+explanationFor+explanations.json;wrong-pending-feedback+question-ID+translation-setting->validated-explanation-Map->context-block+first-source-link;correct-or-unanswered=>no-context.
EDGE|explanations.test.mjs->explanation-data.mjs+engine.mjs+questions.json+explanations.json/coverage+short-bilingual-content+correct-answer-binding+wrong-only-display+reload-state-preservation+unsafe-data-rejection.
BOUNDARY|existing-homepage+pitch-pages+contact+Supabase-key-claims+separate-Cloudflare-log-portal=>no-new-runtime-edges;shared-hosting-deploy-is-static-repository-publication-only.
LIFETIME|one-tab-module-load/cached-question-Map+DOM-handlers;no-object-discovery-loop/no-external-runtime-translation-request/no-analytics.
QA|node --test scripts/lernen/test.mjs;syntax;desktop+mobile-browser;post-push-public-route+data+asset-HTTP.
SOURCE_BASE|df79e1c029631b22bb1b7c86466ad448a5c9f6f7|SOURCE_COMMIT:4fa15d435d0bae124b15136149ef040d796ab4c1|DATE:2026-10-28.
ACCEPTANCE|11Node-tests-PASS;desktop+390px-mobile-PASS;actual62-question-retry-position-PASS;production-run40758832295-success/HTTP+browser-PASS;completion+singleton-retries-controlled-engine-verified.
FEEDBACK_CHANGE|SOURCE_BASE:b3a4684/direct+reverse-review/app-feedback+load+completion+settings+session-restore+shared-style-consumers+builder+exam-catalogue-consumer;question-catalogue-and-storage-contracts-unchanged;22tests-PASS/full310-course-browser-PASS/311attempts1mistake+translated-feedback+RU-EN-completion-link+retained-exam-history;desktop1200+mobile390-PASS;production-run40781202307-success/HTTP-content-parity+browser-PASS;SOURCE_COMMIT:f0bd41a5420cbf0f36b61e940d1db653734c3670.
CONTEXT_CHANGE|SOURCE_BASE:ff370ca/direct+reverse+transitive-review/feedback+translation-setting+data-load+persisted-pending+completion+shared-CSS-exam-consumer+builder+catalogue-and-answer-dictionaries;new-validated-context-data-and-source-link-edges;no-engine-or-storage-contract-change/no-exam-explanation-import;27tests-PASS+local-RU-EN-wrong-feedback/reload/right-hidden+310completed-progress-and3exam-results-preserved+mobile390-PASS;production-run40950760232-success/HTTP-source-parity+browser-load-PASS;SOURCE_COMMIT:ab581eab999e883624d5fabe63af9bc4de17017e.

## lernen-lid-exam

SYSTEM|LERNEN_LID_EXAM|ROUTE:/lernen/exam.html|OWNER:lernen/exam.html+exam.mjs+exam-engine.mjs+exam.css.
EDGE|lernen/index.html+app.mjs/localized-exam-entry->exam.html.
EDGE|exam.html->styles.css/shared-brand-and-card-primitives+exam.css/scoped-layout+exam.mjs.
EDGE|exam.mjs->exam-engine.mjs+questions.json+existing-local-PNG;exam-engine.mjs->random30general+3Bayern/absolute60min-deadline/LiD15point-threshold.
EDGE|exam.mjs->localStorage/zb-lernen-bayern-exams-v1(current+history);exam.mjs<->zb-lernen-bayern-settings-v1/shared-ui-and-translation-preferences.
EDGE|DOM-answer+navigation->validated-attempt-transition->single-envelope-save->active-render;deadline-or-submit->immutable-result->history+previous-attempt-comparison+review.
EDGE|scripts/lernen/exam.test.mjs->exam-engine.mjs+questions.json;Docs/lernen.md->exam-contract+source-rules+QA.
BOUNDARY|no-runtime-import-of-learning-engine/no-learning-session-key-access/no-learning-queue-mutation;catalogue+original-answer-order+13images-unchanged;existing-homepage+pitch-pages+log-portal-no-new-edges;shared-GitHub-Pages-publication.
LIFETIME|cached-questions+byId-Map/module-DOM-handlers;1s-timer-updates-existing-timer-node/expiry-check-only/no-network-polling;history-render-after-submission-or-navigation;localStorage-not-transactional.
REVIEW_BEFORE|4e33ef4/lernen-index+styles+copy+queue-engine+storage-handlers+data+tests+canonical-docs/direct-and-reverse-consumers-reviewed;no-MemPalace-in-website-repository.
QA_AFTER|20Node-tests-PASS+syntax+desktop-and390px-mobile+complete33-answer-browser-flow+both-translation-languages+none+history-comparison+reload+two-tab-sync+learning-progress-preserved;60min-expiry-engine-controlled-time-only;production-run40778471200-success/HTTP200+source-content-parity+browser-setup-PASS;SOURCE_COMMIT:b17c4cfdafa08901d7b3c55a5f9c79e5478f1055.

## mercy-games

SOURCE|46cfd39|2026-12-07|GitHub-Pages/main|MemPalace:absent.
BRAND|Mercy Games+MG|index+contact-success+dreadway+privacy-policy+epic-privacy-policy+no-more-cows-playtest|lernen/index+exam:footer-only.
EDGE|index->Steam/Dreadway-developer-filter:Mercy%20Games+unchanged-direct-app-links|Discord:same-invite+updated-icon-after-consent|Formspree:same-endpoint+updated-subject->contact-success.
PRESERVE|public-Gmail+existing-privacy-mailbox|BERG-grant-applicant+historical-decks|browser-storage-keys|external-store-listings.
QA|local-headless-Chrome/1440+390+320/8-routes-per-width|mock-Formspree-success+Discord-opt-in|external-requests-blocked/fonts-fallback|27-lernen-tests-PASS.

## cinematic-studio

BASE|eeaa08c|2026-12-07|approved-Cinematic-Studio+supplied-MercyGamesOriginal.png|Pages/main-current-CNAME-retained.
EDGE|index->assets/studio.css+studio.js+cinema/*->5-local-panorama-cover-pairs+brand+fonts|collection->Steam-links+dialog+reel|data/steam-games.json->validated-modal-poster.
EDGE|index->assets/community.js->Discord-consent+Formspree-checks->contact-success|privacy-policy/video-disclosure|five-root-secondary-pages->shared-original-logo.
BOUNDARY|no-DNS-or-backend-change|no-pitch-or-lernen-edit|same-localStorage-consent-and-playtest-contracts.
QA|headless-Chrome/320+390+820+1366+1440+1920|four-live-Steam-trailers+BERG-still|background-start-and-pause+modal-release|mock-Formspree-and-Discord|secondary-route-layout.

## mercy-games-domain

STATUS|2026-12-07|LIVE|mercygames.studio->AlexanderDevelopment/AlexanderDevelopment.github.io/main@c5eee11/Pages-run47934275399-success|owner-verified+keep-TXT.
LEGACY|zweibier-indie.de->AlexanderDevelopment/zweibier-indie-legacy/main@b1cc4ea/Pages-run47934282713-success|separate-public-repository+independent-CNAME|retain-registration+mail-DNS.
DNS|both-apex-A:185.199.108.153,185.199.109.153,185.199.110.153,185.199.111.153|www-CNAME:AlexanderDevelopment.github.io|DNS-only|HTTPS-enforced-both|www+HTTP->HTTPS-apex/301.
REDIRECT|legacy-apex-HTML/200->fixed-new-origin/location.replace(path+query+fragment)|known-routes-noscript-refresh|404-fallback-keeps-path|cross-domain-transition-client-side/no-server-301.
PRESERVE|old-origin/lernen/**+no-more-cows-playtest.html+logo/copied-from-73039d4|sync-future-changes-explicitly|localStorage-per-origin/no-automatic-transfer|no-receipt-in-URL.
QA|live-Chrome/1440+390/home+five-games+logo+Safari-TV-trailer+contact-anchor|seven-old-routes-query+fragment|trainer+exam+claim-page-both-origins|TLS-16-host-IP-checks-PASS|27-local-lernen-tests-PASS.
SERVICES|Supabase/nmc-claim-OPTIONS-both-origins-HTTP540/project-paused-before-and-after-transfer|on-reactivation-check-NMC_ALLOWED_ORIGINS-runtime-override|no-live-claim-or-Formspree-send|external-store-settings-unchanged.

## Contact verification

EDGE|index.html#contact-form->assets/community.js:focusin->challenges.cloudflare.com/turnstile->Formspree/mbdqwpyg:server-verification->contact-success.html|privacy-policy.html|Docs/contact-form.md.

## game-ideas-poll

ROUTE|/ideas/|ENTRY:ideas/index.html|unlisted/noindex|OWNER:Mercy-Games.
EDGE|ideas/index.html->ideas/ideas.css+local-logo+Inter|Google-Forms/public-viewform:iframe+direct-link|privacy-policy.html.
FORM|17-primary-concepts/RU/optional-linear-scales:0..5|anyone-with-link/no-login/no-email|public-results-summary:off.
FLOW|17-Google-Forms-sections/one-existing-rating-question-per-section|native-progress:1..17|next/back+skip-unrated|last-page:submit.
COPY|17-primary-numbered-concepts/source-order|RU:full-original-wording+paragraphs+headings+lists+author-credit-as-present|exclude-internal-scores-and-reviewer-notes|stop-before-grant-pool.
ADMIN|Google-Forms/Responses->private-linked-Google-Sheet|Рейтинг:mean-desc/count-desc/title-asc|real-zero:counted|skip:excluded|unrated:last.
UPDATE|edit-existing-form-in-owner-Drive|new-questions-or-reordering:verify-response-header-mapping+ranking-range|replace-form:update-both-public-viewform-links|keep-admin-URLs-out-of-site.
QA|2026-12-09|production-embed:17-of-17-descriptions-match-source/486-paragraphs-including-177-list-items|six-rating-options-each+last-submit-control|no-test-ballot.
