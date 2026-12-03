/**
 * Kumar Aquariums & Pet Care — Customer Portal & Interactive Behaviors (ES Module)
 * Firebase Auth gate, Pet Detail & Transaction Checkout, Clinic Payment,
 * My Transactions drawer (localStorage keyed by user.uid), and Supplies Cart.
 */

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { auth, isFirebaseConfigured } from "./firebase-config.js";

/* ==========================================================================
   Centralized Shop Configuration
   Update any contact details below to update all pages & receipts automatically.
   ========================================================================== */
export const SHOP_CONFIG = {
  name: "Kumar Aquariums",
  tagline: "Est. 1999 • Brodipet, Guntur",
  addressLine: "6/14 St, beside DCB Bank, Opp. Mahalaxmi Mini Function Hall, Main Road, Brodipet, Guntur, Andhra Pradesh 522002",
  addressHtml: "6/14 St, beside DCB Bank, Opp. Mahalaxmi Mini Function Hall, Main Road<br>Brodipet, Guntur, Andhra Pradesh 522002",
  phonePrimary: "099635 44000",
  phonePrimaryHref: "tel:+919963544000",
  phoneSecondary: "099515 44000",
  phoneSecondaryHref: "tel:+919951544000",
  email: "care@kumaraquariumsguntur.in",
  emailHref: "mailto:care@kumaraquariumsguntur.in",
  whatsappNumber: "919963544000",
  whatsappMessage: "Hello Kumar Aquariums (Brodipet, Guntur)! I would like to inquire about fish, birds, tanks, or food.",
  reservationDepositINR: 500
};

const CART_STORAGE_KEY = "pawsCare_supplyCart_v1";
const PENDING_ITEM_KEY = "pendingItemId";
const PENDING_RETURN_URL_KEY = "pendingReturnUrl";
const PENDING_CUSTOM_TANK_KEY = "pendingCustomTank";

let currentUser = null;
let authResolved = false;
let activeCheckoutPet = null;
let latestReceiptRecord = null;
let openPetModalFn = null;
let openCustomTankModalFn = null;

document.addEventListener("DOMContentLoaded", () => {
  applyShopConfig();
  initImageFallbacks();
  initMobileMenu();
  setMinDateInputs();
  initScrollRevealAnimations();
  initLiveStoreHours();
  initHorizontalRowScrollers();
  initHeaderSearch();
  initItemsPageFiltering();
  initPetCatalogFiltering();
  initStoreTabsAndSupplies();
  initPetCheckoutModal();
  initAquariumEstimator();
  initLoginPage();
  initTransactionsDrawer();
  initAuthListener();
});

/* ==========================================================================
   1. Hydrate Shop Configuration Across DOM
   ========================================================================== */
function applyShopConfig() {
  document.querySelectorAll('[data-shop="name"]').forEach((el) => {
    el.textContent = SHOP_CONFIG.name;
  });
  document.querySelectorAll('[data-shop="tagline"]').forEach((el) => {
    el.textContent = SHOP_CONFIG.tagline;
  });
  document.querySelectorAll('[data-shop="addressLine"]').forEach((el) => {
    el.textContent = SHOP_CONFIG.addressLine;
  });
  document.querySelectorAll('[data-shop="addressHtml"]').forEach((el) => {
    el.innerHTML = SHOP_CONFIG.addressHtml;
  });
  document.querySelectorAll('[data-shop="phonePrimaryLink"]').forEach((el) => {
    el.textContent = SHOP_CONFIG.phonePrimary;
    el.setAttribute("href", SHOP_CONFIG.phonePrimaryHref);
  });
  document.querySelectorAll('[data-shop="phoneSecondary"]').forEach((el) => {
    el.textContent = SHOP_CONFIG.phoneSecondary;
  });
  document.querySelectorAll('[data-shop="phoneSecondaryLink"]').forEach((el) => {
    el.textContent = el.textContent.includes("Emergency")
      ? `Emergency: ${SHOP_CONFIG.phoneSecondary}`
      : SHOP_CONFIG.phoneSecondary;
    el.setAttribute("href", SHOP_CONFIG.phoneSecondaryHref);
  });
  document.querySelectorAll('[data-shop="emailLink"]').forEach((el) => {
    el.textContent = SHOP_CONFIG.email;
    el.setAttribute("href", SHOP_CONFIG.emailHref);
  });
  document.querySelectorAll('[data-shop="whatsappLink"]').forEach((el) => {
    const encoded = encodeURIComponent(SHOP_CONFIG.whatsappMessage);
    el.setAttribute("href", `https://wa.me/${SHOP_CONFIG.whatsappNumber}?text=${encoded}`);
  });
}


/* ==========================================================================
   2. Firebase Auth State & Navbar Synchronization
   ========================================================================== */
function initAuthListener() {
  const logoutButtons = [
    document.getElementById("logoutBtn"),
    document.getElementById("mobileLogoutBtn"),
    document.getElementById("cardLogoutBtn")
  ].filter(Boolean);

  logoutButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await signOut(auth);
      } catch {
        // Ignore signOut errors if keys not yet configured
      }
    });
  });

  onAuthStateChanged(auth, (user) => {
    currentUser = user || null;
    authResolved = true;
    updateAuthUI(currentUser);
    renderTransactionsDrawer();
    handlePendingPetAutoOpen();
  });
}


function updateAuthUI(user) {
  const loggedOutNav = document.getElementById("authLoggedOutNav");
  const loggedInNav = document.getElementById("authLoggedInNav");
  const navUserName = document.getElementById("navUserName");

  const mobileLoggedOut = document.getElementById("mobileLoggedOutNav");
  const mobileLoggedIn = document.getElementById("mobileLoggedInNav");
  const mobileUserName = document.getElementById("mobileUserName");

  const displayLabel = user ? (user.displayName || user.email || "Customer") : "Customer";

  if (loggedOutNav) loggedOutNav.hidden = Boolean(user);
  if (loggedInNav) loggedInNav.hidden = !user;
  if (navUserName) navUserName.textContent = displayLabel;

  if (mobileLoggedOut) mobileLoggedOut.hidden = Boolean(user);
  if (mobileLoggedIn) mobileLoggedIn.hidden = !user;
  if (mobileUserName) mobileUserName.textContent = displayLabel;

  // Sync login.html signed-in state
  const authFormsWrap = document.getElementById("authFormsWrap");
  const signedInCard = document.getElementById("alreadySignedInCard");
  const signedInName = document.getElementById("signedInCardName");
  const signedInEmail = document.getElementById("signedInCardEmail");

  if (authFormsWrap && signedInCard) {
    if (user) {
      const pendingId = sessionStorage.getItem(PENDING_ITEM_KEY);
      if (pendingId) {
        const returnPage = sessionStorage.getItem(PENDING_RETURN_URL_KEY) || "index.html";
        window.location.href = `${returnPage}?pet=${encodeURIComponent(pendingId)}`;
        return;
      }
      authFormsWrap.hidden = true;
      signedInCard.hidden = false;
      if (signedInName) signedInName.textContent = displayLabel;
      if (signedInEmail) signedInEmail.textContent = user.email || "";
    } else {
      authFormsWrap.hidden = false;
      signedInCard.hidden = true;
    }
  }
}

/* ==========================================================================
   3. Login & Registration Page (login.html)
   ========================================================================== */
