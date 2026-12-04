import { db } from "./firebase.js";
import {
    collection, addDoc, doc, updateDoc, deleteDoc, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js";

const $ = id => document.getElementById(id);
const CATEGORIAS = ["Calzado deportivo","Ropa deportiva","Balones","Entrenamiento","Accesorios"];
const IMAGEN_RESPALDO = "https://placehold.co/400x400?text=Deporte";

let products = [];
let unsubscribeProducts = null;

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, c => ({
        "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
    })[c]);
}
function formatPrice(price) {
    return Number(price).toLocaleString("es-CO", { style:"currency", currency:"COP", maximumFractionDigits:0 });
}
function toggle(el, show) { if (el) el.classList.toggle("hidden", !show); }
function showMessage(el, msg, type="success") {
    if (!el) return;
    el.textContent = msg;
    el.className = "message " + type;
}

export function listenProducts() {
    const list = $("productList");
    if (!list) return;

    const catalogMessage = $("catalogMessage");
    if (catalogMessage) catalogMessage.textContent = "Cargando productos...";

    if (unsubscribeProducts) unsubscribeProducts();

    unsubscribeProducts = onSnapshot(
        collection(db, "productos"),
        (snapshot) => {
            products = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
            renderProducts();
            renderAdminProducts();
            if (catalogMessage) {
                catalogMessage.textContent = products.length > 0
                    ? "Productos disponibles: " + products.length
                    : "Aún no hay productos registrados.";
            }
        },
        (error) => {
            console.error("Firestore error:", error);
            if (catalogMessage) catalogMessage.textContent =
                "No se pudo cargar el catálogo. Revisa Firebase.";
        }
    );
}

export function renderProducts() {
    const list = $("productList");
    if (!list) return;

    const search = ($("searchProduct")?.value || "").toLowerCase().trim();
    const category = $("filterCategory")?.value || "";

    const filtered = products.filter(p => {
        const matchesSearch =
            (p.nombre || "").toLowerCase().includes(search) ||
            (p.marca || "").toLowerCase().includes(search) ||
            (p.descripcion || "").toLowerCase().includes(search);
        const matchesCategory = !category || p.categoria === category;
        return matchesSearch && matchesCategory;
    });

    list.innerHTML = "";
    toggle($("emptyCatalog"), filtered.length === 0);

    filtered.forEach(product => {
        const card = document.createElement("article");
        card.className = "product-card";
        card.innerHTML = `
            <img src="${escapeHTML(product.imagen)}" alt="${escapeHTML(product.nombre)}"
                 onerror="this.src='${IMAGEN_RESPALDO}'">
            <div class="product-info">
                <span class="product-category">${escapeHTML(product.categoria)}</span>
                <h3>${escapeHTML(product.nombre)}</h3>
                <p class="brand">${escapeHTML(product.marca)}</p>
                <p class="price">${formatPrice(product.precio)}</p>
                <button class="btn btn-primary full" data-detail="${escapeHTML(product.id)}">
                    Ver producto
                </button>
            </div>`;
        list.appendChild(card);
    });
}

function renderAdminProducts() {
    const list = $("adminProductList");
    if (!list) return;
    list.innerHTML = "";
    const s = window.__jygSession;
    if (!s || !s.user || !s.isAdmin) return;
    products.forEach(product => {
        const item = document.createElement("div");
        item.className = "admin-item";
        item.innerHTML = `
            <div>
                <strong>${escapeHTML(product.nombre)}</strong>
                <p>${formatPrice(product.precio)}</p>
            </div>
            <div class="admin-actions">
                <button class="btn btn-edit" data-edit="${escapeHTML(product.id)}">Editar</button>
                <button class="btn btn-delete" data-delete="${escapeHTML(product.id)}">Eliminar</button>
            </div>`;
        list.appendChild(item);
    });
}

function validarProducto(p) {
    const e = [];
    if (p.nombre.length < 3 || p.nombre.length > 60) e.push("El nombre debe tener entre 3 y 60 caracteres.");
    if (!p.marca) e.push("La marca es obligatoria.");
    if (!CATEGORIAS.includes(p.categoria)) e.push("Selecciona una categoría válida.");
    const palabras = p.descripcion.split(/\s+/).filter(Boolean).length;
    if (palabras === 0 || palabras > 11) e.push("La descripción debe tener máximo 11 palabras (tiene " + palabras + ").");
    if (!Number.isFinite(p.precio) || p.precio <= 0) e.push("El precio debe ser mayor a 0.");
    if (!Number.isInteger(p.stock) || p.stock < 0) e.push("La cantidad debe ser un entero de 0 o más.");
    if (!/^https?:\/\/.+/i.test(p.imagen)) e.push("La imagen debe ser una URL que empiece con http:// o https://");
    return e;
}
function requireAdmin() {
    const s = window.__jygSession;
    if (!s || !s.user || !s.isAdmin) throw new Error("No tienes permisos para administrar los productos.");
}
function resetProductForm() {
    const form = $("productForm");
    if (!form) return;
    form.reset();
    $("productId").value = "";
    $("productFormTitle").textContent = "Agregar nuevo producto";
    $("saveProduct").textContent = "Guardar producto";
    toggle($("cancelEdit"), false);
}

