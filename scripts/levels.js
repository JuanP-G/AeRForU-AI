// Keeps the difficulty levels up to date without having to update the extension.
// data/levels.js comes with the extension and always works; a newer copy is downloaded once a day at most.

const LEVELS_URL = "https://raw.githubusercontent.com/JuanP-G/AeRForU-AI/main/data/levels.json";
const LEVELS_CHECK_INTERVAL = 24 * 60 * 60 * 1000;

function areValidLevels(data) {
    return Boolean(data)
        && /^\d{4}-\d{2}-\d{2}$/.test(data.generatedAt)
        && Array.isArray(data.provisional)
        && typeof data.levels === "object" && data.levels !== null
        && Object.keys(data.levels).length >= 700
        && Object.entries(data.levels).every(([id, level]) =>
            /^\d+$/.test(id) && Number.isInteger(level) && level >= 0 && level <= 100);
}

function applyLevels(data) {
    levels_dict = data.levels;
    levels_provisional = data.provisional;
    levels_generated_at = data.generatedAt;
    if (areValidTopics(data)) {
        levels_topics = data.topics;
        levels_topic_names = data.topicNames;
    }
}

/** A copy downloaded by an earlier version has no topics: then, the ones that come with the extension are used. */
function areValidTopics({ topics, topicNames }) {
    return Boolean(topics) && Boolean(topicNames)
        && Object.keys(topics).length >= 700
        && Object.values(topics).every(ids => Array.isArray(ids) && ids.every(id => typeof topicNames[id] === "string"));
}

async function loadLevels() {
    const { levelsData, levelsCheckedAt = 0 } = await chrome.storage.local.get(["levelsData", "levelsCheckedAt"]);
    // After updating the extension, its own levels may be newer than the downloaded ones
    if (areValidLevels(levelsData) && levelsData.generatedAt > levels_generated_at) {
        applyLevels(levelsData);
    }
    if (Date.now() - levelsCheckedAt > LEVELS_CHECK_INTERVAL) {
        downloadLevels(); // Not awaited: the page does not wait for it, the next one will use it
    }
}

async function downloadLevels() {
    try {
        await chrome.storage.local.set({ levelsCheckedAt: Date.now() });
        const response = await fetch(LEVELS_URL, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!areValidLevels(data)) throw new Error("Unexpected content");
        if (data.generatedAt > levels_generated_at) {
            await chrome.storage.local.set({ levelsData: data });
        }
    } catch (error) {
        console.log("AeRForU: could not download newer levels, using the current ones. " + error.message);
    }
}

/** Name of the level, the same one that getLevelsText uses. */
function getLevelName(level) {
    if (level === null) return "unknown";
    if (level <= LEVEL_EASY) return "easy";
    if (level <= LEVEL_MEDIUM) return "medium";
    return level < LEVEL_HARD ? "hard" : "very_hard";
}

function isProvisionalLevel(problemId) {
    return levels_provisional.includes(Number(problemId));
}

/** Tooltip of a level: the number and, if it is provisional, why. */
function getLevelTitle(problemId, level) {
    if (level === null) return "Todavía no hay datos suficientes";
    return isProvisionalLevel(problemId)
        ? `${level} de 100. Provisional: lo ha intentado poca gente y puede cambiar`
        : `${level} de 100`;
}

// If the storage fails, the levels that come with the extension are used
const levelsReady = loadLevels().catch(error => console.log("AeRForU: " + error.message));

try {
    module.exports = { areValidLevels, loadLevels, downloadLevels, areValidTopics, getLevelName, isProvisionalLevel, getLevelTitle, levelsReady };
}
catch (e) {
    // Do nothing, this is for testing purposes
}