function initLoginPage() {
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  if (!loginForm || !registerForm) return;

  const setupBanner = document.getElementById("firebaseSetupBanner");
  if (setupBanner && !isFirebaseConfigured()) {
    setupBanner.hidden = false;
  }

  const pendingId = sessionStorage.getItem(PENDING_ITEM_KEY);
  const pendingNotice = document.getElementById("pendingPetNotice");
  const pendingLabel = document.getElementById("pendingPetLabel");
  if (pendingId && pendingNotice) {
    pendingNotice.hidden = false;
    if (pendingLabel) {
      pendingLabel.textContent = pendingId.charAt(0).toUpperCase() + pendingId.slice(1);
    }
  }

  const tabLogin = document.getElementById("tabLogin");
  const tabRegister = document.getElementById("tabRegister");
  const loginPanel = document.getElementById("loginPanel");
  const registerPanel = document.getElementById("registerPanel");
  const authFeedback = document.getElementById("authFeedback");

  const showAuthFeedback = (message, type = "error") => {
    if (!authFeedback) return;
    authFeedback.textContent = message;
    authFeedback.className = `auth-alert auth-alert-${type}`;
    authFeedback.hidden = false;
  };

  const clearAuthFeedback = () => {
    if (authFeedback) authFeedback.hidden = true;
  };

  const switchAuthTab = (isRegister) => {
    clearAuthFeedback();
    tabLogin.classList.toggle("active", !isRegister);
    tabLogin.setAttribute("aria-selected", String(!isRegister));
    loginPanel.hidden = isRegister;

    tabRegister.classList.toggle("active", isRegister);
    tabRegister.setAttribute("aria-selected", String(isRegister));
    registerPanel.hidden = !isRegister;
  };

  if (tabLogin && tabRegister) {
    tabLogin.addEventListener("click", () => switchAuthTab(false));
    tabRegister.addEventListener("click", () => switchAuthTab(true));
  }

  const redirectAfterAuth = () => {
    const savedItemId = sessionStorage.getItem(PENDING_ITEM_KEY);
    if (savedItemId) {
      const returnPage = sessionStorage.getItem(PENDING_RETURN_URL_KEY) || "index.html";
      window.location.href = `${returnPage}?pet=${encodeURIComponent(savedItemId)}`;
    } else {
      window.location.href = "index.html";
    }
  };

  // Email/Password Login
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthFeedback();

    const rules = [
      { id: "loginEmail", errId: "loginEmailError", check: isValidEmail, msg: "Please enter a valid email address." },
      { id: "loginPassword", errId: "loginPasswordError", check: (v) => v.length >= 6, msg: "Password must be at least 6 characters." }
    ];
    if (!validateRules(rules)) return;

    if (!isFirebaseConfigured()) {
      showAuthFeedback("Firebase is not configured yet. Please add your Firebase Console keys in firebase-config.js.", "warning");
      return;
    }

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    const submitBtn = document.getElementById("loginSubmitBtn");

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = "Signing In...";
      await signInWithEmailAndPassword(auth, email, password);
      redirectAfterAuth();
    } catch (error) {
      showAuthFeedback(mapFirebaseError(error), "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In";
    }
  });

  // Create Account
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthFeedback();

    const rules = [
      { id: "regName", errId: "regNameError", check: (v) => v.trim().length >= 2, msg: "Please enter your full name." },
      { id: "regEmail", errId: "regEmailError", check: isValidEmail, msg: "Please enter a valid email address." },
      { id: "regPassword", errId: "regPasswordError", check: (v) => v.length >= 6, msg: "Password must be at least 6 characters." }
    ];
    if (!validateRules(rules)) return;

    if (!isFirebaseConfigured()) {
      showAuthFeedback("Firebase is not configured yet. Please add your Firebase Console keys in firebase-config.js.", "warning");
      return;
    }

    const fullName = document.getElementById("regName").value.trim();
    const email = document.getElementById("regEmail").value.trim();
    const password = document.getElementById("regPassword").value;
    const submitBtn = document.getElementById("registerSubmitBtn");

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating Account...";
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (cred.user) {
        await updateProfile(cred.user, { displayName: fullName });
      }
      redirectAfterAuth();
    } catch (error) {
      showAuthFeedback(mapFirebaseError(error), "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Create Account";
    }
  });

  // Forgot Password
  const forgotBtn = document.getElementById("forgotPasswordBtn");
  if (forgotBtn) {
    forgotBtn.addEventListener("click", async () => {
      clearAuthFeedback();
      const emailField = document.getElementById("loginEmail");
      const email = emailField ? emailField.value.trim() : "";
      if (!isValidEmail(email)) {
        showAuthFeedback("Enter your account email above first, then click Forgot Password.", "info");
        if (emailField) emailField.focus();
        return;
      }
      if (!isFirebaseConfigured()) {
        showAuthFeedback("Paste your Firebase Console keys in firebase-config.js to send password reset emails.", "warning");
        return;
      }
      try {
        await sendPasswordResetEmail(auth, email);
        showAuthFeedback(`Password reset email sent to ${email}. Please check your inbox.`, "success");
      } catch (error) {
        showAuthFeedback(mapFirebaseError(error), "error");
      }
    });
  }

  // Google Sign-In
  const googleBtn = document.getElementById("googleAuthBtn");
  if (googleBtn) {
    googleBtn.addEventListener("click", async () => {
      clearAuthFeedback();
      if (!isFirebaseConfigured()) {
        showAuthFeedback("Firebase is not configured yet. Add your Firebase Console keys in firebase-config.js to use Google Sign-In.", "warning");
        return;
      }
      try {
        googleBtn.disabled = true;
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
        redirectAfterAuth();
      } catch (error) {
        showAuthFeedback(mapFirebaseError(error), "error");
      } finally {
        googleBtn.disabled = false;
      }
    });
  }
}

function mapFirebaseError(error) {
  const code = error && error.code ? error.code : "";
  const map = {
    "auth/invalid-credential": "Incorrect email or password. Please try again.",
    "auth/wrong-password": "Incorrect password. Please try again or use Forgot Password.",
    "auth/user-not-found": "No customer account found with that email. Try creating an account.",
    "auth/email-already-in-use": "An account with this email already exists. Please sign in instead.",
    "auth/weak-password": "Please choose a stronger password (at least 6 characters).",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/popup-closed-by-user": "Google sign-in popup was closed before completing.",
    "auth/network-request-failed": "Network error. Please check your internet connection.",
    "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "Your Firebase API key in firebase-config.js is invalid. Please paste your keys from Firebase Console."
  };
  return map[code] || (error && error.message) || "Authentication failed. Please try again.";
}

/* ==========================================================================
   4. Click-on-Pet Auth Gate + Pet Details & Checkout Modal
   ========================================================================== */
