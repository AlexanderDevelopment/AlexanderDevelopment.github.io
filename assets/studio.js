"use strict";

const find = selector => document.querySelector(selector);
const games = Array.from(document.querySelectorAll(".collection article"), card => ({
  key: card.dataset.key,
  id: card.dataset.steamAppId,
  title: card.querySelector("h3").textContent,
  description: card.querySelector(".synopsis").textContent,
  steam: card.querySelector(".poster").href,
  art: "assets/cinema/" + card.dataset.key + ".webp",
  trailer: card.dataset.hls,
  button: card.querySelector(".details")
}));

const menu = find(".menu");
const nav = find("nav");
function menuOpen(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.addEventListener("click", () => menuOpen(!nav.classList.contains("open")));
document.addEventListener("click", event => {
  if (!menu.contains(event.target)) menuOpen(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    menuOpen(false);
    menu.focus();
  }
});

const hero = find(".hero");
const backdrop = find(".backdrop");
const reel = find(".reel");
const motion = find(".motion");
const watch = find(".watch");
const link = find(".featured");
const counter = find(".counter");
const modal = find("dialog");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let paused = reduced.matches || Boolean(navigator.connection?.saveData);
let visible = true;
let selected = 0;
let timer;
let slide = find(".scene");

function previewUrl(game) {
  return new URL("microtrailer.mp4", game.trailer).href;
}

// Each short muted preview dissolves back into the full-resolution key art.
function schedulePreview(delay = 10000) {
  clearTimeout(timer);
  reel.pause();
  reel.classList.remove("active");
  const game = games[selected];
  motion.hidden = !game.trailer;
  motion.setAttribute("aria-label", paused ? "Play background video" : "Pause background video");
  motion.querySelector("use").setAttribute("href", paused ? "#play" : "#pause");
  hero.classList.toggle("still", paused);
  if (game.trailer && !paused && visible && !document.hidden && !modal.open) {
    timer = setTimeout(() => {
      const url = previewUrl(game);
      if (reel.src !== url) reel.src = url;
      reel.currentTime = 0;
      reel.play().catch(error => {
        if (error.name !== "AbortError" && game === games[selected]) {
          console.warn("Background preview unavailable", game.title, error);
          reel.classList.remove("active");
          motion.hidden = true;
        }
      });
    }, delay);
  }
}
reel.addEventListener("playing", () => {
  if (!paused && !modal.open && visible && !document.hidden) reel.classList.add("active");
});
reel.addEventListener("ended", () => schedulePreview());
motion.addEventListener("click", () => {
  paused = !paused;
  schedulePreview(0);
});
reduced.addEventListener("change", () => {
  paused = reduced.matches;
  schedulePreview();
});
document.addEventListener("visibilitychange", () => schedulePreview());
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  schedulePreview();
}).observe(hero);

function selectGame(index) {
  selected = (index + games.length) % games.length;
  const game = games[selected];
  const image = new Image();
  image.alt = "";
  image.className = "scene";
  image.dataset.key = game.key;
  image.onload = () => {
    if (games[selected] === game) {
      const previous = slide;
      slide = image;
      backdrop.insertBefore(slide, reel);
      requestAnimationFrame(() => {
        image.classList.add("active");
        previous.classList.remove("active");
        setTimeout(() => previous.remove(), 800);
      });
    }
  };
  image.src = game.art;
  link.href = game.steam;
  link.querySelector("strong").textContent = game.title;
  watch.querySelector("b").textContent = game.trailer ? "Watch trailer" : "Game info";
  watch.querySelector("use").setAttribute("href", game.trailer ? "#play" : "#external");
  counter.querySelector("span").textContent = String(selected + 1).padStart(2, "0");
  counter.style.setProperty("--progress", (selected + 1) / games.length * 100 + "%");
  schedulePreview(6000);
}
find(".previous").addEventListener("click", () => selectGame(selected - 1));
find(".next").addEventListener("click", () => selectGame(selected + 1));
hero.addEventListener("keydown", event => {
  if (event.key === "ArrowRight") selectGame(selected + 1);
  if (event.key === "ArrowLeft") selectGame(selected - 1);
});

const screenBox = find(".screen");
const notice = find(".notice");
let player;
let hls;
let library;
let volume = 0.82;
let muted = false;

function loadHls() {
  if (!library) {
    library = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/hls.js@1.6.16/dist/hls.min.js";
      script.onload = () => resolve(window.Hls);
      script.onerror = () => reject(new Error("Could not load hls.js"));
      document.head.append(script);
    });
  }
  return library;
}

function stopFilm() {
  if (player) {
    volume = player.volume;
    muted = player.muted;
    player.pause();
    hls?.destroy();
    hls = null;
    player.removeAttribute("src");
    player.load();
    player = null;
  }
  screenBox.replaceChildren();
}

async function showGame(game) {
  find("#film-title").textContent = game.title;
  find(".film-info p").textContent = game.description;
  find(".film-info a").href = game.steam;
  notice.textContent = "";
  modal.showModal();
  schedulePreview();
  if (game.trailer) {
    const video = document.createElement("video");
    player = video;
    video.controls = true;
    video.playsInline = true;
    video.poster = game.header || game.art;
    video.volume = volume;
    video.muted = muted;
    video.setAttribute("aria-label", game.title + " trailer");
    screenBox.replaceChildren(video);
    const start = () => video.play().catch(error => {
      if (player === video && error.name !== "AbortError") console.info("Use player controls to start", error);
    });
    const fallback = () => {
      if (player === video) {
        hls?.destroy();
        hls = null;
        notice.textContent = "Showing a silent preview. The full trailer is available on Steam.";
        video.onerror = () => { notice.textContent = "Video unavailable. Watch the trailer on Steam."; };
        video.src = previewUrl(game);
        start();
      }
    };
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.onerror = fallback;
      video.src = game.trailer;
      start();
    } else {
      try {
        const Hls = await loadHls();
        if (player === video && Hls.isSupported()) {
          hls = new Hls({ capLevelToPlayerSize: true });
          hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) fallback(); });
          hls.on(Hls.Events.MANIFEST_PARSED, start);
          hls.loadSource(game.trailer);
          hls.attachMedia(video);
        } else {
          fallback();
        }
      } catch (error) {
        console.warn("Full trailer unavailable", error);
        fallback();
      }
    }
  } else {
    const image = new Image();
    image.src = game.art;
    image.alt = game.title;
    screenBox.replaceChildren(image);
  }
}

watch.addEventListener("click", () => showGame(games[selected]));
games.forEach(game => game.button.addEventListener("click", () => showGame(game)));
find(".close").addEventListener("click", () => modal.close());
modal.addEventListener("click", event => {
  if (event.target === modal) modal.close();
});
modal.addEventListener("close", () => {
  stopFilm();
  schedulePreview();
});
document.documentElement.classList.add("enhanced");

fetch("data/steam-games.json").then(response => response.json()).then(({ games: cache }) => {
  for (const game of games) {
    const url = new URL(cache[game.id]?.headerImage || location.href);
    if (url.protocol === "https:" && url.hostname.endsWith(".steamstatic.com") &&
        url.pathname.includes("/apps/" + game.id + "/") && /\.(avif|jpe?g|png|webp)$/i.test(url.pathname)) {
      game.header = url.href;
    }
  }
}).catch(error => console.info("Using local trailer artwork", error));
