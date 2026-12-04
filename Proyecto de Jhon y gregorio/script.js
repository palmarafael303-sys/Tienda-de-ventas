
// =============================================
// JYG SPORT - TIENDA DEPORTIVA MULTIMARCA
// FIREBASE AUTHENTICATION Y FIRESTORE
// =============================================

import { initializeApp } from
"https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    updateProfile
} from
"https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    getDoc,
    doc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    serverTimestamp
} from
"https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";


// =============================================
// 1. CONFIGURACION FIREBASE
// =============================================

const firebaseConfig = {
  apiKey: "AIzaSyBXfpsLeQf2biFr3mlTfNeEI40_ergtoHU",
  authDomain: "proyecto-jyg-sport.firebaseapp.com",
  projectId: "proyecto-jyg-sport",
  storageBucket: "proyecto-jyg-sport.firebasestorage.app",
  messagingSenderId: "247114765099",
  appId: "1:247114765099:web:7e4a0572dbe4b108aa6b6e",
  measurementId: "G-RBBS7KR0PS"
};
const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);


// =============================================
// 2. REFERENCIAS HTML
// =============================================

const $ = id => document.getElementById(id);

const authSection = $("authSection");
const authForm = $("authForm");
const authMessage = $("authMessage");

const adminPanel = $("adminPanel");
const productForm = $("productForm");

let isRegister = false;
let currentUser = null;
let isAdmin = false;
let products = [];
let unsubscribeProducts = null;


// =============================================
// 3. FUNCIONES AUXILIARES
// =============================================

function showMessage(element, message, type = "success") {
    element.textContent = message;
    element.className = "message " + type;
}

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function formatPrice(price) {
    return Number(price).toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    });
}

function toggle(element, show) {
    element.classList.toggle("hidden", !show);
}


// =============================================
// 4. ABRIR Y CERRAR AUTENTICACION
// =============================================

$("btnLogin").addEventListener("click", () => {
    openAuth(false);
});

$("btnRegister").addEventListener("click", () => {
    openAuth(true);
});

$("closeAuth").addEventListener("click", () => {
    toggle(authSection, false);
});

function openAuth(register) {

    isRegister = register;

    $("authTitle").textContent = register
        ? "Crear cuenta"
        : "Iniciar sesión";

    $("authDescription").textContent = register
        ? "Regístrate en JYG SPORT."
        : "Ingresa a tu cuenta deportiva.";

    $("authButtonText").textContent = register
        ? "Registrarme"
        : "Ingresar";

    $("authName").classList.toggle("hidden", !register);
    $("nameLabel").classList.toggle("hidden", !register);

    $("authName").required = register;

    $("authSwitch").innerHTML = register
        ? '¿Ya tienes cuenta? <button type="button" id="switchAuth" class="text-btn">Inicia sesión</button>'
        : '¿No tienes cuenta? <button type="button" id="switchAuth" class="text-btn">Regístrate aquí</button>';

    $("switchAuth").addEventListener("click", () => {
        openAuth(!isRegister);
    });

    authForm.reset();
    authMessage.textContent = "";

    toggle(authSection, true);
}


// =============================================
// 5. REGISTRO E INICIO DE SESION
// =============================================

authForm.addEventListener("submit", async (e) => {

    e.preventDefault();

    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;
    const name = $("authName").value.trim();

    try {

        if (!email || !password || (isRegister && !name)) {
            throw new Error("Completa todos los campos.");
        }

        if (password.length < 6) {
            throw new Error("La contraseña debe tener mínimo 6 caracteres.");
        }

        if (isRegister) {

            const credential = await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );

            await updateProfile(credential.user, {
                displayName: name
            });

            showMessage(
                authMessage,
                "¡Cuenta creada correctamente!",
                "success"
            );

        } else {

            await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            showMessage(
                authMessage,
                "Inicio de sesión exitoso.",
                "success"
            );
        }

        setTimeout(() => {
            toggle(authSection, false);
        }, 700);

    } catch (error) {

        console.error(error);

        const errors = {
            "auth/email-already-in-use": "Este correo ya está registrado.",
            "auth/invalid-email": "El correo electrónico no es válido.",
            "auth/invalid-credential": "Correo o contraseña incorrectos.",
            "auth/weak-password": "La contraseña es demasiado débil.",
            "auth/network-request-failed": "Revisa tu conexión a internet."
        };

        showMessage(
            authMessage,
            errors[error.code] || error.message,
            "error"
        );
    }
});


