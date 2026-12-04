const byId = (id) => document.getElementById(id);
const grid = byId("products");
const tabs = byId("categories");
const catalogEnd = byId("catalog-end");
const loadStatus = byId("load-status");
const dialog = byId("photo-dialog");
const viewport = byId("photo-viewport");
const mobile = matchMedia("(max-width: 760px)");
const pageSize = 24;
const imageChecks = new Map();
// A ordem da paleta é a ordem dos seletores nos cards e na ampliação.
const colors = {
  branco: "#ffffff",
  "off-white": "#f2eee4",
  cinza: "#8d9691",
  preto: "#191d1b",
  marrom: "#79533d",
  amarelo: "#f3c746",
  rosa: "#e9a0b8",
  vermelho: "#c7423a",
  vinho: "#722d45",
  verde: "#3f8f5b",
  azul: "#2f6fb4",
  "azul-marinho": "#1f355f",
};
const colorOrder = new Map(Object.keys(colors).map((name, index) => [name, index]));

function colorRank(name) {
  return colorOrder.get(name.toLocaleLowerCase("pt-BR")) ?? colorOrder.size;
}

let allProducts = [];
let filtered = [];
let loading = null;
let offset = 0;
let columns = 1;
let zoom = 100;

function imageAvailable(url) {
  if (!url) return Promise.resolve(false);
  if (!imageChecks.has(url)) {
    const check = new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
      image.src = url;
    });
    imageChecks.set(url, check);
  }
  return imageChecks.get(url);
}

async function productWithPhotos(product) {
  const checks = await Promise.all(product.colors.map((color) => imageAvailable(color.image)));
  const availableColors = product.colors.filter((_, index) => checks[index]);
  if (availableColors.length) {
    const initialColor = availableColors[0];
    availableColors.sort((a, b) => colorRank(a.name) - colorRank(b.name) || a.name.localeCompare(b.name, "pt-BR"));
    return {
      ...product,
      colors: availableColors,
      image: initialColor.image,
      selectedColor: availableColors.indexOf(initialColor),
    };
  }
  return await imageAvailable(product.image) ? { ...product, colors: [] } : null;
}

function showImage(img, url, alt) {
  const message = img.nextElementSibling;
  const refresh = (loaded) => {
    img.hidden = !loaded;
    message.hidden = loaded;
  };
  img.alt = alt;
  img.onerror = () => refresh(false);
  refresh(Boolean(url));
  if (url) img.src = url;
  else img.removeAttribute("src");
}

function showSwatches(container, choices, selected, onChange) {
  container.replaceChildren();
  choices.forEach((color, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "swatch";
    button.title = color.name;
    button.setAttribute("aria-label", color.name);
    button.setAttribute("aria-pressed", String(index === selected));
    button.style.setProperty("--swatch", colors[color.name.toLocaleLowerCase("pt-BR")] || "#b8afa4");
    button.addEventListener("click", () => {
      for (const sibling of container.children) {
        sibling.setAttribute("aria-pressed", String(sibling === button));
      }
      onChange(index);
    });
    container.append(button);
  });
}

function currentPhoto(product, index) {
  const choice = product.colors[index];
  return {
    url: choice?.image || product.image,
    color: choice?.name || (product.referenceImage ? "Foto de referência" : ""),
  };
}

function setZoom(value, keepCenter = true) {
  const previousZoom = zoom;
  const centerX = viewport.scrollLeft + viewport.clientWidth / 2;
  const centerY = viewport.scrollTop + viewport.clientHeight / 2;
  zoom = Math.min(300, Math.max(100, value));
  viewport.style.setProperty("--zoom", zoom / 100);
  const ratio = zoom / previousZoom;
  viewport.scrollTo(
    keepCenter ? centerX * ratio - viewport.clientWidth / 2 : 0,
    keepCenter ? centerY * ratio - viewport.clientHeight / 2 : 0,
  );
  byId("zoom-level").value = `${zoom}%`;
  byId("zoom-out").disabled = zoom === 100;
  byId("zoom-in").disabled = zoom === 300;
}

