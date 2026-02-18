const STORAGE_KEY = "launcher_bookmarks";

const backgrounds = [
    // Night Sky / Stars
    "https://images.unsplash.com/photo-1444703686981-a3abbc4d4fe3",
    "https://images.unsplash.com/photo-1454789548928-9efd52dc4031",
    "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429",

    // Dark Ocean
    "https://images.unsplash.com/photo-1505118380757-91f5f5632de0",
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e",

    // Moody Forest
    "https://images.unsplash.com/photo-1472214103451-9374bd1c798e",
    "https://images.unsplash.com/photo-1448375240586-882707db888b",
    "https://images.unsplash.com/photo-1503435980610-a51f3ddfee50",

    // Dark Mountains
    "https://images.unsplash.com/photo-1469474968028-56623f02e42e",
    "https://images.unsplash.com/photo-1482192596544-9eb780fc7f66",

    // Night City
    "https://images.unsplash.com/photo-1499346030926-9a72daac6c63",
    "https://images.unsplash.com/photo-1467269204594-9661b134dd2b"
];

self.addEventListener("fetch", event => {
    if (event.request.destination === "image") {
        event.respondWith(
            caches.open("image-cache").then(async (cache) => {
                return cache.match(event.request).then(response => {
                    return (
                        response ||
                        fetch(event.request).then(networkResponse => {
                            cache.put(event.request, networkResponse.clone());
                            return networkResponse;
                        })
                    );
                });
            })
        );
    }
});

function setBackground() {
    const index = Math.floor(Math.random() * backgrounds.length);
    document.body.style.backgroundImage = `url(${backgrounds[index]}?auto=format&fit=crop&w=1920&q=80)`;
}

function parseBookmarks(html) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const links = doc.querySelectorAll("a");
    const bookmarks = [];
    links.forEach(link => {
        const url = link.getAttribute("href");
        if (!url || !url.startsWith("http")) return;
        bookmarks.push(url);
    });
    return bookmarks;
}

const FAVICON_CACHE_KEY = "favicon_cache";

function getFaviconCache() {
    return new Promise(resolve => {
        chrome.storage.local.get([FAVICON_CACHE_KEY], result => {
            resolve(result[FAVICON_CACHE_KEY] || {});
        });
    });
}

async function fetchFaviconAsBase64(url) {
    const resp = await fetch(url);
    const blob = await resp.blob();
    return await new Promise(resolve => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(blob);
    });
}

function saveFaviconCache(cache) {
    chrome.storage.local.set({ [FAVICON_CACHE_KEY]: cache });
}

async function renderApps(bookmarks) {
    const grid = document.getElementById("apps");
    grid.innerHTML = "";
    const faviconCache = await getFaviconCache();
    for (let i = 0; i < bookmarks.length; i++) {
        const website = bookmarks[i];
        const urlObject = new URL(website);
        const div = document.createElement("div");
        div.className = "app";
        div.addEventListener("click", () => window.location.href = website);
        const img = document.createElement("img");
        img.crossOrigin = "anonymous";
        div.title = website;
        div.addEventListener("contextmenu", function (event) {
            event.preventDefault();
            const removeWebsite = confirm(`Delete ${urlObject.origin} website?`);
            if (removeWebsite) {
                bookmarks.splice(i, 1);
                saveBookmarks(bookmarks);
            }
        });
        div.appendChild(img);
        grid.appendChild(div);
        if (faviconCache[website]) {
            img.src = faviconCache[website];
        } else {
            const b64fi = await fetchFaviconAsBase64(`https://www.google.com/s2/favicons?sz=64&domain_url=${urlObject.origin}`);
            img.src = b64fi;
            faviconCache[website] = b64fi;
        }
    }
    saveFaviconCache(faviconCache);
    const addBtn = document.createElement("div");
    addBtn.className = "app";
    addBtn.textContent = "Add New";
    addBtn.addEventListener("click", () => {
        const urlString = prompt("Enter website URL");
        if (urlString === null)
            return;
        bookmarks.push(urlString);
        saveBookmarks(bookmarks);
    })
    grid.appendChild(addBtn);
}

function loadBookmarks() {
    chrome.storage.local.get([STORAGE_KEY], result => {
        if (result[STORAGE_KEY]) {
            renderApps(result[STORAGE_KEY]);
        }
    });
}

function saveBookmarks(bookmarks) {
    chrome.storage.local.set({ [STORAGE_KEY]: bookmarks }, () => {
        renderApps(bookmarks);
    });
}

document.getElementById("importBtn").addEventListener("click", () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".html";
    input.onchange = e => {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = event => {
            const bookmarks = parseBookmarks(event.target.result);
            saveBookmarks(bookmarks);
        };
        reader.readAsText(file);
    };
    input.click();
});

loadBookmarks();
setBackground();
setInterval(() => {
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    document.getElementById("clock").textContent = time;
}, 1000);
document.getElementById("resetBtn").onclick = () => {
    saveBookmarks([]);
    saveFaviconCache({});
}