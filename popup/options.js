// Same defaults as the scripts that use them
const DEFAULT_OPTIONS = {
    SHOW_LEVEL: true,
    BOLD: true,
    AcColor: "#f2fff2",
    WaColor: "#ffe6e6",
    hyperlinks: true
};

const optionsFormList = document.getElementById("optionsFormList");
const optionsForm24en23 = document.getElementById("optionsForm24en23");
const downloadButton = document.getElementById("Download");
const downloadStatus = document.getElementById("downloadStatus");

const switches = {
    SHOW_LEVEL: optionsFormList.showLevel,
    BOLD: optionsFormList.bold,
    hyperlinks: optionsForm24en23.hyperlinks
};
const colors = {
    AcColor: optionsFormList.AcColor,
    WaColor: optionsFormList.WaColor
};
const previewRows = {
    AcColor: document.getElementById("previewAc"),
    WaColor: document.getElementById("previewWa")
};

/** Reload the page to apply the changes, only if it is one of Acepta el reto. */
async function reloadPage() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    // Without permission for the page, its url is undefined
    if (tab?.url && new URL(tab.url).hostname === "aceptaelreto.com") chrome.tabs.reload(tab.id);
}

async function saveOption(key, value) {
    await chrome.storage.local.set({ [key]: value });
    await reloadPage();
}

function showOptions(options) {
    for (const [key, input] of Object.entries(switches)) input.checked = options[key];
    for (const [key, input] of Object.entries(colors)) {
        input.value = options[key];
        previewRows[key].style.backgroundColor = options[key];
        const buttons = [...document.querySelectorAll(`[data-for="${key}"] button`)];
        for (const button of buttons) {
            const isSelected = button.dataset.color === options[key];
            button.classList.toggle("selected", isSelected);
            button.setAttribute("aria-pressed", isSelected);
        }
        input.classList.toggle("selected", !buttons.some(button => button.dataset.color === options[key]));
    }

    document.querySelector(".preview").classList.toggle("bold", options.BOLD);
    document.querySelectorAll(".preview-level").forEach(cell => cell.classList.toggle("hidden", !options.SHOW_LEVEL));
}

async function loadOptions() {
    showOptions(await chrome.storage.local.get(DEFAULT_OPTIONS));
}

// Immediately persist options changes
for (const [key, input] of Object.entries(switches)) {
    input.addEventListener("change", () => saveOption(key, input.checked));
}
for (const [key, input] of Object.entries(colors)) {
    // While choosing the colour, only the preview changes
    input.addEventListener("input", () => { previewRows[key].style.backgroundColor = input.value; });
    input.addEventListener("change", () => saveOption(key, input.value));
}
document.querySelectorAll(".palette button").forEach(button => {
    button.style.backgroundColor = button.dataset.color;
    button.addEventListener("click", () => saveOption(button.parentElement.dataset.for, button.dataset.color));
});

// Only the options: the storage also has the user's history, which takes a while to get
document.getElementById("Reset").addEventListener("click", async () => {
    await chrome.storage.local.set(DEFAULT_OPTIONS);
    await reloadPage();
});

chrome.storage.onChanged.addListener(changes => {
    if (Object.keys(changes).some(key => key in DEFAULT_OPTIONS)) loadOptions();
});

function showDownloadStatus(text, isError = false) {
    downloadStatus.textContent = text;
    downloadStatus.classList.toggle("error", isError);
}

downloadButton.addEventListener("click", async () => {
    downloadButton.disabled = true;
    showDownloadStatus("Reuniendo tu código. No cierres este panel.");
    try {
        const { downloadProblems } = await import("./download.js");
        const count = await downloadProblems();
        showDownloadStatus(count === 1 ? "Listo: 1 solución." : `Listo: ${count} soluciones.`);
    }
    catch (error) {
        console.error("downloadProblems error:", error);
        showDownloadStatus("No se ha podido descargar. Abre Acepta el Reto, inicia sesión con «Recordar usuario» marcado y prueba otra vez desde esa pestaña.", true);
    }
    downloadButton.disabled = false;
});

async function checkVersion() {
    const { version: currentVersion, update_url: storeUrl } = chrome.runtime.getManifest();
    document.getElementById("version").textContent = `· ${currentVersion}`;
    if (storeUrl) return; // Installed from a store, which updates it by itself

    const response = await fetch('https://raw.githubusercontent.com/JuanP-G/AeRForU-AI/main/manifest.json', { cache: 'no-store' });
    if (!response.ok) return;

    const { version: latestVersion } = await response.json();
    if (!isNewerVersion(latestVersion, currentVersion)) return;

    const notification = document.getElementById('version-notification');
    notification.classList.remove('hidden');
    document.getElementById('close-notification').addEventListener('click', () => notification.classList.add('hidden'));
}

loadOptions();
checkVersion().catch(error => console.log("AeRForU: " + error.message));