function openPhoto(product, selected, updateCard) {
  byId("photo-title").textContent = product.name;
  const display = (index) => {
    const { url, color } = currentPhoto(product, index);
    byId("photo-color").textContent = color;
    showImage(byId("photo-image"), url, color ? `${product.name} — ${color}` : product.name);
    setZoom(100, false);
  };
  showSwatches(byId("photo-colors"), product.colors, selected, (index) => {
    updateCard(index);
    display(index);
  });
  dialog.showModal();
  display(selected);
}

function createCard(product) {
  const card = byId("product-card").content.firstElementChild.cloneNode(true);
  const photo = card.querySelector(".product-photo");
  const image = photo.querySelector("img");
  const swatches = card.querySelector(".swatches");
  let selected = product.selectedColor ?? 0;
  card.querySelector("h3").textContent = product.name;
  photo.setAttribute("aria-label", `Ampliar imagem de ${product.name}`);
  const display = (colorIndex) => {
    selected = colorIndex;
    const { url, color } = currentPhoto(product, selected);
    showImage(image, url, color ? `${product.name} — ${color}` : product.name);
  };
  showSwatches(swatches, product.colors, selected, display);
  photo.addEventListener("click", () => openPhoto(product, selected, (colorIndex) => {
    swatches.children[colorIndex].click();
  }));
  display(selected);
  return card;
}

const endObserver = new IntersectionObserver((entries) => {
  if (!catalogEnd.hidden && entries.some((entry) => entry.isIntersecting)) appendPage();
});

async function appendPage() {
  const products = filtered;
  if (loading === products || offset >= products.length) return;
  loading = products;
  endObserver.unobserve(catalogEnd);
  const end = Math.min(offset + pageSize, products.length);
  if (offset) loadStatus.hidden = false;
  else byId("product-count").textContent = "Carregando produtos...";
  const checked = await Promise.all(products.slice(offset, end).map(productWithPhotos));
  if (products !== filtered) return;

  const cards = document.createDocumentFragment();
  for (const product of checked) {
    if (product) cards.append(createCard(product));
  }
  grid.append(cards);
  loading = null;
  offset = end;
  const shown = grid.childElementCount;
  byId("product-count").textContent = shown
    ? `${shown} ${shown === 1 ? "produto exibido" : "produtos exibidos"}`
    : "Nenhum produto com imagem disponível.";
  loadStatus.hidden = true;
  catalogEnd.hidden = offset === products.length;
  if (!catalogEnd.hidden) endObserver.observe(catalogEnd);
}

function showCategory(category, activeTab) {
  for (const tab of tabs.children) {
    tab.setAttribute("aria-pressed", String(tab === activeTab));
  }
  byId("category-title").textContent = category;
  filtered = allProducts.filter((product) => product.category === category);
  offset = 0;
  grid.replaceChildren();
  endObserver.unobserve(catalogEnd);
  catalogEnd.hidden = true;
  loadStatus.hidden = true;
  appendPage();
}

function setColumns(value) {
  const limit = mobile.matches ? 2 : 6;
  columns = Math.max(1, Math.min(value, limit));
  grid.style.setProperty("--columns", columns);
  byId("columns").value = columns;
  byId("fewer").disabled = columns === 1;
  byId("more").disabled = columns === limit;
}

function resetColumns() {
  setColumns(mobile.matches ? 1 : 4);
}

byId("fewer").addEventListener("click", () => setColumns(columns - 1));
byId("more").addEventListener("click", () => setColumns(columns + 1));
mobile.addEventListener("change", resetColumns);
byId("zoom-in").addEventListener("click", () => setZoom(zoom + 50));
byId("zoom-out").addEventListener("click", () => setZoom(zoom - 50));
byId("close-photo").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
resetColumns();

try {
  const response = await fetch("./produtos.json");
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { categories, products } = await response.json();
  allProducts = products;
  for (const category of categories) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.textContent = category;
    tab.addEventListener("click", () => showCategory(category, tab));
    tabs.append(tab);
  }
  showCategory(categories[0], tabs.firstElementChild);
} catch (error) {
  byId("product-count").textContent = "Não foi possível carregar o catálogo. Recarregue a página.";
  console.error(error);
}
