const DISCORD_CONSENT_KEY = "zb-discord-preview-consent";

function getDiscordStoredConsent() {
  try {
    return window.localStorage.getItem(DISCORD_CONSENT_KEY);
  } catch (error) {
    return null;
  }
}

function setDiscordStoredConsent(value) {
  try {
    if (value == null) {
      window.localStorage.removeItem(DISCORD_CONSENT_KEY);
      return;
    }

    window.localStorage.setItem(DISCORD_CONSENT_KEY, value);
  } catch (error) {
    // Ignore storage failures and continue without persistence.
  }
}

function setDiscordStatus(message) {
  const statusNote = document.getElementById("discord-status-note");
  if (statusNote) {
    statusNote.textContent = message;
  }
}

function setDiscordPreviewState(isEnabled) {
  const consentPanel = document.getElementById("discord-consent-panel");
  const preview = document.getElementById("discord-preview");
  const resetButton = document.getElementById("discord-reset-consent");

  if (consentPanel) {
    consentPanel.hidden = isEnabled;
  }

  if (preview) {
    preview.hidden = !isEnabled;
  }

  if (resetButton) {
    resetButton.hidden = !isEnabled;
  }
}

function formatDiscordCount(value) {
  if (value == null || value === "") {
    return "Unavailable";
  }

  const number = Number(value);
  if (Number.isFinite(number)) {
    return number.toLocaleString("en-US");
  }

  return String(value);
}

function updateDiscordSnapshot(snapshot) {
  const memberCount = document.getElementById("discord-members");
  const onlineCount = document.getElementById("discord-online");
  const guildName = document.getElementById("discord-community-title");
  const description = document.getElementById("discord-description");
  const icon = document.getElementById("discord-icon");
  const tags = document.getElementById("discord-tags");

  if (memberCount && snapshot.memberCount != null) {
    memberCount.textContent = formatDiscordCount(snapshot.memberCount);
  }

  if (onlineCount && snapshot.onlineCount != null) {
    onlineCount.textContent = formatDiscordCount(snapshot.onlineCount);
  }

  if (guildName && snapshot.name) {
    guildName.textContent = snapshot.name;
  }

  if (description && snapshot.description) {
    description.textContent = snapshot.description;
  }

  if (icon && snapshot.iconUrl) {
    icon.src = snapshot.iconUrl;
  }

  if (tags && Array.isArray(snapshot.tags) && snapshot.tags.length) {
    tags.innerHTML = "";
    snapshot.tags.forEach(function (tag) {
      const pill = document.createElement("span");
      pill.className = "pill discord-pill";
      pill.textContent = tag;
      tags.appendChild(pill);
    });
  }
}