// =============================================
// 6. CONTROL DE SESION Y PERMISOS
// =============================================

onAuthStateChanged(auth, async (user) => {

    currentUser = user;
    isAdmin = false;

    if (user) {

        $("userInfo").textContent =
            user.displayName || user.email;

        toggle($("btnLogin"), false);
        toggle($("btnRegister"), false);
        toggle($("btnLogout"), true);

        try {

            const roleRef = doc(db, "roles", user.uid);
            const roleSnapshot = await getDoc(roleRef);

            isAdmin = roleSnapshot.exists() &&
                roleSnapshot.data().role === "admin";

        } catch (error) {

            console.error("Error verificando permisos:", error);
            isAdmin = false;
        }

    } else {

        $("userInfo").textContent = "Invitado";

        toggle($("btnLogin"), true);
        toggle($("btnRegister"), true);
        toggle($("btnLogout"), false);

        isAdmin = false;
    }

    toggle(adminPanel, Boolean(user && isAdmin));

    renderAdminProducts();
});


// =============================================
// 7. CERRAR SESION
// =============================================

$("btnLogout").addEventListener("click", async () => {

    try {

        await signOut(auth);

        toggle(adminPanel, false);

        alert("Sesión cerrada correctamente.");

    } catch (error) {

        alert("No se pudo cerrar la sesión: " + error.message);
    }
});


// =============================================
// 8. CONSULTAR PRODUCTOS EN FIRESTORE
// =============================================

function listenProducts() {

    const productsRef = collection(db, "productos");

    if (unsubscribeProducts) {
        unsubscribeProducts();
    }

    $("catalogMessage").textContent = "Cargando productos...";

    unsubscribeProducts = onSnapshot(
        productsRef,

        (snapshot) => {

            products = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            renderProducts();
            renderAdminProducts();

            $("catalogMessage").textContent =
                products.length > 0
                    ? "Productos disponibles: " + products.length
                    : "Aún no hay productos registrados.";

        },

        (error) => {

            console.error(error);

            $("catalogMessage").textContent =
                "No se pudo cargar el catálogo. Revisa Firebase.";
        }
    );
}

listenProducts();


// =============================================
// 9. MOSTRAR CATALOGO
// =============================================

function renderProducts() {

    const list = $("productList");

    const search = $("searchProduct").value.toLowerCase().trim();

    const category = $("filterCategory").value;

    const filtered = products.filter(product => {

        const matchesSearch =
            (product.nombre || "").toLowerCase().includes(search) ||
            (product.marca || "").toLowerCase().includes(search) ||
            (product.descripcion || "").toLowerCase().includes(search);

        const matchesCategory =
            !category || product.categoria === category;

        return matchesSearch && matchesCategory;
    });

    list.innerHTML = "";

    toggle($("emptyCatalog"), filtered.length === 0);

    filtered.forEach(product => {

        const card = document.createElement("article");

        card.className = "product-card";

        card.innerHTML = `
            <img
                src="${escapeHTML(product.imagen)}"
                alt="${escapeHTML(product.nombre)}"
                onerror="this.src='https://placehold.co/400x400?text=Deporte'"
            >

            <div class="product-info">

                <span class="product-category">
                    ${escapeHTML(product.categoria)}
                </span>

                <h3>${escapeHTML(product.nombre)}</h3>

                <p class="brand">
                    ${escapeHTML(product.marca)}
                </p>

                <p class="price">
                    ${formatPrice(product.precio)}
                </p>

                <button class="btn btn-primary full"
                    data-detail="${escapeHTML(product.id)}">
                    Ver producto
                </button>

            </div>
        `;

        list.appendChild(card);
    });
}

$("searchProduct").addEventListener("input", renderProducts);

$("filterCategory").addEventListener("change", renderProducts);


// =============================================
// 10. VER DETALLE DEL PRODUCTO
// =============================================

$("productList").addEventListener("click", (e) => {

    const button = e.target.closest("[data-detail]");

    if (!button) return;

    const product = products.find(
        p => p.id === button.dataset.detail
    );

    if (!product) return;

    $("detailName").textContent = product.nombre;
    $("detailCategory").textContent = product.categoria;
    $("detailDescription").textContent = product.descripcion;
    $("detailPrice").textContent = formatPrice(product.precio);
    $("detailStock").textContent =
        "Unidades disponibles: " + product.stock;

    $("detailImage").src = product.imagen;

    toggle($("productDetail"), true);
});

$("closeDetail").addEventListener("click", () => {
    toggle($("productDetail"), false);
});


