// The page that updates the extension. It is not in the popup because choosing a folder closes it.

const { name: extensionName, version: currentVersion } = chrome.runtime.getManifest();
const button = document.getElementById("update");

const ERROR_TEXTS = {
    DOWNLOAD: "No se ha podido descargar la versión nueva. Comprueba tu conexión y prueba otra vez.",
    PACKAGE: "La versión descargada no está completa. No se ha cambiado nada. Prueba otra vez dentro de un rato.",
    PERMISSION: "Sin permiso para guardar cambios en la carpeta no se puede actualizar. No se ha cambiado nada.",
    FOLDER: "En esa carpeta no está AeRForU-AI. Elige la que contiene el archivo manifest.json.",
    COPY: "En esa carpeta hay una copia de AeRForU-AI, pero no es la que usa tu navegador. Elige la otra.",
    GIT: "Esa carpeta es un repositorio de Git. Actualízala con «git pull» para no perder tus cambios.",
    WRITE: "No se han podido guardar los archivos nuevos. Se han dejado los de antes, así que todo sigue funcionando.",
    BROKEN: "Algunos archivos se han quedado a medias. Prueba otra vez o sustituye los archivos a mano."
};

function show(title, text, buttonText = "") {
    document.getElementById("title").textContent = title;
    document.getElementById("status").textContent = text;
    button.textContent = buttonText;
    button.classList.toggle("hidden", buttonText === "");
}

function showHelp(isVisible) {
    document.getElementById("where").classList.toggle("hidden", !isVisible);
    document.getElementById("manual").classList.toggle("hidden", !isVisible);
}

// The chosen folder is kept in IndexedDB because chrome.storage cannot keep it
function useFolderStore(mode, action) {
    return new Promise((resolve, reject) => {
        const opening = indexedDB.open("update", 1);
        opening.onupgradeneeded = () => opening.result.createObjectStore("folders");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
            const transaction = opening.result.transaction("folders", mode);
            const request = action(transaction.objectStore("folders"));
            transaction.oncomplete = () => {
                opening.result.close();
                resolve(request.result);
            };
            transaction.onerror = () => reject(transaction.error);
        };
    });
}
const getSavedFolder = () => useFolderStore("readonly", store => store.get("extension"));
const saveFolder = folder => useFolderStore("readwrite", store => store.put(folder, "extension"));
const forgetFolder = () => useFolderStore("readwrite", store => store.delete("extension"));

async function getLatestVersion() {
    const response = await fetch("https://raw.githubusercontent.com/JuanP-G/AeRForU-AI/main/manifest.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()).version;
}

async function chooseFolder(savedFolder) {
    if (savedFolder) {
        if (await savedFolder.requestPermission({ mode: "readwrite" }) !== "granted") throw new UpdateError("PERMISSION");
        return savedFolder;
    }
    try {
        return await showDirectoryPicker({ id: "extension", mode: "readwrite" });
    }
    catch (error) {
        if (error.name === "AbortError") return null; // The user has closed the window
        throw new UpdateError("PERMISSION", error);
    }
}

async function update(savedFolder) {
    const chosen = await chooseFolder(savedFolder);
    if (chosen === null) return;

    button.disabled = true;
    show("Actualizando", "No cierres esta pestaña.");
    showHelp(false);

    let folder;
    try {
        folder = await findExtensionFolder(chosen, extensionName);
    }
    catch (error) {
        await forgetFolder(); // Maybe it has been moved: next time, choose it again
        throw error instanceof UpdateError ? error : new UpdateError("FOLDER", error);
    }
    await saveFolder(folder);

    const { version, files } = await downloadPackage(extensionName);
    if (isNewerVersion(currentVersion, version)) throw new UpdateError("PACKAGE");
    await replaceFiles(folder, files);

    await chrome.storage.local.set({ justUpdated: true }); // To say it once it has been reloaded
    chrome.runtime.reload();
}

async function start() {
    if (location.hash === "#listo") {
        show(`Ya tienes la versión ${currentVersion}`, "Recarga las pestañas de Acepta el Reto que tuvieras abiertas para verla.");
        return;
    }

    let latestVersion;
    try {
        latestVersion = await getLatestVersion();
    }
    catch {
        show("No se ha podido comprobar", "Comprueba tu conexión y recarga esta página.");
        return;
    }
    if (!isNewerVersion(latestVersion, currentVersion)) {
        show("Ya tienes la última versión", `Es la ${currentVersion}. No hace falta que hagas nada.`);
        return;
    }

    const title = `Actualizar a la versión ${latestVersion}`;
    if (!("showDirectoryPicker" in window)) { // Brave has it disabled
        show(title, `Tienes la ${currentVersion}. Tu navegador no permite que la extensión se actualice desde aquí.`);
        document.getElementById("manual").classList.remove("hidden");
        return;
    }

    const run = async () => {
        const savedFolder = await getSavedFolder();
        try {
            await update(savedFolder);
        }
        catch (error) {
            console.error("Update error:", error);
            show("No se ha podido actualizar", ERROR_TEXTS[error.code] ?? ERROR_TEXTS.WRITE, "Probar otra vez");
            showHelp(true);
        }
        button.disabled = false;
    };
    button.addEventListener("click", run);

    const savedFolder = await getSavedFolder();
    if (savedFolder && await savedFolder.queryPermission({ mode: "readwrite" }) === "granted") {
        await run();
    }
    else if (savedFolder) {
        show(title, `Tienes la ${currentVersion}. El navegador te pedirá permiso para guardar los archivos nuevos. Si eliges «Permitir en todas las visitas», la próxima vez no tendrás que hacer nada más.`, "Actualizar");
    }
    else {
        show(title, `Tienes la ${currentVersion}. Elige la carpeta donde descomprimiste la extensión y deja que el navegador guarde cambios en ella. Solo tendrás que elegirla esta vez.`, "Elegir carpeta y actualizar");
        showHelp(true);
    }
}

document.getElementById("showFolder").addEventListener("click", () => {
    chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
});

start();
