const GA_MEASUREMENT_ID = "G-CEP45LES55";
// The published Google tag also sets an Analytics cookie for this destination.
const GA_LINKED_MEASUREMENT_ID = "G-QFC836M56Q";
const COOKIE_CONSENT_KEY = "fw_cookie_consent_v2";
const CONSENT_MAX_AGE = 180 * 24 * 60 * 60 * 1000;
const ANALYTICS_COOKIE_NAME = /^_ga(?:_([A-Z0-9]+))?$/i;
const analyticsDestinations = new Set([GA_MEASUREMENT_ID, GA_LINKED_MEASUREMENT_ID]);
let analyticsScript;
let analyticsEnabled = false;
let sessionConsent;

function getStoredConsent() {
  if (sessionConsent) {
    return sessionConsent.expiresAt > Date.now() ? sessionConsent.analytics : null;
  }

  try {
    const stored = JSON.parse(window.localStorage.getItem(COOKIE_CONSENT_KEY));
    if (typeof stored?.analytics === "boolean" && Number.isFinite(stored.expiresAt) && stored.expiresAt > Date.now()) {
      return stored.analytics;
    }
    if (stored) {
      window.localStorage.removeItem(COOKIE_CONSENT_KEY);
    }
  } catch (error) {
    return null;
  }

  return null;
}

function saveConsent(analyticsEnabled) {
  const payload = {
    analytics: analyticsEnabled,
    expiresAt: Date.now() + CONSENT_MAX_AGE,
  };

  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(payload));
    sessionConsent = undefined;
  } catch (error) {
    sessionConsent = payload;
  }
}

function loadAnalytics() {
  if (analyticsScript) {
    window.gtag("event", "page_view");
    return;
  }

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() {
    window.dataLayer.push(arguments);
  };

  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  analyticsScript = document.createElement("script");
  analyticsScript.async = true;
  analyticsScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`;
  document.head.appendChild(analyticsScript);
}

function clearAnalyticsCookies(cookieNames) {
  const attributes = `Max-Age=0; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  const host = location.hostname;
  const rootDomain = host.replace(/^www\./, "");
  cookieNames.forEach((name) => {
    document.cookie = `${name}=; ${attributes}`;
    document.cookie = `${name}=; ${attributes}; Domain=${host}`;
    if (rootDomain !== host) {
      document.cookie = `${name}=; ${attributes}; Domain=${rootDomain}`;
    }
  });
}

function applyAnalyticsConsent(enabled) {
  const wasEnabled = analyticsEnabled;
  const cookies = document.cookie
    .split(";")
    .map((cookie) => cookie.trim().split("=")[0])
    .filter((name) => ANALYTICS_COOKIE_NAME.test(name));
  for (const name of cookies) {
    const [, id] = ANALYTICS_COOKIE_NAME.exec(name);
    if (id) {
      analyticsDestinations.add(`G-${id}`);
    }
  }

  // Disable each destination before deleting its cookies, including on an already loaded page.
  for (const id of analyticsDestinations) {
    window[`ga-disable-${id}`] = !enabled;
  }

  analyticsEnabled = enabled;
  revokeAnalyticsButton.hidden = !enabled;
  if (enabled) {
    if (!wasEnabled) {
      loadAnalytics();
    }
  } else {
    clearAnalyticsCookies(cookies);
  }
}

const revokeAnalyticsButton = document.createElement("button");
revokeAnalyticsButton.type = "button";
revokeAnalyticsButton.className = "cookie-btn cookie-revoke";
revokeAnalyticsButton.textContent = "Statistik widerrufen";
revokeAnalyticsButton.hidden = true;
document.body.appendChild(revokeAnalyticsButton);

function setCookieConsent(enabled) {
  saveConsent(enabled);
  applyAnalyticsConsent(enabled);
  document.querySelector(".cookie-banner")?.remove();
}