function initializeDiscordWidget() {
  const discordSection = document.getElementById("discord");
  if (!discordSection) {
    return;
  }

  const inviteCode = discordSection.dataset.discordInvite;
  const icon = document.getElementById("discord-icon");
  const memberCount = document.getElementById("discord-members");
  const onlineCount = document.getElementById("discord-online");
  const acceptButton = document.getElementById("discord-consent-accept");
  const declineButton = document.getElementById("discord-consent-decline");
  const resetButton = document.getElementById("discord-reset-consent");
  const fallbackSnapshot = {
    name: document.getElementById("discord-community-title") ? document.getElementById("discord-community-title").textContent : "",
    description: document.getElementById("discord-description") ? document.getElementById("discord-description").textContent : "",
    memberCount: memberCount ? memberCount.textContent.trim() : "...",
    onlineCount: onlineCount ? onlineCount.textContent.trim() : "...",
    iconUrl: icon ? icon.dataset.iconUrl : "",
    tags: Array.from(document.querySelectorAll("#discord-tags .discord-pill")).map(function (item) {
      return item.textContent;
    })
  };

  function blockDiscordPreview(message) {
    setDiscordPreviewState(false);
    setDiscordStatus(message || "Discord preview is blocked until you choose to load Discord content.");
  }

  function loadDiscordPreview() {
    updateDiscordSnapshot(fallbackSnapshot);
    setDiscordPreviewState(true);

    if (!inviteCode) {
      updateDiscordSnapshot({
        name: fallbackSnapshot.name,
        description: fallbackSnapshot.description,
        memberCount: "Unavailable",
        onlineCount: "Unavailable",
        iconUrl: fallbackSnapshot.iconUrl,
        tags: fallbackSnapshot.tags
      });
      setDiscordStatus("Discord preview is unavailable because no invite code is configured.");
      return;
    }

    if (discordSection.dataset.discordLoaded === "true") {
      setDiscordStatus("Live public invite snapshot from Discord.");
      return;
    }

    if (discordSection.dataset.discordLoaded === "pending") {
      setDiscordStatus("Loading public Discord preview from Discord...");
      return;
    }

    discordSection.dataset.discordLoaded = "pending";
    setDiscordStatus("Loading public Discord preview from Discord...");

    fetch("https://discord.com/api/v10/invites/" + inviteCode + "?with_counts=true")
      .then(function (response) {
        if (!response.ok) {
          throw new Error("Discord invite request failed.");
        }

        return response.json();
      })
      .then(function (payload) {
        const guild = payload.guild || {};
        const profile = payload.profile || {};
        const traits = Array.isArray(profile.traits)
          ? profile.traits.map(function (item) { return item.label; }).filter(Boolean)
          : [];
        const liveMemberCount = payload.approximate_member_count != null
          ? payload.approximate_member_count
          : profile.member_count != null
            ? profile.member_count
            : "Unavailable";
        const liveOnlineCount = payload.approximate_presence_count != null
          ? payload.approximate_presence_count
          : profile.online_count != null
            ? profile.online_count
            : "Unavailable";
        const iconUrl = guild.id && guild.icon
          ? "https://cdn.discordapp.com/icons/" + guild.id + "/" + guild.icon + ".png?size=256"
          : fallbackSnapshot.iconUrl;

        updateDiscordSnapshot({
          name: profile.name || guild.name || fallbackSnapshot.name,
          description: profile.description || guild.description || fallbackSnapshot.description,
          memberCount: liveMemberCount,
          onlineCount: liveOnlineCount,
          iconUrl: iconUrl,
          tags: traits.length ? traits : fallbackSnapshot.tags
        });

        discordSection.dataset.discordLoaded = "true";
        setDiscordStatus("Live public invite snapshot from Discord.");
      })
      .catch(function () {
        discordSection.dataset.discordLoaded = "fallback";
        updateDiscordSnapshot({
          name: fallbackSnapshot.name,
          description: fallbackSnapshot.description,
          memberCount: "Unavailable",
          onlineCount: "Unavailable",
          iconUrl: fallbackSnapshot.iconUrl,
          tags: fallbackSnapshot.tags
        });
        setDiscordStatus("Discord preview could not load live community counts right now.");
      });
  }

  if (acceptButton) {
    acceptButton.addEventListener("click", function () {
      setDiscordStoredConsent("accepted");
      loadDiscordPreview();
    });
  }

  if (declineButton) {
    declineButton.addEventListener("click", function () {
      setDiscordStoredConsent("rejected");
      blockDiscordPreview("Discord preview stays blocked on this device until you choose to load it.");
    });
  }

  if (resetButton) {
    resetButton.addEventListener("click", function () {
      setDiscordStoredConsent("rejected");
      blockDiscordPreview("Discord preview stays blocked on this device until you choose to load it.");
    });
  }

  if (getDiscordStoredConsent() === "accepted") {
    loadDiscordPreview();
    return;
  }

  blockDiscordPreview();
}

