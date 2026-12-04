import { initSessionUI } from "./auth.js";
import { initProductos, listenProducts, renderProducts } from "./productos.js";

const $ = id => document.getElementById(id);

document.addEventListener("DOMContentLoaded", () => {

    initSessionUI();
    initProductos();
    listenProducts();

    // Botones de categoría → scroll + filtro
    document.querySelectorAll(".category-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const cat = btn.dataset.categoria;
            const select = $("filterCategory");
            if (select) select.value = cat;
            const search = $("searchProduct");
            if (search) search.value = "";
            renderProducts();
            document.querySelectorAll(".category-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            $("catalogo")?.scrollIntoView({ behavior: "smooth" });
        });
    });

    const filter = $("filterCategory");
    if (filter) {
        filter.addEventListener("change", () => {
            document.querySelectorAll(".category-btn").forEach(b => b.classList.remove("active"));
        });
    }

    // Modal de autenticación (solo en index.html)
    const authSection = $("authSection");
    const authForm = $("authForm");
    const authTitle = $("authTitle");
    const authDescription = $("authDescription");
    const authButtonText = $("authButtonText");
    const authName = $("authName");
    const nameLabel = $("nameLabel");
    const authSwitch = $("authSwitch");
    const authMessage = $("authMessage");
    const btnLogin = $("btnLogin");
    const btnRegister = $("btnRegister");
    const closeAuth = $("closeAuth");

    if (!authSection) return;

    let isRegisterMode = false;

    function openModal(register) {
        isRegisterMode = register;
        authTitle.textContent = register ? "Crear cuenta" : "Iniciar sesión";
        authDescription.textContent = register
            ? "Regístrate en JYG SPORT."
            : "Ingresa a tu cuenta deportiva.";
        authButtonText.textContent = register ? "Registrarme" : "Ingresar";
        authName.classList.toggle("hidden", !register);
        nameLabel.classList.toggle("hidden", !register);
        authName.required = register;
        authForm.dataset.mode = register ? "register" : "login";
        authSwitch.innerHTML = register
            ? '¿Ya tienes cuenta? <button type="button" class="text-btn" id="switchAuth">Inicia sesión</button>'
            : '¿No tienes cuenta? <button type="button" class="text-btn" id="switchAuth">Regístrate aquí</button>';
        $("switchAuth").addEventListener("click", () => openModal(!isRegisterMode));
        authForm.reset();
        authMessage.textContent = "";
        authSection.classList.remove("hidden");
    }

    if (btnLogin) btnLogin.addEventListener("click", () => openModal(false));
    if (btnRegister) btnRegister.addEventListener("click", () => openModal(true));
    if (closeAuth) closeAuth.addEventListener("click", () => authSection.classList.add("hidden"));
});