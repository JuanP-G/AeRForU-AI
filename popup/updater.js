// Replaces the files of the extension with the ones of its repository.
// Only for the copies that are installed by hand: the stores update theirs by themselves.

const UPDATE_ZIP = "https://codeload.github.com/JuanP-G/AeRForU-AI/zip/refs/heads/main";
const UPDATE_CHECK_FILE = "aerforu-comprobacion.txt";

/** An error that the user can do something about. The page has a text for every code. */
class UpdateError extends Error {
    constructor(code, cause) {
        super(cause ? `${code}: ${cause.message}` : code);
        this.code = code;
    }
}

/** Files that the extension needs to start. */
function getManifestFiles(manifest) {
    return [
        manifest.background.service_worker,
        manifest.action.default_popup,
        ...Object.values(manifest.action.default_icon),
        ...manifest.content_scripts.flatMap(script => script.js)
    ];
}

/** Files of the ZIP by their path, without GitHub's root folder. It fails if it is not a whole extension. */
async function readPackage(zip, name) {
    const files = new Map();
    for (const entry of Object.values(zip.files)) {
        const path = entry.name.split("/").slice(1).join("/");
        if (entry.dir || path === "" || path.startsWith(".")) continue;
        files.set(path, await entry.async("uint8array"));
    }

    let manifest;
    try {
        manifest = JSON.parse(new TextDecoder().decode(files.get("manifest.json")));
        if (manifest.name !== name) throw new Error("another extension");
        const missing = getManifestFiles(manifest).filter(path => !files.has(path));
        if (missing.length > 0) throw new Error("without " + missing.join(", "));
    }
    catch (error) {
        throw new UpdateError("PACKAGE", error);
    }
    return { version: manifest.version, files };
}

async function downloadPackage(name) {
    let zip;
    try {
        const response = await fetch(UPDATE_ZIP, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        zip = await JSZip.loadAsync(await response.arrayBuffer(), { checkCRC32: true });
    }
    catch (error) {
        throw new UpdateError("DOWNLOAD", error);
    }
    return readPackage(zip, name);
}

async function getParent(folder, path, create) {
    for (const name of path.split("/").slice(0, -1)) folder = await folder.getDirectoryHandle(name, { create });
    return folder;
}

/** Content of a file, or null if it does not exist. */
async function readFile(folder, path) {
    try {
        const parent = await getParent(folder, path, false);
        const file = await (await parent.getFileHandle(path.split("/").pop())).getFile();
        return new Uint8Array(await file.arrayBuffer());
    }
    catch (error) {
        if (error.name === "NotFoundError") return null;
        throw error;
    }
}

async function writeFile(folder, path, bytes) {
    const parent = await getParent(folder, path, true);
    const writable = await (await parent.getFileHandle(path.split("/").pop(), { create: true })).createWritable();
    await writable.write(bytes);
    await writable.close(); // Until here, the file keeps its previous content
}

async function removeFile(folder, path) {
    const parent = await getParent(folder, path, false);
    await parent.removeEntry(path.split("/").pop());
}

function areEqual(a, b) {
    return a !== null && a.length === b.length && a.every((byte, i) => byte === b[i]);
}

/**
 * Writes the files that change. If one fails, the previous ones are put back.
 * The manifest goes last: if the browser is closed halfway, the version is still the old one and it can be repeated.
 */
async function replaceFiles(folder, files) {
    const paths = [...files.keys()].filter(path => path !== "manifest.json").concat("manifest.json");
    const changes = [];
    for (const path of paths) {
        const previous = await readFile(folder, path);
        if (!areEqual(previous, files.get(path))) changes.push({ path, previous });
    }

    const written = [];
    try {
        for (const change of changes) {
            written.push(change);
            await writeFile(folder, change.path, files.get(change.path));
        }
    }
    catch (error) {
        let isRestored = true;
        for (const { path, previous } of written.reverse()) {
            try {
                if (previous === null) await removeFile(folder, path);
                else await writeFile(folder, path, previous);
            }
            catch (restoreError) {
                if (previous !== null || restoreError.name !== "NotFoundError") isRestored = false;
            }
        }
        throw new UpdateError(isRestored ? "WRITE" : "BROKEN", error);
    }
    return changes.length;
}

/** Whether the browser loads this extension from the folder, and not from a copy: a new file in it has to be seen. */
async function isLoadedFrom(folder) {
    const mark = crypto.randomUUID();
    await writeFile(folder, UPDATE_CHECK_FILE, new TextEncoder().encode(mark));
    try {
        const response = await fetch(chrome.runtime.getURL(UPDATE_CHECK_FILE), { cache: "no-store" });
        return await response.text() === mark;
    }
    catch {
        return false;
    }
    finally {
        await removeFile(folder, UPDATE_CHECK_FILE);
    }
}

async function hasManifest(folder, name) {
    const bytes = await readFile(folder, "manifest.json");
    if (bytes === null) return false;
    try {
        return JSON.parse(new TextDecoder().decode(bytes)).name === name;
    }
    catch {
        return false;
    }
}

/** The folder of the extension: the chosen one or, as some programs unzip it one level below, one of its folders. */
async function findExtensionFolder(chosen, name) {
    const folders = [chosen];
    for await (const entry of chosen.values()) {
        if (entry.kind === "directory") folders.push(entry);
    }

    let hasCopy = false;
    for (const folder of folders) {
        if (!await hasManifest(folder, name)) continue;
        if (!await isLoadedFrom(folder)) {
            hasCopy = true;
            continue;
        }
        for await (const entry of folder.values()) {
            if (entry.name === ".git") throw new UpdateError("GIT"); // Its changes would be lost
        }
        return folder;
    }
    throw new UpdateError(hasCopy ? "COPY" : "FOLDER");
}

try {
    module.exports = { readPackage, replaceFiles, findExtensionFolder, UpdateError };
}
catch (e) {
    // Do nothing, this is for testing purposes
}
