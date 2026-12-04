import { auth, db } from "./firebase.js";
import {
    createUserWithEmailAndPassword, signInWithEmailAndPassword,
    signOut, onAuthStateChanged, updateProfile
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
function showMessage(el, msg, type="success") {
    if (!el) return;
    el.textContent = msg;
    el.className = "message " + type;
}
function toggle(el, show) { if (el) el.classList.toggle("hidden", !show); }

// ---------- Formulario (sirve en index, login y registro) ----------
function bindAuthForm() {
    const form = $("authForm");
    if (!form || form.dataset.bound === "true") return;
    form.dataset.bound = "true";

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const mode = form.dataset.mode || "login";
        const isRegister = mode === "register";
        const email = $("authEmail").value.trim();
        const password = $("authPassword").value;
        const name = isRegister ? ($("authName")?.value.trim() || "") : "";
        const msg = $("authMessage");

        try {
            if (!email || !password || (isRegister && !name))
                throw new Error("Completa todos los campos.");
            if (password.length < 6)
                throw new Error("La contraseña debe tener mínimo 6 caracteres.");

            if (isRegister) {
                const cred = await createUserWithEmailAndPassword(auth, email, password);
                await updateProfile(cred.user, { displayName: name });
                showMessage(msg, "¡Cuenta creada correctamente!", "success");
            } else {
                await signInWithEmailAndPassword(auth, email, password);
                showMessage(msg, "Inicio de sesión exitoso.", "success");
            }

            // Si estamos en index.html (modal), cerramos; si no, redirigimos
            const section = $("authSection");
            if (section) {
                setTimeout(() => section.classList.add("hidden"), 800);
            } else {
                setTimeout(() => { window.location.href = "index.html"; }, 900);
            }
        } catch (error) {
            const errors = {
                "auth/email-already-in-use": "Este correo ya está registrado.",
                "auth/invalid-email": "El correo electrónico no es válido.",
                "auth/invalid-credential": "Correo o contraseña incorrectos.",
                "auth/user-not-found": "No existe una cuenta con ese correo.",
                "auth/wrong-password": "Contraseña incorrecta.",
                "auth/weak-password": "La contraseña es demasiado débil.",
                "auth/network-request-failed": "Revisa tu conexión a internet."
            };
            showMessage(msg, errors[error.code] || error.message, "error");
        }
    });
}

// ---------- Estado de sesión ----------
export function initSessionUI() {
    onAuthStateChanged(auth, async (user) => {
        const userInfo = $("userInfo");
        const btnLogin = $("btnLogin");
        const btnRegister = $("btnRegister");
        const btnLogout = $("btnLogout");
        const navAdmin = $("navAdmin");

        let isAdmin = false;
        if (user) {
            if (userInfo) userInfo.textContent = user.displayName || user.email;
            toggle(btnLogin, false);
            toggle(btnRegister, false);
            toggle(btnLogout, true);
            try {
                const roleSnap = await getDoc(doc(db, "roles", user.uid));
                isAdmin = roleSnap.exists() && roleSnap.data().role === "admin";
            } catch (err) { console.error(err); }
        } else {
            if (userInfo) userInfo.textContent = "Invitado";
            toggle(btnLogin, true);
            toggle(btnRegister, true);
            toggle(btnLogout, false);
        }

        toggle(navAdmin, Boolean(user && isAdmin));
        window.__jygSession = { user, isAdmin };
        document.dispatchEvent(new CustomEvent("sessionReady"));

        if (document.body.classList.contains("admin-page")) {
            toggle($("adminPanel"), Boolean(user && isAdmin));
            toggle($("accessDenied"), !(user && isAdmin));
        }
    });

    const btnLogout = $("btnLogout");
    if (btnLogout) {
        btnLogout.addEventListener("click", async () => {
            try {
                await signOut(auth);
                alert("Sesión cerrada correctamente.");
                window.location.href = "index.html";
            } catch (e) { alert("No se pudo cerrar sesión: " + e.message); }
        });
    }

    bindAuthForm();
}

// En login.html / registro.html se ejecuta al cargar
document.addEventListener("DOMContentLoaded", bindAuthForm);