function renderCookieBanner(trigger) {
  const existingBanner = document.querySelector(".cookie-banner");
  if (existingBanner) {
    if (trigger) {
      existingBanner.focus();
    }
    return;
  }

  const banner = document.createElement("section");
  banner.className = "cookie-banner";
  banner.tabIndex = -1;
  banner.setAttribute("aria-labelledby", "cookie-banner-title");
  banner.innerHTML = `
    <div class="cookie-banner-inner">
      <div>
        <h2 id="cookie-banner-title">Optionale Statistik</h2>
        <p>
          Mit Ihrer Einwilligung zählt Ferienwohnung Hubmann Besuche und erfolgreiche
          Buchungsanfragen mit Google Analytics. Sie können jederzeit „Statistik widerrufen“ wählen.
          <a href="/privacy-policy/#einwilligung">Datenschutzerklärung</a>
        </p>
      </div>
      <div class="cookie-banner-actions">
        <button type="button" class="cookie-btn" data-cookie-decline>${analyticsEnabled ? "Statistik widerrufen" : "Nur notwendige"}</button>
        <button type="button" class="cookie-btn" data-cookie-accept>Statistik erlauben</button>
      </div>
    </div>
  `;

  document.body.appendChild(banner);

  banner.querySelector("[data-cookie-accept]").addEventListener("click", () => {
    setCookieConsent(true);
    (trigger || revokeAnalyticsButton).focus();
  });
  banner.querySelector("[data-cookie-decline]").addEventListener("click", () => {
    setCookieConsent(false);
    trigger?.focus();
  });
  if (trigger) {
    banner.focus();
    banner.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        banner.remove();
        trigger.focus();
      }
    });
  }
}

revokeAnalyticsButton.addEventListener("click", () => {
  setCookieConsent(false);
  const confirmation = document.createElement("span");
  confirmation.className = "cookie-confirmation";
  confirmation.setAttribute("role", "status");
  document.body.appendChild(confirmation);
  requestAnimationFrame(() => {
    confirmation.textContent = "Statistik ist deaktiviert.";
  });
  window.setTimeout(() => confirmation.remove(), 3500);
});

try {
  window.localStorage.removeItem("fw_cookie_consent_v1");
} catch (error) {
  // The old consent is ignored even when browser storage is unavailable.
}

const storedConsent = getStoredConsent();
applyAnalyticsConsent(storedConsent === true);
if (storedConsent === null) {
  renderCookieBanner();
}

function syncAnalyticsConsent() {
  const consent = getStoredConsent();
  if (analyticsEnabled !== (consent === true)) {
    applyAnalyticsConsent(consent === true);
    document.querySelector(".cookie-banner")?.remove();
  }
  if (consent === null) {
    renderCookieBanner();
  }
  return consent;
}

window.addEventListener("storage", (event) => {
  if (event.storageArea === window.localStorage && (event.key === COOKIE_CONSENT_KEY || event.key === null)) {
    if (syncAnalyticsConsent() !== null) {
      document.querySelector(".cookie-banner")?.remove();
    }
  }
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    syncAnalyticsConsent();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && analyticsEnabled) {
    syncAnalyticsConsent();
  }
});

document.querySelectorAll("[data-map-src]").forEach((map) => {
  const toggleButton = map.querySelector("[data-map-toggle]");
  const mapContent = map.querySelector("[data-map-content]");
  toggleButton.hidden = false;

  toggleButton.addEventListener("click", () => {
    const isOpen = !mapContent.hidden;
    if (isOpen) {
      mapContent.replaceChildren();
    } else {
      const frame = document.createElement("iframe");
      frame.className = "map-frame";
      frame.title = map.dataset.mapTitle;
      frame.referrerPolicy = "no-referrer";
      frame.src = map.dataset.mapSrc;
      mapContent.appendChild(frame);
    }
    mapContent.hidden = isOpen;
    toggleButton.setAttribute("aria-expanded", String(!isOpen));
    toggleButton.textContent = isOpen ? "Google Maps laden" : "Google Maps deaktivieren";
  });
});

function setPriceText(id, value) {
  if (typeof value !== "string") {
    return;
  }

  const target = document.getElementById(id);
  if (target) {
    target.textContent = value;
  }
}

async function initDynamicPrices() {
  const isPricesPage =
    window.location.pathname === "/preise/" ||
    window.location.pathname.endsWith("/preise/index.html") ||
    document.getElementById("price-night-2-summer") !== null;

  if (!isPricesPage) {
    return;
  }

  try {
    const response = await fetch("/data/prices.json", { cache: "no-store" });
    if (!response.ok) {
      return;
    }

    const prices = await response.json();

    setPriceText("price-night-2-summer", prices?.nightly?.twoPersons?.summer);
    setPriceText("price-night-2-winter", prices?.nightly?.twoPersons?.winter);
    setPriceText("price-night-extra", prices?.nightly?.extraPerson);

    setPriceText("price-cleaning", prices?.fees?.cleaning);
    setPriceText("price-city-tax", prices?.fees?.cityTax);
    setPriceText("price-dogs", prices?.fees?.dogs);
    setPriceText("price-deposit", prices?.fees?.deposit);
    setPriceText("price-balance", prices?.fees?.balance);

    const updatedTarget = document.querySelector("[data-price-updated]");
    const updatedAt = prices?.updatedAt;
    if (updatedTarget && typeof updatedAt === "string" && updatedAt.trim() !== "") {
      updatedTarget.textContent = `Stand: ${updatedAt}`;
      updatedTarget.classList.remove("is-hidden");
    }
  } catch (error) {
    // Keep static fallback values when JSON loading fails.
  }
}

