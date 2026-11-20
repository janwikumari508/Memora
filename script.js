/* =====================================================
   MEMORA - APPLICATION SHELL & UTILITIES
   ===================================================== */

document.addEventListener("DOMContentLoaded", function () {
    "use strict";

    /* =================================================
       THEME TOGGLE (DARK / LIGHT MODE)
    ================================================= */
    const themeToggle = document.getElementById("themeToggle");
    const themeIcon = document.getElementById("themeIcon");
    const themeText = document.getElementById("themeText");

    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "dark") {
        document.documentElement.classList.add("dark-mode");
        updateThemeUI(true);
    } else {
        document.documentElement.classList.remove("dark-mode");
        updateThemeUI(false);
    }

    if (themeToggle) {
        themeToggle.addEventListener("click", function () {
            const isDark = document.documentElement.classList.toggle("dark-mode");
            localStorage.setItem("theme", isDark ? "dark" : "light");
            updateThemeUI(isDark);
        });
    }

    function updateThemeUI(isDark) {
        if (!themeIcon || !themeText) return;
        if (isDark) {
            themeIcon.textContent = "☀️";
            themeText.textContent = "Light Mode";
            if (themeToggle) themeToggle.setAttribute("aria-pressed", "true");
        } else {
            themeIcon.textContent = "🌙";
            themeText.textContent = "Dark Mode";
            if (themeToggle) themeToggle.setAttribute("aria-pressed", "false");
        }
    }

    /* =================================================
       LOADING PAGE REDIRECT LOGIC
    ================================================= */
    const loadingPage = document.getElementById("loading-page");
    if (loadingPage) {
        setTimeout(function () {
            window.location.href = "home.html";
        }, 1800);
    }

    /* =================================================
       ACTIVE NAVIGATION HIGHLIGHT
    ================================================= */
    const currentPath = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".navigation .nav-item").forEach(function (navLink) {
        const href = navLink.getAttribute("href");
        if (href && href === currentPath) {
            navLink.classList.add("active");
        }
    });
});