// =============================================
// 11. VALIDAR PERMISOS DE ADMINISTRADOR
// =============================================

function requireAdmin() {

    if (!currentUser || !isAdmin) {
        throw new Error(
            "No tienes permisos para administrar los productos."
        );
    }
}


// =============================================
// 12. AGREGAR Y EDITAR PRODUCTOS
// =============================================

productForm.addEventListener("submit", async (e) => {

    e.preventDefault();

    try {

        requireAdmin();

        const id = $("productId").value;

        const nombre = $("productName").value.trim();
        const marca = $("productBrand").value.trim();
        const categoria = $("productCategory").value;
        const descripcion = $("productDescription").value.trim();
        const precio = Number($("productPrice").value);
        const stock = Number($("productStock").value);
        const imagen = $("productImage").value.trim();

        if (
            !nombre || !marca || !categoria ||
            !descripcion || !imagen ||
            !Number.isFinite(precio) || precio <= 0 ||
            !Number.isInteger(stock) || stock < 0
        ) {
            throw new Error("Verifica todos los datos del producto.");
        }

        const data = {
            nombre,
            marca,
            categoria,
            descripcion,
            precio,
            stock,
            imagen
        };

        if (id) {

            await updateDoc(doc(db, "productos", id), data);

            showMessage(
                $("productMessage"),
                "Producto actualizado correctamente.",
                "success"
            );

        } else {

            await addDoc(collection(db, "productos"), {
                ...data,
                fechaCreacion: serverTimestamp()
            });

            showMessage(
                $("productMessage"),
                "Producto agregado correctamente.",
                "success"
            );
        }

        resetProductForm();

    } catch (error) {

        console.error(error);

        showMessage(
            $("productMessage"),
            error.message,
            "error"
        );
    }
});


// =============================================
// 13. LISTAR PRODUCTOS EN ADMINISTRACION
// =============================================

function renderAdminProducts() {

    const list = $("adminProductList");

    list.innerHTML = "";

    if (!currentUser || !isAdmin) return;

    products.forEach(product => {

        const item = document.createElement("div");

        item.className = "admin-item";

        item.innerHTML = `
            <div>
                <strong>${escapeHTML(product.nombre)}</strong>
                <p>${formatPrice(product.precio)}</p>
            </div>

            <div class="admin-actions">

                <button class="btn btn-edit"
                    data-edit="${escapeHTML(product.id)}">
                    Editar
                </button>

                <button class="btn btn-delete"
                    data-delete="${escapeHTML(product.id)}">
                    Eliminar
                </button>

            </div>
        `;

        list.appendChild(item);
    });
}


// =============================================
// 14. EDITAR PRODUCTOS
// =============================================

$("adminProductList").addEventListener("click", (e) => {

    const button = e.target.closest("[data-edit]");

    if (!button) return;

    const product = products.find(
        p => p.id === button.dataset.edit
    );

    if (!product) return;

    $("productId").value = product.id;
    $("productName").value = product.nombre;
    $("productBrand").value = product.marca;
    $("productCategory").value = product.categoria;
    $("productDescription").value = product.descripcion;
    $("productPrice").value = product.precio;
    $("productStock").value = product.stock;
    $("productImage").value = product.imagen;

    $("productFormTitle").textContent = "Editar producto";

    $("saveProduct").textContent = "Guardar cambios";

    toggle($("cancelEdit"), true);

    $("productForm").scrollIntoView({
        behavior: "smooth"
    });
});


// =============================================
// 15. ELIMINAR PRODUCTOS
// =============================================

$("adminProductList").addEventListener("click", async (e) => {

    const button = e.target.closest("[data-delete]");

    if (!button) return;

    const id = button.dataset.delete;

    const product = products.find(p => p.id === id);

    if (!product) return;

    const confirmation = confirm(
        `¿Estás seguro de eliminar "${product.nombre}"?`
    );

    if (!confirmation) return;

    try {

        requireAdmin();

        await deleteDoc(doc(db, "productos", id));

        alert("Producto eliminado correctamente.");

    } catch (error) {

        alert("Error al eliminar: " + error.message);
    }
});


// =============================================
// 16. CANCELAR EDICION
// =============================================

function resetProductForm() {

    productForm.reset();

    $("productId").value = "";

    $("productFormTitle").textContent =
        "Agregar nuevo producto";

    $("saveProduct").textContent =
        "Guardar producto";

    toggle($("cancelEdit"), false);
}

$("cancelEdit").addEventListener("click", resetProductForm);
