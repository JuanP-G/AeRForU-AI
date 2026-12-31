// Filters of the problem lists, by status and by level. They work with what each row already has
// (data-status and data-level): they ask the judge for nothing.

const FILTERS_KEY = "aerforu-filters"; // In sessionStorage: kept from one volume to another, forgotten with the tab
const FILTER_LEVELS = ["easy", "medium", "hard", "very_hard", "unknown"];
const FILTER_STATUSES = {
    all: { text: "Todos", title: "", matches: () => true },
    unsolved: { text: "No hechos", title: "Los que aún no has resuelto, los hayas intentado o no", matches: status => status !== "ac" },
    tried: { text: "Intentados", title: "Los que has intentado y aún no has resuelto", matches: status => status === "tried" },
    ac: { text: "Hechos", title: "Los que ya has resuelto", matches: status => status === "ac" }
};

let listFilters = readFilters();

function readFilters() {
    let saved = {};
    try {
        saved = JSON.parse(sessionStorage.getItem(FILTERS_KEY)) || {};
    }
    catch (error) {
        // Nothing usable was saved: without filters
    }
    return {
        status: Object.hasOwn(FILTER_STATUSES, saved.status) ? saved.status : "all",
        levels: Array.isArray(saved.levels) ? FILTER_LEVELS.filter(level => saved.levels.includes(level)) : []
    };
}

/** Name of the level, the same one that getLevelsText uses. */
function getLevelName(level) {
    if (level === null) return "unknown";
    if (level <= LEVEL_EASY) return "easy";
    if (level <= LEVEL_MEDIUM) return "medium";
    return level < LEVEL_HARD ? "hard" : "very_hard";
}

/** problem: { status, level }. What is not known yet (undefined) does not hide the problem. */
function matchesFilters(problem, filters) {
    const statusMatches = problem.status === undefined || FILTER_STATUSES[filters.status].matches(problem.status);
    const levelMatches = problem.level === undefined || filters.levels.length === 0 || filters.levels.includes(problem.level);
    return statusMatches && levelMatches;
}

/** Shows only the rows that match, and updates the bar. It has to be called when the status or level of the rows change. */
async function applyFilters() {
    const levelTexts = await getLevelsText(SHOW_LEVEL_TEXT);
    const rows = Array.from(document.getElementById("problemsInfo-table").children);
    const problems = rows.map(row => row.dataset);
    const count = filters => problems.filter(problem => matchesFilters(problem, filters)).length;

    rows.forEach(row => { row.style.display = matchesFilters(row.dataset, listFilters) ? "" : "none"; });

    const bar = getFiltersBar();
    const statusGroup = bar.querySelector(".aerforu-status");
    const levelGroup = bar.querySelector(".aerforu-levels");
    const hasStatus = problems.some(problem => problem.status !== undefined); // Not without a session
    const hasLevels = problems.some(problem => problem.level !== undefined); // Not if the option is off
    statusGroup.style.display = hasStatus ? "" : "none";
    levelGroup.style.display = hasLevels ? "" : "none";

    // Each number is what would be seen by choosing it, with the filter of the other group
    for (const button of statusGroup.children) {
        const status = button.dataset.value;
        paintFilterButton(button, FILTER_STATUSES[status].text, count({ ...listFilters, status }), listFilters.status === status);
    }
    for (const button of levelGroup.children) {
        const level = button.dataset.value;
        const isSelected = listFilters.levels.includes(level);
        paintFilterButton(button, levelTexts[level], count({ ...listFilters, levels: [level] }), isSelected);
        const exists = level !== "unknown" || isSelected || problems.some(problem => problem.level === level);
        button.style.display = exists ? "" : "none";
    }

    const isFiltering = (hasStatus && listFilters.status !== "all") || (hasLevels && listFilters.levels.length > 0);
    const shown = count(listFilters);
    bar.querySelector(".aerforu-result").style.display = isFiltering ? "" : "none";
    bar.querySelector(".aerforu-count").textContent = shown === 0
        ? "Ningún problema de esta lista cumple los filtros."
        : `Mostrando ${shown} de ${rows.length}.`;
}

function paintFilterButton(button, text, number, isSelected) {
    button.textContent = `${text} (${number})`;
    button.classList.toggle("btn-primary", isSelected);
    button.classList.toggle("btn-default", !isSelected);
    button.setAttribute("aria-pressed", isSelected);
}

function setFilters(changes) {
    listFilters = { ...listFilters, ...changes };
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(listFilters));
    applyFilters();
}

function toggleLevelFilter(level) {
    const { levels } = listFilters;
    setFilters({ levels: levels.includes(level) ? levels.filter(other => other !== level) : [...levels, level] });
}

/** The bar with the buttons, between the title and the table. The first time, it creates it. */
function getFiltersBar() {
    let bar = document.getElementById("aerforu-filters");
    if (bar !== null) return bar;

    bar = document.createElement("div");
    bar.id = "aerforu-filters";
    bar.style.cssText = "display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin-bottom: 12px;";

    const statusGroup = createFilterGroup("aerforu-status", "Filtrar por estado", Object.keys(FILTER_STATUSES), status => setFilters({ status }));
    for (const button of statusGroup.children) button.title = FILTER_STATUSES[button.dataset.value].title;
    const levelGroup = createFilterGroup("aerforu-levels", "Filtrar por nivel. Se pueden elegir varios", FILTER_LEVELS, toggleLevelFilter);

    const result = document.createElement("span");
    result.className = "aerforu-result";
    const count = document.createElement("span");
    count.className = "aerforu-count";
    count.setAttribute("role", "status");
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "btn btn-link btn-sm";
    clear.textContent = "Quitar filtros";
    clear.addEventListener("click", () => setFilters({ status: "all", levels: [] }));
    result.append(count, clear);

    bar.append(statusGroup, levelGroup, result);
    document.querySelector("#problemsInfo table").before(bar);
    return bar;
}

function createFilterGroup(className, label, values, onChoose) {
    const group = document.createElement("div");
    group.className = `btn-group btn-group-sm ${className}`;
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    group.title = label;
    for (const value of values) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-default";
        button.dataset.value = value;
        button.addEventListener("click", () => onChoose(value));
        group.appendChild(button);
    }
    return group;
}

try {
    module.exports = { getLevelName, matchesFilters, readFilters };
}
catch (e) {
    // Do nothing, this is for testing purposes
}