function initPetCheckoutModal() {
  const petCards = document.querySelectorAll(".pet-card-clickable");
  const modal = document.getElementById("petCheckoutModal");

  const handlePetSelection = (card) => {
    const petId = card.dataset.petId;
    if (!petId) return;

    if (!currentUser) {
      const currentFile = window.location.pathname.split("/").pop() || "index.html";
      sessionStorage.setItem(PENDING_ITEM_KEY, petId);
      sessionStorage.setItem(PENDING_RETURN_URL_KEY, currentFile);
      window.location.href = "login.html";
      return;
    }

    if (openPetModalFn) {
      openPetModalFn(card);
    }
  };

  petCards.forEach((card) => {
    card.addEventListener("click", (event) => {
      event.preventDefault();
      handlePetSelection(card);
    });
  });

  if (!modal) return;

  const closeBtn = document.getElementById("modalCloseBtn");
  const checkoutFormView = document.getElementById("checkoutFormView");
  const paymentReceiptView = document.getElementById("paymentReceiptView");
  const checkoutForm = document.getElementById("petCheckoutForm");

  const petImg = document.getElementById("checkoutPetImg");
  const petCategory = document.getElementById("checkoutPetCategory");
  const petNameEl = document.getElementById("checkoutPetName");
  const petBreedAge = document.getElementById("checkoutPetBreedAge");
  const petVaccination = document.getElementById("checkoutPetVaccination");
  const petGuarantee = document.getElementById("checkoutPetGuarantee");
  const fullOptionPrice = document.getElementById("fullOptionPrice");
  const payableAmountEl = document.getElementById("checkoutPayableAmount");

  const upiWrap = document.getElementById("upiInputWrap");
  const cardWrap = document.getElementById("cardInputWrap");
  const netWrap = document.getElementById("netBankingWrap");
  const receiptDetails = document.getElementById("receiptDetails");

  let lastTriggerEl = null;

  const updateCheckoutAmountsAndPills = () => {
    if (!activeCheckoutPet) return;
    const selectedOpt = checkoutForm.querySelector('input[name="checkoutOption"]:checked')?.value || "full";
    const payable = selectedOpt === "deposit" ? SHOP_CONFIG.reservationDepositINR : activeCheckoutPet.price;
    if (payableAmountEl) payableAmountEl.textContent = formatINR(payable);

    checkoutForm.querySelectorAll(".option-card").forEach((card) => {
      const radio = card.querySelector("input");
      card.classList.toggle("is-selected", Boolean(radio && radio.checked));
    });

    const selectedMethod = checkoutForm.querySelector('input[name="paymentMethod"]:checked')?.value || "UPI ID / QR";
    checkoutForm.querySelectorAll(".payment-pill").forEach((pill) => {
      const radio = pill.querySelector("input");
      pill.classList.toggle("is-selected", Boolean(radio && radio.checked));
    });

    if (upiWrap) upiWrap.hidden = selectedMethod !== "UPI ID / QR";
    if (cardWrap) cardWrap.hidden = selectedMethod !== "Credit / Debit Card";
    if (netWrap) netWrap.hidden = selectedMethod !== "Net Banking";
  };

  checkoutForm.querySelectorAll('input[name="checkoutOption"], input[name="paymentMethod"]').forEach((input) => {
    input.addEventListener("change", updateCheckoutAmountsAndPills);
  });

  const openModalWithData = (itemData, triggerEl = null) => {
    lastTriggerEl = triggerEl;
    activeCheckoutPet = itemData;

    if (petImg) {
      petImg.src = activeCheckoutPet.image;
      petImg.alt = activeCheckoutPet.name;
    }
    if (petCategory) petCategory.textContent = activeCheckoutPet.categoryLabel;
    if (petNameEl) petNameEl.textContent = activeCheckoutPet.name;
    if (petBreedAge) petBreedAge.textContent = `${activeCheckoutPet.breed} • ${activeCheckoutPet.age}`;
    if (petVaccination) petVaccination.textContent = activeCheckoutPet.vaccination;
    if (petGuarantee) petGuarantee.textContent = activeCheckoutPet.guarantee;
    if (fullOptionPrice) fullOptionPrice.textContent = formatINR(activeCheckoutPet.price);

    checkoutForm.reset();
    const fullRadio = checkoutForm.querySelector('input[name="checkoutOption"][value="full"]');
    const upiRadio = checkoutForm.querySelector('input[name="paymentMethod"][value="UPI ID / QR"]');
    if (fullRadio) fullRadio.checked = true;
    if (upiRadio) upiRadio.checked = true;
    updateCheckoutAmountsAndPills();

    checkoutFormView.hidden = false;
    paymentReceiptView.hidden = true;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (closeBtn) closeBtn.focus();
  };

  openCustomTankModalFn = openModalWithData;

  openPetModalFn = (card) => {
    openModalWithData({
      id: card.dataset.petId,
      name: card.dataset.petName || "Companion",
      breed: card.dataset.petBreed || "",
      age: card.dataset.petAge || "",
      categoryLabel: card.dataset.petCategoryLabel || "Pet",
      price: Number(card.dataset.petPrice || 0),
      vaccination: card.dataset.petVaccination || "Vet Vaccinated",
      guarantee: card.dataset.petGuarantee || "7-Day Health Guarantee",
      image: card.dataset.petImage || ""
    }, card);
  };

  const closeModal = () => {
    modal.hidden = true;
    document.body.style.overflow = "";
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
      lastTriggerEl = null;
    }
  };

  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  const receiptDoneBtn = document.getElementById("receiptDoneBtn");
  if (receiptDoneBtn) receiptDoneBtn.addEventListener("click", closeModal);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) {
      closeModal();
    }
  });

  checkoutForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!activeCheckoutPet || !currentUser) return;

    const optionVal = checkoutForm.querySelector('input[name="checkoutOption"]:checked')?.value || "full";
    const paymentMethod = checkoutForm.querySelector('input[name="paymentMethod"]:checked')?.value || "UPI ID / QR";
    const amountPaid = optionVal === "deposit" ? SHOP_CONFIG.reservationDepositINR : activeCheckoutPet.price;
    const optionTitle = optionVal === "deposit" ? "24-Hour Reservation Deposit" : "Full Purchase / Adoption Payment";

    let methodDetail = paymentMethod;
    if (paymentMethod === "UPI ID / QR") {
      const upiId = document.getElementById("upiIdInput")?.value.trim();
      if (upiId) methodDetail = `UPI (${upiId})`;
    } else if (paymentMethod === "Credit / Debit Card") {
      const last4 = document.getElementById("cardLast4Input")?.value.trim();
      if (last4) methodDetail = `Card •••• ${last4}`;
    } else if (paymentMethod === "Net Banking") {
      const bank = document.getElementById("bankSelect")?.value;
      if (bank) methodDetail = `Net Banking (${bank})`;
    }

    const txnRecord = createTransactionRecord({
      kind: optionVal === "deposit" ? "deposit" : "pet",
      badge: optionVal === "deposit" ? "Reservation Hold" : "Pet Purchase",
      itemName: `${activeCheckoutPet.name} (${activeCheckoutPet.breed}) — ${optionTitle}`,
      amount: amountPaid,
      paymentMethod: methodDetail,
      customerName: currentUser.displayName || "Valued Customer",
      customerEmail: currentUser.email || ""
    });

    latestReceiptRecord = txnRecord;
    renderReceiptDetails(receiptDetails, txnRecord);
    checkoutFormView.hidden = true;
    paymentReceiptView.hidden = false;
  });

  const printBtn = document.getElementById("printReceiptBtn");
  if (printBtn) {
    printBtn.addEventListener("click", () => window.print());
  }

  const downloadBtn = document.getElementById("downloadReceiptBtn");
  if (downloadBtn) {
    downloadBtn.addEventListener("click", () => {
      if (latestReceiptRecord) downloadReceiptFile(latestReceiptRecord);
    });
  }

  const viewTxnsBtn = document.getElementById("receiptViewTxnsBtn");
  if (viewTxnsBtn) {
    viewTxnsBtn.addEventListener("click", () => {
      closeModal();
      const drawerTrigger = document.getElementById("myTransactionsBtn");
      if (drawerTrigger) drawerTrigger.click();
    });
  }
}

function handlePendingPetAutoOpen() {
  if (!authResolved || !currentUser || !openPetModalFn) return;
  const params = new URLSearchParams(window.location.search);
  const queryPet = params.get("pet");
  const pendingPet = sessionStorage.getItem(PENDING_ITEM_KEY);
  const targetPetId = queryPet || pendingPet;
  if (!targetPetId) return;

  if (targetPetId === "custom-glass-tank" && openCustomTankModalFn) {
    const rawTank = sessionStorage.getItem(PENDING_CUSTOM_TANK_KEY);
    if (rawTank) {
      try {
        const tankData = JSON.parse(rawTank);
        sessionStorage.removeItem(PENDING_ITEM_KEY);
        sessionStorage.removeItem(PENDING_RETURN_URL_KEY);
        sessionStorage.removeItem(PENDING_CUSTOM_TANK_KEY);
        if (queryPet) window.history.replaceState({}, "", window.location.pathname);
        openCustomTankModalFn(tankData);
        return;
      } catch {
        // Fallback if JSON parse fails
      }
    }
  }

  const targetCard = document.querySelector(`.pet-card-clickable[data-pet-id="${CSS.escape(targetPetId)}"]`);
  if (targetCard) {
    sessionStorage.removeItem(PENDING_ITEM_KEY);
    sessionStorage.removeItem(PENDING_RETURN_URL_KEY);
    if (queryPet) {
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, "", cleanUrl);
    }
    openPetModalFn(targetCard);
  }
}

function renderReceiptDetails(container, txn) {
  if (!container) return;
  const rows = [
    ["Transaction ID", txn.id],
    ["Status", txn.status],
    ["Customer", txn.customerName || txn.customerEmail],
    ["Date & Time", txn.dateTime],
    ["Item / Service", txn.itemName],
    ["Payment Method", txn.paymentMethod],
    ["Amount Paid", formatINR(txn.amount)]
  ];

  container.innerHTML = "";
  rows.forEach(([label, val]) => {
    const div = document.createElement("div");
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = val;
    div.appendChild(dt);
    div.appendChild(dd);
    container.appendChild(div);
  });
}