function initializeContactForm() {
  const contactForm = document.getElementById("contact-form");
  if (!contactForm) {
    return;
  }

  const startedAtField = document.getElementById("form-started-at");
  const statusNote = document.getElementById("form-status");
  const messageField = contactForm.querySelector('textarea[name="message"]');
  const submitButton = contactForm.querySelector('button[type="submit"]');
  const verification = document.getElementById("contact-verification");
  const successUrl = new URL(
    contactForm.dataset.successUrl || "contact-success.html",
    window.location.href
  ).href;

  if (!startedAtField || !statusNote || !messageField || !submitButton || !verification) {
    console.error("Contact form initialization failed: missing form controls.");
    return;
  }

  startedAtField.value = String(Date.now());
  const defaultNote = "Protected by Cloudflare Turnstile. Messages are processed by Formspree.";
  const pendingNote = "Please complete the security check before sending.";
  const failedNote = "The security check couldn't load. Try again or email us directly.";
  let widgetId;
  let loading = false;
  statusNote.textContent = defaultNote;
  submitButton.disabled = false;

  function verificationFailed() {
    statusNote.textContent = failedNote;
  }

  function loadVerification() {
    if (!loading && widgetId === undefined) {
      loading = true;
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.onerror = function () {
        loading = false;
        script.remove();
        verificationFailed();
      };
      script.onload = function () {
        verification.hidden = false;
        try {
          widgetId = window.turnstile.render(verification, {
            sitekey: verification.dataset.sitekey,
            theme: "dark",
            size: verification.clientWidth < 300 ? "compact" : "flexible",
            callback: function () {
              if ([pendingNote, failedNote].includes(statusNote.textContent)) {
                statusNote.textContent = defaultNote;
              }
            },
            "error-callback": verificationFailed,
            "unsupported-callback": verificationFailed
          });
        } catch (error) {
          verificationFailed();
          console.error("Unable to initialize contact verification.", error);
        } finally {
          loading = false;
        }
      };
      document.head.append(script);
    }
  }

  contactForm.addEventListener("focusin", loadVerification);

  contactForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const formAgeMs = Date.now() - Number(startedAtField.value || 0);
    const linkCount = (messageField.value.match(/https?:\/\/|www\./gi) || []).length;

    if (formAgeMs < 4000) {
      statusNote.textContent = "Please wait a few seconds before sending your message.";
      return;
    }

    if (messageField.value.trim().length < 20) {
      statusNote.textContent = "Please add a little more detail so your message can be reviewed properly.";
      return;
    }

    if (linkCount > 2) {
      statusNote.textContent = "Please remove extra links and try again.";
      return;
    }

    if (submitButton.disabled) {
      console.debug("Contact request already in progress.");
      return;
    }

    const data = new FormData(contactForm);
    if (widgetId === undefined || !data.get("cf-turnstile-response")) {
      if (statusNote.textContent !== failedNote) {
        statusNote.textContent = pendingNote;
      }
      loadVerification();
      return;
    }

    submitButton.disabled = true;
    submitButton.setAttribute("aria-busy", "true");
    statusNote.textContent = "Sending your message...";
    let accepted = false;

    try {
      const response = await fetch(contactForm.action, {
        method: "POST",
        body: data,
        headers: {
          Accept: "application/json"
        }
      });

      if (response.ok) {
        accepted = true;
        contactForm.reset();
        startedAtField.value = String(Date.now());
        statusNote.textContent = "Message submitted.";
        window.location.href = successUrl;
        return;
      }

      const payload = await response.json().catch(function () {
        return null;
      });

      if (response.status === 429) {
        statusNote.textContent = "Too many messages were sent in a short time. Please wait a minute and try again.";
        return;
      }

      if (payload && Array.isArray(payload.errors) && payload.errors.length) {
        statusNote.textContent = payload.errors
          .map(function (entry) {
            return entry && entry.message ? entry.message : "The message could not be sent right now.";
          })
          .join(" ");
        return;
      }

      statusNote.textContent = "The message could not be sent right now. Please try again in a moment.";
    } catch (error) {
      statusNote.textContent = "The message could not be sent because of a network error. Please try again.";
    } finally {
      // Turnstile tokens can only be verified once, even if the response was lost.
      submitButton.disabled = false;
      submitButton.removeAttribute("aria-busy");
      if (!accepted) {
        window.turnstile.reset(widgetId);
      }
    }
  });
}

initializeDiscordWidget();
initializeContactForm();