export function initProductos() {
    const search = $("searchProduct");
    const filter = $("filterCategory");
    if (search) search.addEventListener("input", renderProducts);
    if (filter) filter.addEventListener("change", renderProducts);

    const productList = $("productList");
    if (productList) {
        productList.addEventListener("click", (e) => {
            const btn = e.target.closest("[data-detail]");
            if (!btn) return;
            const p = products.find(x => x.id === btn.dataset.detail);
            if (!p) return;
            $("detailName").textContent = p.nombre;
            $("detailCategory").textContent = p.categoria;
            $("detailDescription").textContent = p.descripcion;
            $("detailPrice").textContent = formatPrice(p.precio);
            $("detailStock").textContent = "Unidades disponibles: " + p.stock;
            $("detailImage").onerror = () => { $("detailImage").src = IMAGEN_RESPALDO; };
            $("detailImage").src = p.imagen;
            toggle($("productDetail"), true);
        });
    }
    const closeDetail = $("closeDetail");
    if (closeDetail) closeDetail.addEventListener("click", () => toggle($("productDetail"), false));

    const productForm = $("productForm");
    if (productForm) {
        productForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            try {
                requireAdmin();
                const id = $("productId").value;
                const data = {
                    nombre: $("productName").value.trim(),
                    marca: $("productBrand").value.trim(),
                    categoria: $("productCategory").value,
                    descripcion: $("productDescription").value.trim(),
                    precio: Number($("productPrice").value),
                    stock: Number($("productStock").value),
                    imagen: $("productImage").value.trim()
                };
                const errs = validarProducto(data);
                if (errs.length) throw new Error(errs.join(" "));
                if (id) {
                    await updateDoc(doc(db, "productos", id), data);
                    showMessage($("productMessage"), "Producto actualizado correctamente.", "success");
                } else {
                    await addDoc(collection(db, "productos"), { ...data, fechaCreacion: serverTimestamp() });
                    showMessage($("productMessage"), "Producto agregado correctamente.", "success");
                }
                resetProductForm();
            } catch (err) {
                console.error(err);
                showMessage($("productMessage"), err.message, "error");
            }
        });
    }

    const adminList = $("adminProductList");
    if (adminList) {
        adminList.addEventListener("click", (e) => {
            const btn = e.target.closest("[data-edit]");
            if (!btn) return;
            const p = products.find(x => x.id === btn.dataset.edit);
            if (!p) return;
            $("productId").value = p.id;
            $("productName").value = p.nombre;
            $("productBrand").value = p.marca;
            $("productCategory").value = p.categoria;
            $("productDescription").value = p.descripcion;
            $("productPrice").value = p.precio;
            $("productStock").value = p.stock;
            $("productImage").value = p.imagen;
            $("productFormTitle").textContent = "Editar producto";
            $("saveProduct").textContent = "Guardar cambios";
            toggle($("cancelEdit"), true);
            $("productForm").scrollIntoView({ behavior: "smooth" });
        });
        adminList.addEventListener("click", async (e) => {
            const btn = e.target.closest("[data-delete]");
            if (!btn) return;
            const p = products.find(x => x.id === btn.dataset.delete);
            if (!p) return;
            if (!confirm(`¿Estás seguro de eliminar "${p.nombre}"?`)) return;
            try {
                requireAdmin();
                await deleteDoc(doc(db, "productos", p.id));
                alert("Producto eliminado correctamente.");
            } catch (err) {
                alert("Error al eliminar: " + err.message);
            }
        });
    }

    const cancelEdit = $("cancelEdit");
    if (cancelEdit) cancelEdit.addEventListener("click", resetProductForm);

    const btnSeed = $("btnSeed");
    if (btnSeed) {
        btnSeed.addEventListener("click", async () => {
            try {
                requireAdmin();
                const existentes = new Set(products.map(p => p.nombre));
                const nuevos = PRODUCTOS_EJEMPLO.filter(p => !existentes.has(p.nombre));
                if (!nuevos.length) {
                    showMessage($("productMessage"), "Los productos de ejemplo ya están cargados.", "success");
                    return;
                }
                for (const p of nuevos) {
                    await addDoc(collection(db, "productos"), { ...p, fechaCreacion: serverTimestamp() });
                }
                showMessage($("productMessage"), nuevos.length + " productos cargados correctamente.", "success");
            } catch (err) {
                console.error(err);
                showMessage($("productMessage"), err.message, "error");
            }
        });
    }

    document.addEventListener("sessionReady", () => renderAdminProducts());
}

