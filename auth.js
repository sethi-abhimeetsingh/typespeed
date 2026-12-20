/* Keyflow — Supabase Authentication & Profile Sync */

window.KeyflowAuth = (() => {
  const $ = (id) => document.getElementById(id);

  const state = {
    user: null,
    username: "",
    activeTab: "login",
    isSubmitting: false,
    isSigningUp: false,
    pendingProfileUser: null,
    onModalClose: null,
    onAuthChange: null,
    sessionReady: null
  };

  let el = {};

  function getClient() {
    return window.supabaseClient || (window.KeyflowSupabase && window.KeyflowSupabase.client) || null;
  }

  function cacheDOM() {
    el = {
      guestActions: $("auth-guest-actions"),
      userActions: $("auth-user-actions"),
      userBadge: $("auth-user-badge"),
      usernameText: $("auth-username"),
      loginOpenBtn: $("login-open-btn"),
      signupOpenBtn: $("signup-open-btn"),
      logoutBtn: $("logout-btn"),

      authModal: $("auth-modal"),
      authModalTitle: $("auth-modal-title"),
      tabLogin: $("auth-tab-login"),
      tabSignup: $("auth-tab-signup"),
      authError: $("auth-error"),

      loginForm: $("login-form"),
      loginEmail: $("login-email"),
      loginPassword: $("login-password"),
      loginSubmitBtn: $("login-submit-btn"),

      signupForm: $("signup-form"),
      signupUsername: $("signup-username"),
      signupEmail: $("signup-email"),
      signupPassword: $("signup-password"),
      signupSubmitBtn: $("signup-submit-btn"),

      blurOverlay: $("blur-overlay")
    };
  }

  /* ---------------- Error & Formatting Helpers ---------------- */

  function showError(msg) {
    if (!el.authError) return;
    el.authError.textContent = msg;
    el.authError.classList.remove("hidden");
  }

  function clearError() {
    if (!el.authError) return;
    el.authError.textContent = "";
    el.authError.classList.add("hidden");
  }

  function isDuplicateUsernameError(err) {
    if (!err) return false;
    if (err.code === "23505") return true;
    const text = `${err.message || ""} ${err.details || ""}`.toLowerCase();
    return text.includes("duplicate") || text.includes("unique") || text.includes("username");
  }

  function formatAuthError(err, fallback) {
    const raw = (err && err.message ? err.message : "").trim();
    const lower = raw.toLowerCase();
    if (!raw) return fallback;
    if (lower.includes("invalid login credentials")) {
      return "Incorrect email or password.";
    }
    if (lower.includes("already registered") || lower.includes("already exists")) {
      return "An account with this email already exists. Try logging in instead.";
    }
    if (lower.includes("password should be at least") || lower.includes("weak password")) {
      return "Password must be at least 6 characters.";
    }
    if (lower.includes("unable to validate email") || lower.includes("invalid format")) {
      return "Please enter a valid email address.";
    }
    if (lower.includes("rate limit")) {
      return "Too many attempts right now. Please wait a moment and try again.";
    }
    return raw;
  }

  function fallbackUsername(user) {
    if (!user) return "Player";
    const metaName = user.user_metadata && user.user_metadata.username;
    if (typeof metaName === "string" && metaName.trim()) {
      return metaName.trim();
    }
    if (user.email && user.email.includes("@")) {
      return user.email.split("@")[0];
    }
    return "Player";
  }

  /* ---------------- UI Rendering ---------------- */

  function renderHeader() {
    if (!el.guestActions || !el.userActions) return;
    if (state.user) {
      el.guestActions.classList.add("hidden");
      el.userActions.classList.remove("hidden");
      el.usernameText.textContent = state.username || fallbackUsername(state.user);
      el.userBadge.title = el.usernameText.textContent;
    } else {
      el.userActions.classList.add("hidden");
      el.guestActions.classList.remove("hidden");
      el.usernameText.textContent = "";
      el.userBadge.title = "";
    }
  }

  function resetPasswordVisibility() {
    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
      const input = $(btn.dataset.togglePassword);
      if (input) input.type = "password";
      btn.textContent = "Show";
      btn.setAttribute("aria-pressed", "false");
      btn.setAttribute("aria-label", "Show password");
    });
  }

  function switchTab(tab) {
    const next = tab === "signup" ? "signup" : "login";
    if (next === "login" && state.pendingProfileUser) {
      cleanupPendingSignup();
    }

    state.activeTab = next;
    clearError();

    const isLogin = next === "login";
    el.tabLogin.classList.toggle("active", isLogin);
    el.tabLogin.setAttribute("aria-selected", String(isLogin));
    el.tabSignup.classList.toggle("active", !isLogin);
    el.tabSignup.setAttribute("aria-selected", String(!isLogin));

    el.loginForm.classList.toggle("hidden", !isLogin);
    el.signupForm.classList.toggle("hidden", isLogin);
    el.authModalTitle.textContent = isLogin ? "Log In" : "Create Account";

    requestAnimationFrame(() => {
      if (isLogin) {
        el.loginEmail.focus();
      } else {
        el.signupUsername.focus();
      }
    });
  }

  function openModal(tab = "login") {
    if (!el.authModal) return;
    if (el.blurOverlay) {
      el.blurOverlay.classList.add("hidden");
    }
    el.authModal.classList.remove("hidden");
    switchTab(tab);
  }

  function closeModal() {
    if (!el.authModal || el.authModal.classList.contains("hidden")) return;
    if (state.pendingProfileUser) {
      cleanupPendingSignup();
    }
    el.authModal.classList.add("hidden");
    clearError();
    resetPasswordVisibility();
    if (typeof state.onModalClose === "function") {
      state.onModalClose();
    }
  }

  function isModalOpen() {
    return Boolean(el.authModal && !el.authModal.classList.contains("hidden"));
  }

  function cleanupPendingSignup() {
    state.pendingProfileUser = null;
    const client = getClient();
    if (client) {
      client.auth.signOut().catch(() => {});
    }
  }

  /* ---------------- Supabase Profile & Auth Actions ---------------- */

  async function fetchProfileUsername(user) {
    const client = getClient();
    if (!client || !user) return fallbackUsername(user);

    try {
      const { data, error } = await client
        .from("profiles")
        .select("username")
        .eq("id", user.id)
        .maybeSingle();

      if (!error && data && typeof data.username === "string" && data.username.trim()) {
        return data.username.trim();
      }
    } catch {
      // fall back to user metadata/email if profile lookup fails
    }

    return fallbackUsername(user);
  }

  function notifyAuthChange() {
    if (typeof state.onAuthChange === "function") {
      state.onAuthChange(state.user, state.username);
    }
  }

  async function syncSessionUser(session) {
    if (!session || !session.user) {
      state.user = null;
      state.username = "";
      renderHeader();
      notifyAuthChange();
      return;
    }
    state.user = session.user;
    state.username = await fetchProfileUsername(session.user);
    renderHeader();
    notifyAuthChange();
  }

  async function handleLogin(e) {
    e.preventDefault();
    if (state.isSubmitting) return;
    clearError();

    const email = el.loginEmail.value.trim();
    const password = el.loginPassword.value;

    if (!email || !email.includes("@")) {
      showError("Please enter a valid email address.");
      el.loginEmail.focus();
      return;
    }
    if (!password) {
      showError("Please enter your password.");
      el.loginPassword.focus();
      return;
    }

    const client = getClient();
    if (!client) {
      showError("Authentication service is unavailable. You can still type in guest mode.");
      return;
    }

    state.isSubmitting = true;
    el.loginSubmitBtn.disabled = true;
    el.loginSubmitBtn.textContent = "Logging in...";

    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        showError(formatAuthError(error, "Could not log in. Please try again."));
        return;
      }
      if (!data || !data.user) {
        showError("Could not log in. Please try again.");
        return;
      }

      state.user = data.user;
      state.username = await fetchProfileUsername(data.user);
      renderHeader();
      notifyAuthChange();
      el.loginForm.reset();
      closeModal();
    } catch {
      showError("Network error while logging in. Please try again.");
    } finally {
      state.isSubmitting = false;
      el.loginSubmitBtn.disabled = false;
      el.loginSubmitBtn.textContent = "Log In";
    }
  }

  async function handleSignUp(e) {
    e.preventDefault();
    if (state.isSubmitting) return;
    clearError();

    const username = el.signupUsername.value.trim();
    const email = el.signupEmail.value.trim();
    const password = el.signupPassword.value;

    if (!username) {
      showError("Please enter a username.");
      el.signupUsername.focus();
      return;
    }
    if (!email || !email.includes("@")) {
      showError("Please enter a valid email address.");
      el.signupEmail.focus();
      return;
    }
    if (!password) {
      showError("Please enter a password.");
      el.signupPassword.focus();
      return;
    }
    if (password.length < 6) {
      showError("Password must be at least 6 characters.");
      el.signupPassword.focus();
      return;
    }

    const client = getClient();
    if (!client) {
      showError("Authentication service is unavailable. You can still type in guest mode.");
      return;
    }

    state.isSubmitting = true;
    state.isSigningUp = true;
    el.signupSubmitBtn.disabled = true;
    el.signupSubmitBtn.textContent = "Creating account...";

    try {
      let user = null;
      let hasSession = false;

      if (
        state.pendingProfileUser &&
        state.pendingProfileUser.email.toLowerCase() === email.toLowerCase()
      ) {
        user = state.pendingProfileUser.user;
        hasSession = true;
      } else {
        if (state.pendingProfileUser) {
          state.pendingProfileUser = null;
          await client.auth.signOut().catch(() => {});
        }

        // Pre-check username availability before creating an auth account
        const { data: existingProfile, error: lookupError } = await client
          .from("profiles")
          .select("id")
          .eq("username", username)
          .maybeSingle();

        if (!lookupError && existingProfile) {
          showError("That username is already taken. Please choose another.");
          el.signupUsername.focus();
          return;
        }

        const { data, error: signUpError } = await client.auth.signUp({
          email,
          password,
          options: {
            data: { username }
          }
        });

        if (signUpError) {
          showError(formatAuthError(signUpError, "Could not create account."));
          return;
        }

        if (!data || !data.user) {
          showError("Could not create account. Please try again.");
          return;
        }

        if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          showError("An account with this email already exists. Try logging in instead.");
          return;
        }

        user = data.user;
        hasSession = Boolean(data.session);
      }

      const { error: profileError } = await client
        .from("profiles")
        .upsert({ id: user.id, username }, { onConflict: "id" });

      if (profileError) {
        if (isDuplicateUsernameError(profileError)) {
          if (hasSession) {
            state.pendingProfileUser = { user, email };
          }
          showError("That username is already taken. Please choose another.");
          el.signupUsername.focus();
          return;
        }
        if (hasSession) {
          await client.auth.signOut().catch(() => {});
        }
        showError(profileError.message || "Could not save your profile. Please try again.");
        return;
      }

      state.pendingProfileUser = null;
      state.user = user;
      state.username = username;
      renderHeader();
      notifyAuthChange();
      el.signupForm.reset();
      closeModal();
    } catch {
      showError("Network error while creating account. Please try again.");
    } finally {
      state.isSubmitting = false;
      state.isSigningUp = false;
      el.signupSubmitBtn.disabled = false;
      el.signupSubmitBtn.textContent = "Create Account";
    }
  }

  async function handleLogout() {
    const client = getClient();
    el.logoutBtn.disabled = true;

    try {
      if (client) {
        await client.auth.signOut();
      }
    } catch {
      // ignore signOut errors and reset local state
    } finally {
      state.pendingProfileUser = null;
      state.user = null;
      state.username = "";
      renderHeader();
      notifyAuthChange();
      el.logoutBtn.disabled = false;
      if (typeof state.onModalClose === "function") {
        state.onModalClose();
      }
    }
  }

  const activeSavePromises = new Set();

  async function resolveScoreContext() {
    if (state.sessionReady) {
      try {
        await state.sessionReady;
      } catch {
        // ignore session initialization errors and check current user state
      }
    }

    const user = state.user;
    if (!user || !user.id) {
      return { status: "guest" };
    }

    const client = getClient();
    if (!client) {
      return {
        status: "error",
        error: "Score service is unavailable right now."
      };
    }

    return { status: "ready", user, client };
  }

  async function saveScore({ wpm, accuracy, createdAt } = {}) {
    const ctx = await resolveScoreContext();
    if (ctx.status !== "ready") return ctx;

    const payload = {
      user_id: ctx.user.id,
      wpm: Math.max(0, Math.round(Number(wpm) || 0)),
      accuracy: Math.max(0, Math.min(100, Math.round(Number(accuracy) || 0))),
      created_at: createdAt || new Date().toISOString()
    };

    const runSave = (async () => {
      try {
        const { error } = await ctx.client.from("scores").insert(payload);
        if (error) {
          return {
            status: "error",
            error: error.message || "Could not save score."
          };
        }
        return { status: "saved", score: payload };
      } catch (err) {
        return {
          status: "error",
          error: (err && err.message) || "Network error while saving score."
        };
      }
    })();

    activeSavePromises.add(runSave);
    try {
      return await runSave;
    } finally {
      activeSavePromises.delete(runSave);
    }
  }

  async function fetchScores() {
    if (activeSavePromises.size > 0) {
      await Promise.allSettled([...activeSavePromises]);
    }

    const ctx = await resolveScoreContext();
    if (ctx.status === "guest") {
      return { status: "guest", scores: [] };
    }
    if (ctx.status !== "ready") return ctx;

    try {
      const { data, error } = await ctx.client
        .from("scores")
        .select("id, user_id, wpm, accuracy, created_at")
        .eq("user_id", ctx.user.id)
        .order("created_at", { ascending: false });

      if (error) {
        return {
          status: "error",
          error: error.message || "Could not load your history."
        };
      }

      return {
        status: "ok",
        scores: Array.isArray(data) ? data : []
      };
    } catch (err) {
      return {
        status: "error",
        error: (err && err.message) || "Network error while loading your history."
      };
    }
  }

  async function deleteScore(scoreId) {
    const ctx = await resolveScoreContext();
    if (ctx.status === "guest") {
      return {
        status: "error",
        error: "You must be signed in to delete a score."
      };
    }
    if (ctx.status !== "ready") return ctx;

    if (scoreId === undefined || scoreId === null || scoreId === "") {
      return {
        status: "error",
        error: "Invalid score ID."
      };
    }

    try {
      const { error } = await ctx.client
        .from("scores")
        .delete()
        .eq("id", scoreId)
        .eq("user_id", ctx.user.id);

      if (error) {
        return {
          status: "error",
          error: error.message || "Could not delete score."
        };
      }

      return { status: "deleted", id: scoreId };
    } catch (err) {
      return {
        status: "error",
        error: (err && err.message) || "Network error while deleting score."
      };
    }
  }

  /* ---------------- Event Wiring ---------------- */

  function bindEvents() {
    el.loginOpenBtn.addEventListener("click", () => openModal("login"));
    el.signupOpenBtn.addEventListener("click", () => openModal("signup"));
    el.logoutBtn.addEventListener("click", handleLogout);

    el.tabLogin.addEventListener("click", () => switchTab("login"));
    el.tabSignup.addEventListener("click", () => switchTab("signup"));

    el.loginForm.addEventListener("submit", handleLogin);
    el.signupForm.addEventListener("submit", handleSignUp);

    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = $(btn.dataset.togglePassword);
        if (!input) return;
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.textContent = show ? "Hide" : "Show";
        btn.setAttribute("aria-pressed", String(show));
        btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
        input.focus();
      });
    });

    el.authModal.addEventListener("click", (e) => {
      if (e.target === el.authModal) {
        closeModal();
      }
    });
  }

  function init({ onModalClose, onAuthChange } = {}) {
    cacheDOM();
    state.onModalClose = typeof onModalClose === "function" ? onModalClose : null;
    state.onAuthChange = typeof onAuthChange === "function" ? onAuthChange : null;
    renderHeader();
    bindEvents();

    const client = getClient();
    if (!client) return;

    client.auth.onAuthStateChange((event, session) => {
      if (state.isSigningUp || state.pendingProfileUser) return;
      if (event === "SIGNED_OUT" || !session || !session.user) {
        state.user = null;
        state.username = "";
        renderHeader();
        notifyAuthChange();
        return;
      }
      syncSessionUser(session);
    });

    state.sessionReady = client.auth
      .getSession()
      .then(({ data }) => {
        if (state.isSigningUp || state.pendingProfileUser) return;
        if (data && data.session) {
          return syncSessionUser(data.session);
        }
      })
      .catch(() => {
        // guest mode remains active
      });
  }

  return {
    init,
    openModal,
    closeModal,
    isModalOpen,
    saveScore,
    fetchScores,
    deleteScore,
    getUser: () => state.user,
    getUsername: () => state.username
  };
async function fetchTopScores(limit = 10) {
  const client = ctx?.client || window.supabaseClient;
  const { data: scores, error } = await client
    .from("scores")
    .select("user_id, wpm, accuracy, created_at")
    .order("wpm", { ascending: false })
    .limit(limit);

  if (error) return { scores: [], profiles: [], error };

  const userIds = [...new Set((scores || []).map((r) => r.user_id).filter(Boolean))];
  if (userIds.length === 0) return { scores: [], profiles: [], error: null };

  const { data: profiles } = await client
    .from("profiles")
    .select("id, username")
    .in("id", userIds);

  return { scores: scores || [], profiles: profiles || [], error: null };
}

})();

window.fetchTopScores = fetchTopScores;
