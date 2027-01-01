const JSZip = require("../lib/jszip.min.js");
const { readPackage, replaceFiles, findExtensionFolder } = require("./updater");

// Node 18 does not have it as a global, unlike the browsers
globalThis.crypto ??= require("crypto").webcrypto;

const NAME = "AeRForU-AI";

function createManifest(version, name = NAME) {
    return JSON.stringify({
        name, version,
        background: { service_worker: "scripts/background.js" },
        action: { default_popup: "popup/hello.html", default_icon: { 16: "images/icon16.png" } },
        content_scripts: [{ js: ["scripts/content.js"] }]
    });
}

function createFiles(version) {
    return {
        "manifest.json": createManifest(version),
        "scripts/background.js": "background " + version,
        "scripts/content.js": "content " + version,
        "popup/hello.html": "popup",
        "images/icon16.png": "icon"
    };
}

function createZip(files) {
    const zip = new JSZip();
    zip.folder("AeRForU-AI-main");
    for (const [path, content] of Object.entries(files)) zip.file("AeRForU-AI-main/" + path, content);
    return zip;
}

function notFound() {
    return Object.assign(new Error("not found"), { name: "NotFoundError" });
}

/** Folder in memory with the part of the File System Access API that is used. beforeClose can make a write fail. */
class FakeFolder {
    constructor(name = "", files = {}, beforeClose = () => {}) {
        Object.assign(this, { kind: "directory", name, entries: new Map(), beforeClose });
        for (const [path, content] of Object.entries(files)) {
            let folder = this;
            const names = path.split("/");
            for (const part of names.slice(0, -1)) folder = folder.addFolder(part);
            folder.entries.set(names.at(-1), new TextEncoder().encode(content));
        }
    }

    addFolder(name) {
        if (!this.entries.has(name)) this.entries.set(name, new FakeFolder(name, {}, path => this.beforeClose(path)));
        return this.entries.get(name);
    }

    async getDirectoryHandle(name, { create } = {}) {
        if (!this.entries.has(name) && !create) throw notFound();
        return this.addFolder(name);
    }

    async getFileHandle(name, { create } = {}) {
        if (!this.entries.has(name)) {
            if (!create) throw notFound();
            this.entries.set(name, new Uint8Array());
        }
        return {
            getFile: async () => ({ arrayBuffer: async () => Uint8Array.from(this.entries.get(name)).buffer }),
            createWritable: async () => {
                let content;
                return {
                    write: async bytes => { content = bytes; },
                    close: async () => {
                        this.beforeClose(name);
                        this.entries.set(name, content);
                    }
                };
            }
        };
    }

    async removeEntry(name) {
        if (!this.entries.delete(name)) throw notFound();
    }

    async *values() {
        for (const [name, entry] of this.entries) {
            yield entry instanceof FakeFolder ? entry : { kind: "file", name };
        }
    }

    toFiles(prefix = "") {
        return Object.assign({}, ...[...this.entries].map(([name, entry]) => entry instanceof FakeFolder
            ? entry.toFiles(prefix + name + "/")
            : { [prefix + name]: new TextDecoder().decode(entry) }));
    }
}

const getNewFiles = async () => (await readPackage(createZip(createFiles("2.0.0")), NAME)).files;

/** The browser shows the files of this folder. */
function loadFrom(folder) {
    global.chrome = { runtime: { getURL: path => path } };
    global.fetch = async path => {
        const content = folder?.toFiles()[path];
        if (content === undefined) throw new TypeError("Failed to fetch");
        return { text: async () => content };
    };
}

test("readPackage: paths without the root folder and without hidden files", async () => {
    const { version, files } = await readPackage(createZip({ ...createFiles("2.0.0"), ".github/a.yml": "" }), NAME);
    expect(version).toBe("2.0.0");
    expect([...files.keys()].sort()).toEqual(Object.keys(createFiles("2.0.0")).sort());
});

test("readPackage: a file that the manifest names is missing", async () => {
    const { "scripts/content.js": removed, ...files } = createFiles("2.0.0");
    await expect(readPackage(createZip(files), NAME)).rejects.toMatchObject({ code: "PACKAGE" });
});

test("readPackage: without manifest, or the one of another extension", async () => {
    await expect(readPackage(createZip({ "a.txt": "" }), NAME)).rejects.toMatchObject({ code: "PACKAGE" });
    const files = { ...createFiles("2.0.0"), "manifest.json": createManifest("2.0.0", "Another") };
    await expect(readPackage(createZip(files), NAME)).rejects.toMatchObject({ code: "PACKAGE" });
});

test("replaceFiles: writes only what changes, the manifest at the end, and keeps other files", async () => {
    const closed = [];
    const folder = new FakeFolder("ext", { ...createFiles("1.0.0"), "notes.txt": "mine" }, name => closed.push(name));
    await expect(replaceFiles(folder, await getNewFiles())).resolves.toBe(3);
    expect(closed).toEqual(["background.js", "content.js", "manifest.json"]);
    expect(folder.toFiles()).toEqual({ ...createFiles("2.0.0"), "notes.txt": "mine" });
});

test("replaceFiles: if a write fails, everything is as before", async () => {
    const { "scripts/background.js": removed, ...before } = createFiles("1.0.0"); // It will be a new file
    let mustFail = true;
    const folder = new FakeFolder("ext", before, name => {
        if (name === "manifest.json" && mustFail) {
            mustFail = false;
            throw new Error("disk full");
        }
    });
    await expect(replaceFiles(folder, await getNewFiles())).rejects.toMatchObject({ code: "WRITE" });
    expect(folder.toFiles()).toEqual(before);
});

test("replaceFiles: it says so if the previous files cannot be put back", async () => {
    const folder = new FakeFolder("ext", createFiles("1.0.0"), name => {
        if (name !== "background.js") throw new Error("no permission");
    });
    await expect(replaceFiles(folder, await getNewFiles())).rejects.toMatchObject({ code: "BROKEN" });
});

test("findExtensionFolder: the chosen folder, or one inside it", async () => {
    const folder = new FakeFolder("ext", createFiles("1.0.0"));
    loadFrom(folder);
    await expect(findExtensionFolder(folder, NAME)).resolves.toBe(folder);
    expect(folder.toFiles()).toEqual(createFiles("1.0.0")); // The check file is removed

    const parent = new FakeFolder("parent", { "other/a.txt": "" });
    parent.entries.set("ext", folder);
    await expect(findExtensionFolder(parent, NAME)).resolves.toBe(folder);
});

test("findExtensionFolder: another folder, a copy and a Git repository", async () => {
    loadFrom(null);
    await expect(findExtensionFolder(new FakeFolder("a", { "a.txt": "" }), NAME)).rejects.toMatchObject({ code: "FOLDER" });
    const copy = new FakeFolder("copy", createFiles("1.0.0"));
    await expect(findExtensionFolder(copy, NAME)).rejects.toMatchObject({ code: "COPY" });
    expect(copy.toFiles()).toEqual(createFiles("1.0.0"));

    const repository = new FakeFolder("repository", { ...createFiles("1.0.0"), ".git/HEAD": "" });
    loadFrom(repository);
    await expect(findExtensionFolder(repository, NAME)).rejects.toMatchObject({ code: "GIT" });
});