initDynamicPrices();

document.querySelectorAll("[data-cookie-settings]").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    renderCookieBanner(link);
  });
});

const toggle = document.querySelector(".nav-toggle");
const nav = document.querySelector(".site-nav");
const siteHeader = document.querySelector(".site-header");

if (toggle && nav) {
  toggle.setAttribute("aria-label", "Menü öffnen");
  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    toggle.setAttribute("aria-label", expanded ? "Menü öffnen" : "Menü schließen");
    nav.classList.toggle("is-open", !expanded);
    document.body.classList.toggle("nav-open", !expanded);
  });
}

document.querySelectorAll(".nav-parent").forEach((link) => {
  link.addEventListener("click", (event) => {
    const dropdown = link.parentElement?.querySelector(".nav-dropdown");
    if (window.innerWidth <= 960 && dropdown) {
      event.preventDefault();
      event.stopPropagation();
      dropdown.classList.toggle("is-open");
    }
  });
});

if (siteHeader && document.body.classList.contains("home-page")) {
  const syncHeaderState = () => {
    siteHeader.classList.toggle("is-scrolled", window.scrollY > 48);
  };

  syncHeaderState();
  window.addEventListener("scroll", syncHeaderState, { passive: true });
}

document.querySelectorAll(".site-nav a").forEach((link) => {
  link.addEventListener("click", () => {
    if (link.classList.contains("nav-parent")) {
      return;
    }

    if (toggle && nav && window.innerWidth <= 960) {
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Menü öffnen");
      nav.classList.remove("is-open");
      document.body.classList.remove("nav-open");
    }
  });
});

const statusTarget = document.querySelector("[data-form-status]");

if (statusTarget) {
  const params = new URLSearchParams(window.location.search);
  const status = params.get("status");
  const messages = {
    sent: {
      type: "success",
      text: "Ihre Anfrage wurde erfolgreich gesendet.",
    },
    missing: {
      type: "error",
      text: "Bitte füllen Sie alle Pflichtfelder aus.",
    },
    email: {
      type: "error",
      text: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
    },
    send: {
      type: "error",
      text: "Die Anfrage konnte nicht gesendet werden. Bitte versuchen Sie es erneut.",
    },
    server: {
      type: "error",
      text: "Der Mailserver ist derzeit nicht erreichbar.",
    },
    invalid: {
      type: "error",
      text: "Ungültige Anfrage.",
    },
  };

  if (status && messages[status]) {
    statusTarget.textContent = messages[status].text;
    statusTarget.className = `form-status ${messages[status].type}`;
    statusTarget.classList.remove("is-hidden");

    if (status === "sent" && analyticsEnabled) {
      window.gtag("event", "booking_request_sent", {
        event_category: "contact",
        event_label: "booking_form",
      });
    }
  }
}

const lightboxImages = Array.from(document.querySelectorAll("main img"));

if (lightboxImages.length > 0) {
  const overlay = document.createElement("div");
  overlay.className = "lightbox";
  overlay.innerHTML = `
    <button class="lightbox-close" type="button" aria-label="Bild schließen">×</button>
    <figure class="lightbox-figure">
      <img class="lightbox-image" alt="" />
      <figcaption class="lightbox-caption"></figcaption>
    </figure>
  `;

  const overlayImage = overlay.querySelector(".lightbox-image");
  const overlayCaption = overlay.querySelector(".lightbox-caption");
  const closeButton = overlay.querySelector(".lightbox-close");

  const closeLightbox = () => {
    overlay.classList.remove("is-open");
    document.body.classList.remove("lightbox-open");
    overlayImage.removeAttribute("src");
    overlayImage.removeAttribute("alt");
    overlayCaption.textContent = "";
  };

  lightboxImages.forEach((image) => {
    image.classList.add("is-lightbox-image");
    image.addEventListener("click", () => {
      overlayImage.src = image.currentSrc || image.src;
      overlayImage.alt = image.alt || "";
      overlayCaption.textContent = image.alt || "";
      overlay.classList.add("is-open");
      document.body.classList.add("lightbox-open");
    });
  });

  closeButton?.addEventListener("click", closeLightbox);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
      closeLightbox();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && overlay.classList.contains("is-open")) {
      closeLightbox();
    }
  });

  document.body.appendChild(overlay);
}