function downloadReceiptFile(txn) {
  const lines = [
    `${SHOP_CONFIG.name} — Payment Receipt`,
    `${SHOP_CONFIG.addressLine}`,
    `Phone: ${SHOP_CONFIG.phonePrimary} | Email: ${SHOP_CONFIG.email}`,
    "--------------------------------------------------",
    `Transaction ID : ${txn.id}`,
    `Status         : ${txn.status}`,
    `Date & Time    : ${txn.dateTime}`,
    `Customer       : ${txn.customerName} (${txn.customerEmail})`,
    `Item / Service : ${txn.itemName}`,
    `Payment Method : ${txn.paymentMethod}`,
    `Amount Paid    : ${formatINR(txn.amount)}`,
    "--------------------------------------------------",
    `Thank you for choosing ${SHOP_CONFIG.name}!`
  ].join("\n");

  const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${txn.id}-Receipt.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* ==========================================================================
   5. Transactions Persistence & Slide-Over Drawer (keyed by user.uid)
   ========================================================================== */
function getTxnStorageKey(uid) {
  return `pawsCare_txns_${uid}`;
}

function generateTransactionId() {
  const year = new Date().getFullYear();
  const code = Math.floor(100000 + Math.random() * 900000);
  return `KA-TXN-${year}-${code}`;
}

function createTransactionRecord({ kind, badge, itemName, amount, paymentMethod, customerName, customerEmail }) {
  const now = new Date();
  const dateTime = now.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const record = {
    id: generateTransactionId(),
    kind: kind || "pet",
    badge: badge || "Payment",
    itemName,
    amount: Number(amount),
    paymentMethod,
    customerName,
    customerEmail,
    dateTime,
    status: "Completed"
  };

  if (currentUser && currentUser.uid) {
    const key = getTxnStorageKey(currentUser.uid);
    const list = readStorageList(key);
    list.unshift(record);
    writeStorageList(key, list);
  }

  renderTransactionsDrawer();
  return record;
}

function initTransactionsDrawer() {
  const backdrop = document.getElementById("transactionsDrawerBackdrop");
  const closeBtn = document.getElementById("transactionsCloseBtn");
  const triggers = document.querySelectorAll(".bookings-trigger-btn");

  if (!backdrop) return;

  let lastFocus = null;

  const openDrawer = (triggerEl) => {
    if (!currentUser) {
      window.location.href = "login.html";
      return;
    }
    lastFocus = triggerEl || null;
    renderTransactionsDrawer();
    backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    if (closeBtn) closeBtn.focus();
  };

  const closeDrawer = () => {
    backdrop.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus();
      lastFocus = null;
    }
  };

  triggers.forEach((btn) => {
    btn.addEventListener("click", () => openDrawer(btn));
  });

  if (closeBtn) closeBtn.addEventListener("click", closeDrawer);

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeDrawer();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !backdrop.hidden) {
      closeDrawer();
    }
  });

  renderTransactionsDrawer();
}

function renderTransactionsDrawer() {
  const listEl = document.getElementById("transactionsList");
  const emptyEl = document.getElementById("transactionsEmpty");
  const badges = document.querySelectorAll("[data-txn-badge]");

  const txns = currentUser && currentUser.uid
    ? readStorageList(getTxnStorageKey(currentUser.uid))
    : [];

  badges.forEach((badge) => {
    badge.textContent = String(txns.length);
    badge.hidden = txns.length === 0;
  });

  if (!listEl || !emptyEl) return;

  listEl.innerHTML = "";

  if (!txns.length) {
    listEl.hidden = true;
    emptyEl.hidden = false;
    return;
  }

  listEl.hidden = false;
  emptyEl.hidden = true;

  txns.forEach((txn) => {
    const card = document.createElement("article");
    card.className = "booking-record-card";

    const top = document.createElement("div");
    top.className = "booking-record-top";

    const kindBadge = document.createElement("span");
    const badgeModifier = txn.kind === "pet" || txn.kind === "deposit"
      ? "is-pet"
      : txn.kind === "supply"
        ? "is-supply"
        : "";
    kindBadge.className = `booking-kind-badge ${badgeModifier}`.trim();
    kindBadge.textContent = txn.badge || "Transaction";

    const idSpan = document.createElement("span");
    idSpan.className = "booking-id-text";
    idSpan.textContent = txn.id;

    top.appendChild(kindBadge);
    top.appendChild(idSpan);

    const title = document.createElement("h3");
    title.textContent = txn.itemName;

    const amountRow = document.createElement("div");
    amountRow.className = "txn-amount-row";
    const amountEl = document.createElement("span");
    amountEl.className = "txn-amount";
    amountEl.textContent = formatINR(txn.amount);
    const statusPill = document.createElement("span");
    statusPill.className = "txn-status-pill";
    statusPill.textContent = txn.status || "Completed";
    amountRow.appendChild(amountEl);
    amountRow.appendChild(statusPill);

    const methodLine = document.createElement("p");
    methodLine.className = "booking-record-meta";
    methodLine.textContent = `Paid via ${txn.paymentMethod}`;

    const footer = document.createElement("div");
    footer.className = "booking-record-footer";

    const dateSpan = document.createElement("span");
    dateSpan.className = "booking-id-text";
    dateSpan.textContent = txn.dateTime;

    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "btn btn-outline btn-sm";
    dlBtn.textContent = "Receipt";
    dlBtn.addEventListener("click", () => downloadReceiptFile(txn));

    footer.appendChild(dateSpan);
    footer.appendChild(dlBtn);

    card.appendChild(top);
    card.appendChild(title);
    card.appendChild(amountRow);
    card.appendChild(methodLine);
    card.appendChild(footer);

    listEl.appendChild(card);
  });
}


/* ==========================================================================
   6. Clinic Services, Consultation Fee Sync & Appointment Form (clinic.html)
   ========================================================================== */
function initClinicServiceShortcuts() {
  const serviceButtons = document.querySelectorAll(".book-service-btn");
  const serviceSelect = document.getElementById("serviceType");
  const bookingSection = document.getElementById("booking");
  const apptForm = document.getElementById("appointmentForm");
  const bookingSuccess = document.getElementById("bookingSuccess");

  if (!serviceButtons.length || !serviceSelect || !bookingSection) return;

  serviceButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const selectedService = btn.dataset.service;
      if (selectedService) {
        serviceSelect.value = selectedService;
        serviceSelect.dispatchEvent(new Event("change"));
        clearSingleFieldError(serviceSelect, document.getElementById("serviceTypeError"));
      }

      if (apptForm && bookingSuccess && !bookingSuccess.hidden) {
        bookingSuccess.hidden = true;
        apptForm.hidden = false;
      }

      bookingSection.scrollIntoView({ behavior: "smooth" });
      setTimeout(() => {
        const ownerNameInput = document.getElementById("ownerName");
        if (ownerNameInput) ownerNameInput.focus();
      }, 350);
    });
  });
}


function initClinicFeeSync() {
  const serviceSelect = document.getElementById("serviceType");
  const feeDisplay = document.getElementById("clinicFeeDisplay");
  const onlineToggle = document.getElementById("clinicOnlinePayToggle");
  const paymentMethodsWrap = document.getElementById("clinicPaymentMethods");
  const submitBtn = document.getElementById("clinicSubmitBtn");

  if (!serviceSelect || !feeDisplay) return;

  const updateFeeUI = () => {
    const fee = CLINIC_SERVICE_FEES[serviceSelect.value];
    feeDisplay.textContent = fee ? formatINR(fee) : "Select a service";

    if (paymentMethodsWrap && onlineToggle) {
      paymentMethodsWrap.hidden = !onlineToggle.checked;
    }

    if (paymentMethodsWrap) {
      paymentMethodsWrap.querySelectorAll(".payment-pill").forEach((pill) => {
        const radio = pill.querySelector("input");
        pill.classList.toggle("is-selected", Boolean(radio && radio.checked));
      });
    }

    if (submitBtn) {
      if (currentUser && onlineToggle && onlineToggle.checked && fee) {
        submitBtn.textContent = `Pay ${formatINR(fee)} & Confirm Appointment`;
      } else {
        submitBtn.textContent = "Confirm Vet Appointment";
      }
    }
  };

  serviceSelect.addEventListener("change", updateFeeUI);
  if (onlineToggle) onlineToggle.addEventListener("change", updateFeeUI);
  if (paymentMethodsWrap) {
    paymentMethodsWrap.querySelectorAll('input[name="clinicPaymentMethod"]').forEach((r) => {
      r.addEventListener("change", updateFeeUI);
    });
  }

  updateFeeUI();
}

