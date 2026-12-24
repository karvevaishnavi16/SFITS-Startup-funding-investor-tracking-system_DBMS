(() => {
  const authCard = document.getElementById("authCard");
  const entryDirection = sessionStorage.getItem("auth-entry");

  if (authCard) {
    const isSignup = Boolean(document.getElementById("signupForm"));
    authCard.classList.add(
      isSignup
        ? (entryDirection === "from-login" ? "auth-card-enter-right" : "auth-card-enter-left")
        : (entryDirection === "from-signup" ? "auth-card-enter-left" : "auth-card-enter-right")
    );
    sessionStorage.removeItem("auth-entry");

    document.querySelectorAll("[data-auth-switch]").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        const toSignup = link.dataset.authSwitch === "signup";
        sessionStorage.setItem("auth-entry", toSignup ? "from-login" : "from-signup");
        authCard.classList.remove("auth-card-enter-left", "auth-card-enter-right");
        authCard.classList.add(toSignup ? "auth-card-exit-left" : "auth-card-exit-right");
        setTimeout(() => { window.location.href = link.href; }, 420);
      });
    });
  }

  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = loginForm.querySelector('button[type="submit"]');
      const originalText = button.textContent.trim();
      button.disabled = true;
      button.textContent = "Signing in...";
      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: document.getElementById("email").value.trim(),
            password: document.getElementById("password").value
          })
        });
        const result = await response.json();
        if (!response.ok || !result.success || !result.data) {
          throw new Error(result.message || "Unable to sign in.");
        }

        // Confirm the HttpOnly cookie created by login is accepted by the session API.
        const sessionResponse = await fetch("/api/auth/me", { credentials: "same-origin" });
        const session = await sessionResponse.json();
        if (!sessionResponse.ok || !session.success || session.data.user_id !== result.data.user_id) {
          throw new Error("The login session could not be verified.");
        }
        if (session.data.role === "investor") window.location.href = "investor_dashboard.html";
        else if (session.data.role === "founder") window.location.href = "founder_dashboard.html";
        else throw new Error("Invalid account role.");
      } catch (error) {
        alert(error.message || "Server error. Make sure the backend is running.");
      } finally {
        button.disabled = false;
        button.textContent = originalText;
      }
    });
  }

  const signupForm = document.getElementById("signupForm");
  if (signupForm) {
    signupForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = signupForm.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: document.getElementById("username").value.trim(),
            email: document.getElementById("email").value.trim(),
            password: document.getElementById("password").value,
            role: document.getElementById("role").value
          })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Unable to create account.");
        alert(result.message || "Account created successfully!");
        window.location.href = "login.html";
      } catch (error) {
        alert(error.message || "Server error. Make sure the backend is running.");
      } finally {
        button.disabled = false;
      }
    });
  }

  if (document.documentElement.dataset.logoutPage === "true") {
    fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" })
      .finally(() => { window.location.replace("login.html"); });
  }
})();
