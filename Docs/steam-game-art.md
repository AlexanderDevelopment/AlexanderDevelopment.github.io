# AAAK:STEAM-GAME-ART

OWNER|index.html/.collection/article[data-key][data-steam-app-id]|order=hero-cycle|Safari-TV/5118500-first+Dreadway/3215820+Open-Up-Sir/4454760+No-More-Cows/4635170+BERG/4793270.
ART|assets/cinema/{key}.webp=library-hero|{key}-cover.webp=600x900-capsule|original-local-studio-Steam-assets/WebP-encoding|hero-first-paint-independent-of-CDN.
CACHE|node scripts/update-steam-game-art.mjs->data/steam-games.json|Steam-appdetails/basic-header_image->assets/studio.js/validated-trailer-poster|maintain-JSON-IDs+fallbackAppIds-together.
TRAILER|article/data-hls=Steam-appdetails.movies[].hls_h264|same-directory/microtrailer.mp4=muted-hero-and-silent-fallback|BERG:no-data-hls->art+synopsis+Steam.
PLAYBACK|native-HLS-when-supported|otherwise-lazy-jsDelivr/hls.js@1.6.16|controls+audio-in-dialog|silent-preview-on-failure+Steam-link-always-present.
UPDATE|check-200+playback-for-both-manifest-and-MP4|refresh-local-cover-and-panorama-separately|test-keyboard-and-narrow-screen|see-site-motion.md.