function initAppointmentForm() {
  const form = document.getElementById("appointmentForm");
  const successBox = document.getElementById("bookingSuccess");
  const summaryIntro = document.getElementById("bookingSummaryIntro");
  const summaryDetails = document.getElementById("bookingSummaryDetails");
  const bookAnotherBtn = document.getElementById("bookAnotherBtn");
  const dlReceiptBtn = document.getElementById("clinicDownloadReceiptBtn");
  const viewTxnsBtn = document.getElementById("clinicViewTxnsBtn");

  if (!form || !successBox) return;

  let latestClinicTxn = null;

  if (dlReceiptBtn) {
    dlReceiptBtn.addEventListener("click", () => {
      if (latestClinicTxn) downloadReceiptFile(latestClinicTxn);
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const rules = [
      { id: "ownerName", errId: "ownerNameError", check: (v) => v.trim().length >= 2, msg: "Please enter the pet owner's full name." },
      { id: "ownerPhone", errId: "ownerPhoneError", check: isValidPhone, msg: "Please enter a valid +91 / 10-digit phone number." },
      { id: "ownerEmail", errId: "ownerEmailError", check: isValidEmail, msg: "Please enter a valid email address." },
      { id: "petName", errId: "petNameError", check: (v) => v.trim().length >= 1, msg: "Please enter your pet's name." },
      { id: "petSpecies", errId: "petSpeciesError", check: (v) => v !== "", msg: "Please select a pet type." },
      { id: "serviceType", errId: "serviceTypeError", check: (v) => v !== "", msg: "Please choose a veterinary service." },
      { id: "apptDate", errId: "apptDateError", check: isFutureOrTodayDate, msg: "Please select today or an upcoming date." },
      { id: "apptTime", errId: "apptTimeError", check: (v) => v !== "", msg: "Please pick a preferred time slot." }
    ];

    if (!validateRules(rules)) return;

    const ownerName = document.getElementById("ownerName").value.trim();
    const ownerEmail = document.getElementById("ownerEmail").value.trim();
    const petName = document.getElementById("petName").value.trim();
    const petSpecies = document.getElementById("petSpecies").value;
    const serviceType = document.getElementById("serviceType").value;
    const preferredVet = document.getElementById("preferredVet").value;
    const apptDate = formatReadableDate(document.getElementById("apptDate").value);
    const apptTime = document.getElementById("apptTime").value;
    const confirmationCode = `PC-${Math.floor(100000 + Math.random() * 900000)}`;

    const fee = CLINIC_SERVICE_FEES[serviceType] || 499;
    const onlinePayChecked = Boolean(currentUser && document.getElementById("clinicOnlinePayToggle")?.checked);
    const summaryItems = [
      ["Booking ID", confirmationCode],
      ["Patient", `${petName} (${petSpecies})`],
      ["Service", serviceType],
      ["Veterinarian", preferredVet],
      ["Date", apptDate],
      ["Time Slot", apptTime]
    ];

    if (onlinePayChecked) {
      const paymentMethod = form.querySelector('input[name="clinicPaymentMethod"]:checked')?.value || "UPI ID / QR";
      latestClinicTxn = createTransactionRecord({
        kind: "clinic",
        badge: "Clinic Payment",
        itemName: `${serviceType} — ${petName} (${apptDate}, ${apptTime})`,
        amount: fee,
        paymentMethod,
        customerName: ownerName,
        customerEmail: currentUser.email || ownerEmail
      });

      summaryItems.push(["Transaction ID", latestClinicTxn.id]);
      summaryItems.push(["Amount Paid", `${formatINR(fee)} (${paymentMethod})`]);
      summaryIntro.textContent = `Appointment & online payment confirmed for ${petName}, ${ownerName}! Saved to My Transactions.`;
      if (dlReceiptBtn) dlReceiptBtn.hidden = false;
      if (viewTxnsBtn) viewTxnsBtn.hidden = false;
    } else {
      latestClinicTxn = null;
      summaryItems.push(["Consultation Fee", `${formatINR(fee)} (Pay at Clinic)`]);
      summaryIntro.textContent = `We’ve reserved your visit for ${petName}, ${ownerName}. Payment of ${formatINR(fee)} can be settled at our Brodipet reception.`;
      if (dlReceiptBtn) dlReceiptBtn.hidden = true;
      if (viewTxnsBtn) viewTxnsBtn.hidden = true;
    }

    summaryDetails.innerHTML = "";
    summaryItems.forEach(([label, val]) => {
      const wrapper = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = val;
      wrapper.appendChild(dt);
      wrapper.appendChild(dd);
      summaryDetails.appendChild(wrapper);
    });

    form.hidden = true;
    successBox.hidden = false;
    successBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  if (bookAnotherBtn) {
    bookAnotherBtn.addEventListener("click", () => {
      clearFormErrors(form);
      form.reset();
      setMinDateInputs();
      successBox.hidden = true;
      form.hidden = false;
      document.getElementById("serviceType")?.dispatchEvent(new Event("change"));
      document.getElementById("ownerName")?.focus();
    });
  }
}

/* ==========================================================================
   7. Mobile Menu, Date Inputs, Live Pets Filtering & Supplies Cart
   ========================================================================== */
function initMobileMenu() {
  const hamburgerBtn = document.getElementById("hamburgerBtn");
  const mobileMenu = document.getElementById("mobileMenu");
  if (!hamburgerBtn || !mobileMenu) return;

  const closeMenu = () => {
    hamburgerBtn.setAttribute("aria-expanded", "false");
    hamburgerBtn.setAttribute("aria-label", "Open navigation menu");
    mobileMenu.hidden = true;
  };

  const openMenu = () => {
    hamburgerBtn.setAttribute("aria-expanded", "true");
    hamburgerBtn.setAttribute("aria-label", "Close navigation menu");
    mobileMenu.hidden = false;
  };

  hamburgerBtn.addEventListener("click", () => {
    const isExpanded = hamburgerBtn.getAttribute("aria-expanded") === "true";
    if (isExpanded) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  mobileMenu.querySelectorAll("a, button").forEach((item) => {
    item.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !mobileMenu.hidden) {
      closeMenu();
      hamburgerBtn.focus();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 1020 && !mobileMenu.hidden) {
      closeMenu();
    }
  });
}


function setMinDateInputs() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const minDate = `${yyyy}-${mm}-${dd}`;

  document.querySelectorAll('input[type="date"]').forEach((input) => {
    input.setAttribute("min", minDate);
  });
}


function initHeaderSearch() {
  const form = document.getElementById("headerSearchForm");
  const headerInput = document.getElementById("headerSearchInput");
  const catalogGrid = document.getElementById("petCatalogGrid");
  const pageSearchInput = document.getElementById("petSearch");

  if (!form || !headerInput) return;

  if (catalogGrid) {
    headerInput.addEventListener("input", () => {
      if (pageSearchInput) {
        pageSearchInput.value = headerInput.value;
        pageSearchInput.dispatchEvent(new Event("input"));
      }
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const q = headerInput.value.trim();
    if (catalogGrid && pageSearchInput) {
      pageSearchInput.value = q;
      pageSearchInput.dispatchEvent(new Event("input"));
      catalogGrid.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.location.href = q ? `pets.html?q=${encodeURIComponent(q)}` : "pets.html";
    }
  });
}


function initPetCatalogFiltering() {
  const filterButtons = document.querySelectorAll(".filter-btn");
  const sidebarButtons = document.querySelectorAll(".cat-sub-btn");
  const petCards = document.querySelectorAll("#petCatalogGrid .pet-card");
  const searchInput = document.getElementById("petSearch");
  const headerSearchInput = document.getElementById("headerSearchInput");
  const petCountEl = document.getElementById("petCount");
  const activeFilterTitleEl = document.getElementById("activeFilterTitle");
  const noResultsEl = document.getElementById("noResults");
  const resetBtn = document.getElementById("resetFiltersBtn");
  const sidebarResetBtn = document.getElementById("sidebarResetBtn");

  if (!petCards.length) return;

  let activeFilter = "all";
  let activeFilterMode = "all"; // "all" | "category" | "subcat"

  const applyFilters = () => {
    const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
    let visibleCount = 0;

    petCards.forEach((card) => {
      const category = card.dataset.category || "";
      const subcat = card.dataset.subcat || "";
      const searchableText = (card.dataset.search || card.textContent || "").toLowerCase();

      let matchesCat = true;
      if (activeFilterMode === "category" && activeFilter !== "all") {
        matchesCat = category === activeFilter;
      } else if (activeFilterMode === "subcat" && activeFilter !== "all") {
        matchesCat = subcat === activeFilter || category === activeFilter;
      }

      const matchesSearch = !query || searchableText.includes(query);
      const shouldShow = matchesCat && matchesSearch;
      card.hidden = !shouldShow;
      if (shouldShow) visibleCount += 1;
    });

    if (petCountEl) {
      petCountEl.textContent = `Showing ${visibleCount} ${visibleCount === 1 ? "item" : "items"}`;
    }

    if (noResultsEl) {
      noResultsEl.hidden = visibleCount > 0;
    }
  };

  const resetAllFilters = () => {
    activeFilter = "all";
    activeFilterMode = "all";
    if (searchInput) searchInput.value = "";
    if (headerSearchInput) headerSearchInput.value = "";
    if (activeFilterTitleEl) activeFilterTitleEl.textContent = "All Aquatics, Pets & Supplies";

    filterButtons.forEach((btn) => {
      const isAll = btn.dataset.filter === "all";
      btn.classList.toggle("active", isAll);
      btn.setAttribute("aria-pressed", String(isAll));
    });
    sidebarButtons.forEach((btn) => btn.classList.remove("active"));
    applyFilters();
  };

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter || "all";
      activeFilterMode = activeFilter === "all" ? "all" : "category";
      if (activeFilterTitleEl) {
        activeFilterTitleEl.textContent = button.textContent.trim();
      }

      filterButtons.forEach((btn) => {
        const isCurrent = btn === button;
        btn.classList.toggle("active", isCurrent);
        btn.setAttribute("aria-pressed", String(isCurrent));
      });
      sidebarButtons.forEach((btn) => btn.classList.remove("active"));

      applyFilters();
    });
  });

  sidebarButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const subcat = button.dataset.subcat || "all";
      activeFilter = subcat;
      activeFilterMode = subcat === "all" ? "all" : "subcat";

      sidebarButtons.forEach((btn) => btn.classList.toggle("active", btn === button));
      filterButtons.forEach((btn) => {
        btn.classList.remove("active");
        btn.setAttribute("aria-pressed", "false");
      });

      if (activeFilterTitleEl) {
        activeFilterTitleEl.textContent = button.textContent.trim();
      }
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      if (headerSearchInput && headerSearchInput.value !== searchInput.value) {
        headerSearchInput.value = searchInput.value;
      }
      applyFilters();
    });
  }

  if (resetBtn) resetBtn.addEventListener("click", resetAllFilters);
  if (sidebarResetBtn) sidebarResetBtn.addEventListener("click", resetAllFilters);

  // Support URL query params ?cat=... and ?q=...
  const params = new URLSearchParams(window.location.search);
  const urlCat = params.get("cat");
  const urlQ = params.get("q");
  if (urlQ && searchInput) {
    searchInput.value = urlQ;
    if (headerSearchInput) headerSearchInput.value = urlQ;
  }
  if (urlCat) {
    const matchingSidebarBtn = document.querySelector(`.cat-sub-btn[data-subcat="${CSS.escape(urlCat)}"]`);
    if (matchingSidebarBtn) {
      matchingSidebarBtn.click();
      return;
    }
    activeFilter = urlCat;
    activeFilterMode = "subcat";
    if (activeFilterTitleEl) {
      activeFilterTitleEl.textContent = urlCat.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }
  applyFilters();
}