const placeholder = t => "https://placehold.co/600x600?text=" + encodeURIComponent(t);
const PRODUCTOS_EJEMPLO = [
    { nombre:"Tenis Runner", marca:"Nike", categoria:"Calzado deportivo", descripcion:"Talla 40, negro, malla transpirable, estilo running urbano.", precio:289000, stock:12, imagen: placeholder("Tenis Runner") },
    { nombre:"Tenis Court", marca:"Adidas", categoria:"Calzado deportivo", descripcion:"Talla 42, blanco, cuero sintético, estilo casual deportivo.", precio:259000, stock:8, imagen: placeholder("Tenis Court") },
    { nombre:"Guayos Pro", marca:"Puma", categoria:"Calzado deportivo", descripcion:"Talla 41, azul, sintético ligero, estilo guayos de fútbol.", precio:319000, stock:6, imagen: placeholder("Guayos Pro") },
    { nombre:"Camiseta Dry-Fit", marca:"Nike", categoria:"Ropa deportiva", descripcion:"Talla M, rojo, poliéster dry-fit, estilo manga corta.", precio:79000, stock:20, imagen: placeholder("Camiseta Dry-Fit") },
    { nombre:"Pantaloneta Training", marca:"Adidas", categoria:"Ropa deportiva", descripcion:"Talla L, negro, poliéster liviano, estilo pantaloneta de entrenamiento.", precio:65000, stock:15, imagen: placeholder("Pantaloneta Training") },
    { nombre:"Buzo con Capota", marca:"Puma", categoria:"Ropa deportiva", descripcion:"Talla S, gris, algodón con felpa, estilo buzo con capota.", precio:149000, stock:10, imagen: placeholder("Buzo con Capota") },
    { nombre:"Balón de Fútbol", marca:"Adidas", categoria:"Balones", descripcion:"Talla 5, blanco y negro, cuero sintético, estilo clásico.", precio:99000, stock:18, imagen: placeholder("Balon de Futbol") },
    { nombre:"Balón de Baloncesto", marca:"Spalding", categoria:"Balones", descripcion:"Talla 7, naranja, caucho texturizado, estilo baloncesto para exteriores.", precio:119000, stock:9, imagen: placeholder("Balon de Baloncesto") },
    { nombre:"Balón de Voleibol", marca:"Mikasa", categoria:"Balones", descripcion:"Talla 5, azul y amarillo, cuero sintético suave, estilo playa.", precio:89000, stock:7, imagen: placeholder("Balon de Voleibol") },
    { nombre:"Mancuernas Ligeras", marca:"Everlast", categoria:"Entrenamiento", descripcion:"Peso 3 kg, negro, neopreno antideslizante, estilo mancuerna fitness.", precio:55000, stock:25, imagen: placeholder("Mancuernas 3kg") },
    { nombre:"Pesa Rusa", marca:"Everlast", categoria:"Entrenamiento", descripcion:"Peso 8 kg, negro, hierro fundido, estilo pesa rusa.", precio:99000, stock:11, imagen: placeholder("Pesa Rusa 8kg") },
    { nombre:"Audífonos Deportivos", marca:"JBL", categoria:"Entrenamiento", descripcion:"Talla única, negro, silicona sudor-resistente, estilo inalámbrico intraauricular.", precio:139000, stock:14, imagen: placeholder("Audifonos Deportivos") },
    { nombre:"Gorra Deportiva", marca:"Nike", categoria:"Accesorios", descripcion:"Talla ajustable, azul marino, algodón, estilo gorra deportiva.", precio:59000, stock:30, imagen: placeholder("Gorra Deportiva") },
    { nombre:"Pasamontañas Térmico", marca:"Puma", categoria:"Accesorios", descripcion:"Talla única, gris, poliéster térmico, estilo pasamontañas ciclismo.", precio:45000, stock:16, imagen: placeholder("Pasamontanas") },
    { nombre:"Guantes de Gimnasio", marca:"Under Armour", categoria:"Accesorios", descripcion:"Talla M, negro, cuero sintético, estilo guantes de gimnasio.", precio:69000, stock:13, imagen: placeholder("Guantes Gimnasio") }
];