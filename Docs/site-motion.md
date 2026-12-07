# AAAK:CINEMATIC-MOTION

OWNER|assets/studio.js+assets/studio.css|index.html/.hero+dialog.
INPUT|previous/next+focused-arrow-keys->selectGame->preload-scene->crossfade|Steam-CTA+label+counter+trailer-source-follow-selection.
LOOP|one-muted-inline-reel|10s-key-art-on-entry/6s-after-manual-change->Steam-microtrailer->key-art|no-auto-game-change.
SUSPEND|IntersectionObserver/offscreen+document.hidden+open-dialog->pause-and-cancel-timer|motion-control:toggle|reduced-motion+saveData:static-default.
FALLBACK|no-JS:Safari-TV-key-art+poster-Steam-links+navigation+contact|no-video:retain-panorama|BERG:art-only.
DIALOG|native-focus+Escape+backdrop+close|local-video-volume-and-mute-memory|close->pause+destroy-HLS+release-video-source.
QA|check-desktop+mobile-crops+keyboard+reduced-motion+offscreen-pause+dialog-cleanup.