function initStoreTabsAndSupplies() {
  const tabLivePets = document.getElementById("tabLivePets");
  const tabSupplies = document.getElementById("tabSupplies");
  const livePetsPanel = document.getElementById("livePetsPanel");
  const suppliesPanel = document.getElementById("suppliesPanel");

  const activateTab = (showSupplies) => {
    if (!tabLivePets || !tabSupplies || !livePetsPanel || !suppliesPanel) return;
    tabLivePets.classList.toggle("active", !showSupplies);
    tabLivePets.setAttribute("aria-selected", String(!showSupplies));
    livePetsPanel.hidden = showSupplies;

    tabSupplies.classList.toggle("active", showSupplies);
    tabSupplies.setAttribute("aria-selected", String(showSupplies));
    suppliesPanel.hidden = !showSupplies;
  };

  if (tabLivePets && tabSupplies) {
    tabLivePets.addEventListener("click", () => activateTab(false));
    tabSupplies.addEventListener("click", () => activateTab(true));
  }

  const supplyFilterButtons = document.querySelectorAll(".supply-filter-btn");
  const supplyCards = document.querySelectorAll("#supplyCatalogGrid .supply-card");
  const supplyCountEl = document.getElementById("supplyCount");

  if (supplyFilterButtons.length && supplyCards.length) {
    supplyFilterButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const filterVal = button.dataset.supplyFilter || "all";
        let visibleCount = 0;

        supplyFilterButtons.forEach((btn) => {
          const isCurrent = btn === button;
          btn.classList.toggle("active", isCurrent);
          btn.setAttribute("aria-pressed", String(isCurrent));
        });

        supplyCards.forEach((card) => {
          const cat = card.dataset.supplyCategory || "";
          const show = filterVal === "all" || cat === filterVal;
          card.hidden = !show;
          if (show) visibleCount += 1;
        });

        if (supplyCountEl) {
          supplyCountEl.textContent = `Showing ${visibleCount} ${visibleCount === 1 ? "item" : "supplies"}`;
        }
      });
    });
  }

  const openCartBtn = document.getElementById("openCartBtn");
  const cartBackdrop = document.getElementById("cartDrawerBackdrop");
  const cartCloseBtn = document.getElementById("cartCloseBtn");
  const goToSuppliesBtn = document.getElementById("goToSuppliesBtn");
  const cartCountEl = document.getElementById("supplyCartCount");
  const cartItemsList = document.getElementById("cartItemsList");
  const cartSummaryBox = document.getElementById("cartSummaryBox");
  const cartEmpty = document.getElementById("cartEmpty");
  const cartTotalEl = document.getElementById("cartTotalAmount");
  const cartOrderForm = document.getElementById("cartOrderForm");
  const cartSuccess = document.getElementById("cartSuccess");
  const cartSuccessText = document.getElementById("cartSuccessText");

  if (!cartBackdrop || !cartItemsList) return;

  const loadCart = () => readStorageList(CART_STORAGE_KEY);
  const saveCart = (items) => writeStorageList(CART_STORAGE_KEY, items);

  const renderCart = () => {
    const cart = loadCart();
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

    if (cartCountEl) cartCountEl.textContent = String(totalQty);

    cartItemsList.innerHTML = "";

    if (!cart.length) {
      if (cartSummaryBox) cartSummaryBox.hidden = true;
      if (cartEmpty) cartEmpty.hidden = !cartSuccess.hidden;
      return;
    }

    if (cartEmpty) cartEmpty.hidden = true;
    if (cartSummaryBox) cartSummaryBox.hidden = false;
    if (cartSuccess) cartSuccess.hidden = true;
    if (cartTotalEl) cartTotalEl.textContent = formatINR(totalAmount);

    cart.forEach((item) => {
      const row = document.createElement("div");
      row.className = "cart-item-row";

      const img = document.createElement("img");
      img.src = item.image;
      img.alt = item.name;

      const info = document.createElement("div");
      info.className = "cart-item-info";
      const title = document.createElement("strong");
      title.textContent = item.name;
      const price = document.createElement("span");
      price.textContent = `${formatINR(item.price)} × ${item.qty}`;
      info.appendChild(title);
      info.appendChild(price);

      const controls = document.createElement("div");
      controls.className = "cart-qty-controls";

      const decBtn = document.createElement("button");
      decBtn.type = "button";
      decBtn.className = "qty-btn";
      decBtn.setAttribute("aria-label", `Decrease quantity of ${item.name}`);
      decBtn.textContent = "−";
      decBtn.addEventListener("click", () => updateItemQty(item.id, -1));

      const qtyVal = document.createElement("span");
      qtyVal.textContent = String(item.qty);

      const incBtn = document.createElement("button");
      incBtn.type = "button";
      incBtn.className = "qty-btn";
      incBtn.setAttribute("aria-label", `Increase quantity of ${item.name}`);
      incBtn.textContent = "+";
      incBtn.addEventListener("click", () => updateItemQty(item.id, 1));

      controls.appendChild(decBtn);
      controls.appendChild(qtyVal);
      controls.appendChild(incBtn);

      row.appendChild(img);
      row.appendChild(info);
      row.appendChild(controls);
      cartItemsList.appendChild(row);
    });
  };

  const updateItemQty = (id, delta) => {
    const cart = loadCart();
    const target = cart.find((item) => item.id === id);
    if (!target) return;
    target.qty += delta;
    const updated = cart.filter((item) => item.qty > 0);
    saveCart(updated);
    renderCart();
  };

  document.querySelectorAll(".add-cart-btn").forEach((btn) => {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      const id = btn.dataset.supplyId;
      const name = btn.dataset.supplyName;
      const price = Number(btn.dataset.supplyPrice || 0);
      const image = btn.dataset.supplyImage || "";

      const cart = loadCart();
      const existing = cart.find((item) => item.id === id);
      if (existing) {
        existing.qty += 1;
      } else {
        cart.push({ id, name, price, image, qty: 1 });
      }
      saveCart(cart);
      if (cartSuccess) cartSuccess.hidden = true;
      renderCart();

      const originalText = btn.textContent;
      btn.textContent = "Added to Cart ✓";
      btn.disabled = true;
      setTimeout(() => {
        btn.textContent = originalText;
        btn.disabled = false;
      }, 900);
    });
  });

  const openCart = () => {
    renderCart();
    setMinDateInputs();
    cartBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    if (cartCloseBtn) cartCloseBtn.focus();
  };

  const closeCart = () => {
    cartBackdrop.hidden = true;
    document.body.style.overflow = "";
    if (openCartBtn) openCartBtn.focus();
  };

  if (openCartBtn) openCartBtn.addEventListener("click", openCart);
  if (cartCloseBtn) cartCloseBtn.addEventListener("click", closeCart);
  cartBackdrop.addEventListener("click", (event) => {
    if (event.target === cartBackdrop) closeCart();
  });

  if (goToSuppliesBtn) {
    goToSuppliesBtn.addEventListener("click", () => {
      closeCart();
      activateTab(true);
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !cartBackdrop.hidden) {
      closeCart();
    }
  });

  if (cartOrderForm) {
    cartOrderForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const rules = [
        { id: "cartName", errId: "cartNameError", check: (v) => v.trim().length >= 2, msg: "Please enter your full name." },
        { id: "cartPhone", errId: "cartPhoneError", check: isValidPhone, msg: "Please enter a valid +91 / 10-digit phone number." },
        { id: "cartDate", errId: "cartDateError", check: isFutureOrTodayDate, msg: "Please pick today or an upcoming date." }
      ];
      if (!validateRules(rules)) return;

      const cart = loadCart();
      if (!cart.length) return;

      const customerName = document.getElementById("cartName").value.trim();
      const pickupDate = formatReadableDate(document.getElementById("cartDate").value);
      const totalAmount = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
      const itemSummary = cart.map((i) => `${i.name} ×${i.qty}`).join(", ");

      let txnInfoText = `Reservation for ${formatINR(totalAmount)} is ready for pickup on ${pickupDate} at our Brodipet store.`;
      if (currentUser) {
        const txn = createTransactionRecord({
          kind: "supply",
          badge: "Supply Order",
          itemName: `${itemSummary} (Pickup: ${pickupDate})`,
          amount: totalAmount,
          paymentMethod: "Store Pickup Hold",
          customerName,
          customerEmail: currentUser.email || ""
        });
        txnInfoText = `Order ${txn.id} (${formatINR(totalAmount)}) saved to My Transactions for pickup on ${pickupDate}.`;
      }

      saveCart([]);
      cartOrderForm.reset();
      clearFormErrors(cartOrderForm);
      if (cartSuccessText) cartSuccessText.textContent = txnInfoText;
      if (cartSummaryBox) cartSummaryBox.hidden = true;
      if (cartSuccess) cartSuccess.hidden = false;
      renderCart();
      if (cartEmpty) cartEmpty.hidden = true;
    });
  }

  renderCart();
}

/* ==========================================================================
   8. Scroll-Reveal Animations (IntersectionObserver) & Custom Tank Estimator
   ========================================================================== */
function initScrollRevealAnimations() {
  const revealEls = document.querySelectorAll(".reveal");
  if (!revealEls.length) return;

  if (!("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("revealed"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("revealed");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
  );

  revealEls.forEach((el) => observer.observe(el));
}

function initAquariumEstimator() {
  const root = document.querySelector("[data-estimator-root]");
  if (!root) return;

  const setupTypeEl = document.getElementById("estSetupType");
  const lengthEl = document.getElementById("estLength");
  const widthEl = document.getElementById("estWidth");
  const heightEl = document.getElementById("estHeight");
  const addonCheckboxes = root.querySelectorAll('.addon-toggle-card input[type="checkbox"]');

  const summarySpecEl = document.getElementById("estSummarySpec");
  const volumeLitersEl = document.getElementById("estVolumeLiters");
  const totalPriceEl = document.getElementById("estTotalPrice");
  const addonSummaryEl = document.getElementById("estAddonSummary");
  const bookBtn = document.getElementById("bookCustomTankBtn");

  let latestEstimate = null;

  const calculateEstimate = () => {
    const setupType = setupTypeEl?.value || "glass-tank";
    const isPond = setupType === "fish-pond";
    const length = Math.max(12, Math.min(120, Number(lengthEl?.value || 36)));
    const width = Math.max(8, Math.min(72, Number(widthEl?.value || 15)));
    const height = Math.max(10, Math.min(48, Number(heightEl?.value || 18)));

    // Volume in liters: (L * W * H in cubic inches) / 61.024
    const volumeLiters = Math.round((length * width * height) / 61.024);

    // 5-pane surface area in sq. ft
    const surfaceSqFt = ((length * width) + 2 * (length * height) + 2 * (width * height)) / 144;
    const rate = isPond ? 245 : 195;
    const baseLabor = isPond ? 1500 : 500;
    const setupBaseCost = Math.round((surfaceSqFt * rate + baseLabor) / 50) * 50;

    let addonsCost = 0;
    const selectedAddons = [];
    addonCheckboxes.forEach((cb) => {
      if (cb.checked) {
        addonsCost += Number(cb.dataset.addonPrice || 0);
        if (cb.dataset.addonLabel) selectedAddons.push(cb.dataset.addonLabel);
      }
    });

    const totalCost = setupBaseCost + addonsCost;
    const setupTitle = isPond ? "Outdoor Fish Pond" : "Indoor Custom Glass Tank";

    if (summarySpecEl) {
      summarySpecEl.textContent = `${length}″ × ${width}″ × ${height}″ • ${setupTitle}`;
    }
    if (volumeLitersEl) {
      volumeLitersEl.textContent = `${volumeLiters.toLocaleString("en-IN")} L`;
    }
    if (totalPriceEl) {
      totalPriceEl.textContent = formatINR(totalCost);
    }
    if (addonSummaryEl) {
      addonSummaryEl.textContent = selectedAddons.length
        ? `Includes: ${selectedAddons.join(", ")}`
        : `${setupTitle} Only (No Add-Ons Selected)`;
    }

    latestEstimate = {
      id: "custom-glass-tank",
      name: `${setupTitle} (${length}×${width}×${height}″)`,
      breed: `${volumeLiters}L Capacity${selectedAddons.length ? ` + ${selectedAddons.join(", ")}` : ""}`,
      age: "Custom Built at Brodipet Workshop",
      categoryLabel: isPond ? "Custom Pond" : "Custom Tank",
      price: totalCost,
      vaccination: "48-Hour Hydrostatic Leak Test & Counter-Tested Add-Ons",
      guarantee: "1-Year Seal Warranty + Equipment Counter Warranty",
      image: isPond
        ? "assets/kumar-aquariums-ashok-nagar-guntur-aquariums-ktk117abnu.jpg"
        : "assets/kumar-aquariums-brodipet-guntur-aquarium-fish-dealers-jghw8sfxql.jpg"
    };
  };

  [setupTypeEl, lengthEl, widthEl, heightEl].forEach((el) => {
    if (el) el.addEventListener("input", calculateEstimate);
    if (el) el.addEventListener("change", calculateEstimate);
  });
  addonCheckboxes.forEach((cb) => cb.addEventListener("change", calculateEstimate));

  if (bookBtn) {
    bookBtn.addEventListener("click", () => {
      calculateEstimate();
      if (!latestEstimate) return;

      if (!currentUser) {
        const currentFile = window.location.pathname.split("/").pop() || "services.html";
        sessionStorage.setItem(PENDING_ITEM_KEY, "custom-glass-tank");
        sessionStorage.setItem(PENDING_RETURN_URL_KEY, currentFile);
        sessionStorage.setItem(PENDING_CUSTOM_TANK_KEY, JSON.stringify(latestEstimate));
        window.location.href = "login.html";
        return;
      }

      if (openCustomTankModalFn) {
        openCustomTankModalFn(latestEstimate, bookBtn);
      }
    });
  }

  calculateEstimate();
}

function initItemsPageFiltering() {
  const filterBtns = document.querySelectorAll(".items-filter-btn");
  const rowBlocks = document.querySelectorAll(".item-row-block[data-row-category]");
  const searchInput = document.getElementById("itemsSearchInput");
  const noResultsEl = document.getElementById("itemsNoResults");
  const resetBtn = document.getElementById("itemsResetBtn");

  if (!rowBlocks.length) return;

  let activeRow = "all";

  const applyItemsFilter = () => {
    const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
    let totalVisibleCards = 0;

    rowBlocks.forEach((block) => {
      const blockCat = block.dataset.rowCategory || "";
      const matchesBlock = activeRow === "all" || blockCat === activeRow;
      let blockVisibleCards = 0;

      block.querySelectorAll(".pet-card-clickable").forEach((card) => {
        const text = (card.dataset.petName || card.textContent || "").toLowerCase();
        const showCard = matchesBlock && (!query || text.includes(query));
        card.hidden = !showCard;
        if (showCard) {
          blockVisibleCards += 1;
          totalVisibleCards += 1;
        }
      });

      block.hidden = blockVisibleCards === 0;
    });

    if (noResultsEl) {
      noResultsEl.hidden = totalVisibleCards > 0;
    }
  };

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeRow = btn.dataset.rowFilter || "all";
      filterBtns.forEach((b) => {
        const isCurrent = b === btn;
        b.classList.toggle("active", isCurrent);
        b.setAttribute("aria-pressed", String(isCurrent));
      });
      applyItemsFilter();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", applyItemsFilter);
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      activeRow = "all";
      if (searchInput) searchInput.value = "";
      filterBtns.forEach((b) => {
        const isAll = b.dataset.rowFilter === "all";
        b.classList.toggle("active", isAll);
        b.setAttribute("aria-pressed", String(isAll));
      });
      applyItemsFilter();
    });
  }
}

/* ==========================================================================
   9. Live Store Hours (IST 10:30 AM – 8:30 PM) & Horizontal Row Scrollers
   ========================================================================== */
function initLiveStoreHours() {
  const badge = document.getElementById("storeStatusBadge");
  if (!badge) return;

  const updateBadge = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).formatToParts(new Date());

    const hh = Number(parts.find((p) => p.type === "hour")?.value || 0);
    const mm = Number(parts.find((p) => p.type === "minute")?.value || 0);
    const totalMinutes = hh * 60 + mm;

    // 10:30 AM (630) to 8:30 PM (1230)
    const isOpen = totalMinutes >= 630 && totalMinutes < 1230;
    badge.textContent = isOpen ? "Open Now · Closes 8:30 PM" : "Closed · Opens 10:30 AM";
    badge.className = isOpen ? "status-pill-open" : "status-pill-closed";
  };

  updateBadge();
  setInterval(updateBadge, 60000);
}

function initHorizontalRowScrollers() {
  document.querySelectorAll(".row-scroll-btn[data-scroll-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.scrollTarget;
      const track = targetId ? document.getElementById(targetId) : null;
      if (!track) return;

      const maxScroll = track.scrollWidth - track.clientWidth;
      if (track.scrollLeft >= maxScroll - 12) {
        track.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        track.scrollBy({ left: 460, behavior: "smooth" });
      }
    });
  });
}


/* ==========================================================================
   Shared Storage, Validation & Formatting Helpers
   ========================================================================== */
function readStorageList(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStorageList(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function formatINR(amount) {
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function isValidPhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10;
}

function isFutureOrTodayDate(value) {
  if (!value) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const picked = new Date(`${value}T00:00:00`);
  return !Number.isNaN(picked.getTime()) && picked >= today;
}

function formatReadableDate(isoDate) {
  if (!isoDate) return "";
  const dateObj = new Date(`${isoDate}T00:00:00`);
  return dateObj.toLocaleDateString("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}


function validateRules(rules) {
  let allValid = true;
  let firstInvalidField = null;

  rules.forEach(({ id, errId, check, msg }) => {
    const field = document.getElementById(id);
    const errEl = document.getElementById(errId);
    if (!field) return;

    const valid = check(field.value);
    if (!valid) {
      allValid = false;
      field.classList.add("is-invalid");
      field.setAttribute("aria-invalid", "true");
      if (errEl) errEl.textContent = msg;
      if (!firstInvalidField) firstInvalidField = field;
    } else {
      clearSingleFieldError(field, errEl);
    }

    if (!field.dataset.boundClear) {
      field.dataset.boundClear = "true";
      const clearEvent = field.tagName === "SELECT" || field.type === "date" ? "change" : "input";
      field.addEventListener(clearEvent, () => {
        if (check(field.value)) {
          clearSingleFieldError(field, errEl);
        }
      });
    }
  });

  if (firstInvalidField) {
    firstInvalidField.focus();
  }

  return allValid;
}

function clearSingleFieldError(field, errEl) {
  field.classList.remove("is-invalid");
  field.removeAttribute("aria-invalid");
  if (errEl) errEl.textContent = "";
}

function clearFormErrors(form) {
  if (!form) return;
  form.querySelectorAll(".is-invalid").forEach((el) => {
    el.classList.remove("is-invalid");
    el.removeAttribute("aria-invalid");
  });
  form.querySelectorAll(".field-error").forEach((el) => {
    el.textContent = "";
  });
}
function initImageFallbacks() {
  const FALLBACK_SRC = "assets/kumar-aquariums-brodipet-guntur-aquarium-fish-dealers-jghw8sfxql.jpg";
  const applyFallback = (img) => {
    if (!img || img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = "true";
    img.src = FALLBACK_SRC;
  };

  document.querySelectorAll("img").forEach((img) => {
    img.addEventListener("error", () => applyFallback(img));
    if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) {
      applyFallback(img);
    }
  });
}