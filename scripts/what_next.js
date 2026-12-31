// "¿Qué hago ahora?" in the home page: a few problems chosen for the user, and why each one.
// The margins come from public histories: people solve 97 % of the problems of their usual level,
// around 90 % of those 10 or 20 points harder, and quickly fewer from there on.

const WHAT_NEXT_COUNT = 4;
const WHAT_NEXT_RECENT = 20;     // The usual level is the median of the last problems solved
const WHAT_NEXT_MIN_SOLVED = 8;  // With fewer, there is no usual level yet
const WHAT_NEXT_MARGIN = 10;     // Up to this distance, a problem is of the usual level
const WHAT_NEXT_STEP = 20;       // And up to this one, a bit harder
const WHAT_NEXT_MIN_TOPIC = 5;   // Smaller topics always seem forgotten
const BASIC_TOPICS = [4, 5, 6];  // Expresiones, Condicionales, Bucles simples
const VAGUE_TOPICS = [25, 42];   // Ad-hoc, Otras: they say nothing to the user

/** Median level of the last problems solved, or null if there are too few. */
function getUsualLevel(problems, levels) {
    const recent = Object.entries(problems)
        .filter(([id, { ac }]) => ac && levels[id] !== undefined)
        .sort((a, b) => b[1].date - a[1].date)
        .slice(0, WHAT_NEXT_RECENT)
        .map(([id]) => levels[id])
        .sort((a, b) => a - b);
    return recent.length < WHAT_NEXT_MIN_SOLVED ? null : recent[Math.floor(recent.length / 2)];
}

/** For each topic: its problems, how many are solved, and which part of those within reach is. */
function getTopicProgress(problems, { levels, topics, topicNames }, maxLevel) {
    const progress = {};
    for (const [id, topicIds] of Object.entries(topics)) {
        for (const topic of topicIds) {
            const entry = progress[topic] ??= { id: topic, name: topicNames[topic], total: 0, solved: 0, reachable: 0, reachableSolved: 0 };
            const isSolved = Boolean(problems[id] && problems[id].ac);
            entry.total++;
            if (isSolved) entry.solved++;
            if (isSolved || levels[id] <= maxLevel) {
                entry.reachable++;
                if (isSolved) entry.reachableSolved++;
            }
        }
    }
    return Object.values(progress);
}

/**
 * Up to four proposals: { id, kind, topic?, last? }. The same history always gives the same ones.
 * problems: those of the history. data: { levels, provisional, topics, topicNames }.
 * shown: { ids, topics } already proposed, which are left for the end.
 */
function chooseProblems(problems, data, shown = { ids: [], topics: [] }) {
    const { levels, provisional, topics } = data;
    const usual = getUsualLevel(problems, levels);
    const chosen = [];
    const isFree = id => !shown.ids.includes(id) && !chosen.some(proposal => proposal.id === id);
    const add = (id, kind, details) => {
        if (id !== undefined && chosen.length < WHAT_NEXT_COUNT) chosen.push({ id, kind, ...details });
    };

    const ids = Object.keys(levels).map(Number);
    const untouched = ids.filter(id => problems[id] === undefined);
    const reliable = untouched.filter(id => !provisional.includes(id));
    // The closest to a level, among those between two others
    const closest = (candidates, target, min = 0, max = 100) => candidates
        .filter(id => isFree(id) && levels[id] >= min && levels[id] <= max)
        .sort((a, b) => Math.abs(levels[a] - target) - Math.abs(levels[b] - target) || a - b)[0];

    // One that was left unsolved: the easiest
    const maxLevel = usual === null ? 100 : usual + WHAT_NEXT_STEP;
    const pending = closest(ids.filter(id => problems[id] && !problems[id].ac), 0, 0, maxLevel);
    if (pending !== undefined) add(pending, "pending", { last: problems[pending].result });

    if (usual === null) {
        const basic = topic => reliable.filter(id => (topics[id] || []).includes(topic));
        BASIC_TOPICS.forEach(topic => add(closest(basic(topic), 0), "start"));
        while (chosen.length < WHAT_NEXT_COUNT) {
            const easiest = closest(reliable, 0);
            if (easiest === undefined) break;
            add(easiest, "start");
        }
        return chosen.sort((a, b) => (b.kind === "pending") - (a.kind === "pending") || levels[a.id] - levels[b.id]);
    }

    // Two of the topics with the smallest part solved, at the usual level
    const forgotten = getTopicProgress(problems, data, usual + WHAT_NEXT_MARGIN)
        .filter(topic => !VAGUE_TOPICS.includes(topic.id) && topic.reachable >= WHAT_NEXT_MIN_TOPIC
            && topic.reachableSolved * 2 < topic.reachable)
        .sort((a, b) => shown.topics.includes(a.id) - shown.topics.includes(b.id)
            || a.reachableSolved / a.reachable - b.reachableSolved / b.reachable
            || b.reachable - a.reachable || a.id - b.id);
    let fromTopics = 0;
    for (const topic of forgotten) {
        if (fromTopics === 2) break;
        const id = closest(reliable.filter(id => (topics[id] || []).includes(topic.id)),
            usual, usual - WHAT_NEXT_MARGIN, usual + WHAT_NEXT_MARGIN);
        if (id === undefined) continue;
        add(id, "topic", { topic });
        fromTopics++;
    }

    // One a bit harder
    add(closest(reliable, usual + (WHAT_NEXT_MARGIN + WHAT_NEXT_STEP) / 2,
        usual + WHAT_NEXT_MARGIN + 1, usual + WHAT_NEXT_STEP), "step");

    // And, to complete them, of the usual level or, if there are none left, the closest ones
    while (chosen.length < WHAT_NEXT_COUNT) {
        const fit = closest(reliable, usual, usual - WHAT_NEXT_MARGIN, usual + WHAT_NEXT_MARGIN);
        const left = fit ?? closest(ids.filter(id => !(problems[id] && problems[id].ac)), usual);
        if (left === undefined) break;
        add(left, fit !== undefined ? "fit" : "left");
    }
    return chosen;
}

/** Why it is proposed: only facts that the user can check. */
function getProposalReason({ kind, topic, last }) {
    const verdict = { TL: "TLE", ML: "MLE", OL: "OLE", IR: "IE" }[last] ?? last;
    switch (kind) {
        case "pending": return `Lo dejaste a medias: tu último envío dio ${verdict}.`;
        case "topic": return topic.solved === 0
            ? `Aún no has resuelto ninguno de los ${topic.total} de «${topic.name}».`
            : `Solo has resuelto ${topic.solved} de los ${topic.total} de «${topic.name}».`;
        case "step": return "Un poco más difícil de lo que sueles resolver.";
        case "fit": return "Del nivel que sueles resolver.";
        case "left": return "De los que te quedan, uno de los más cercanos a tu nivel.";
        default: return "De los más fáciles, para empezar.";
    }
}

const whatNextShown = { ids: [], topics: [] };

/** History of the user, or null if there is no user. Throws if there is a user but not their history. */
async function getWhatNextHistory() {
    const sessionUserID = await updateUserID(getUsername());
    const userID = sessionUserID || (await chrome.storage.local.get("userID")).userID;
    if (!userID) return null;
    const history = await getHistory(userID);
    if (history === null) throw new Error("There is no history");
    return history;
}

function insertWhatNextButton() {
    const box = document.querySelector("#content .jumbotron");
    if (box === null) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-primary btn-lg";
    button.textContent = "¿Qué hago ahora?";

    // Without the classes that home.js looks for in the problem of the week
    const panel = document.createElement("div");
    panel.id = "aerforu-what-next";
    panel.className = "panel panel-primary";
    panel.style.display = "none";
    panel.setAttribute("aria-live", "polite");
    panel.innerHTML = `
        <style>
            /* The judge's Bootstrap does not bring the styles of the lists */
            #aerforu-what-next .list-group-item { display: block; padding: 10px 15px; border-bottom: 1px solid #ddd; }
            #aerforu-what-next .list-group-item div { color: #333; }
            #aerforu-what-next a.list-group-item:hover { background-color: #f5f5f5; text-decoration: none; }
        </style>
        <div class="panel-heading" style="text-align: center"><h3 class="panel-title">¿Qué hago ahora?</h3></div>
        <div class="list-group"></div>
        <div class="panel-footer" style="text-align: right">
            <button type="button" class="btn btn-default btn-sm">Dame otros</button>
        </div>`;

    box.appendChild(button);
    box.after(panel);
    button.addEventListener("click", () => {
        button.style.display = "none";
        panel.style.display = "";
        showWhatNext(panel);
    });
    panel.querySelector(".panel-footer button").addEventListener("click", () => showWhatNext(panel));
}

async function showWhatNext(panel) {
    const list = panel.querySelector(".list-group");
    const more = panel.querySelector(".panel-footer button");
    more.disabled = true;
    showWhatNextMessage(list, "Buscando problemas para ti...");
    try {
        await levelsReady;
        const history = await getWhatNextHistory();
        const data = { levels: levels_dict, provisional: levels_provisional, topics: levels_topics, topicNames: levels_topic_names };
        const problems = history ? history.problems : {};
        let proposals = chooseProblems(problems, data, whatNextShown);
        if (proposals.length === 0 && whatNextShown.ids.length > 0) { // All of them have been shown: start again
            whatNextShown.ids = [];
            whatNextShown.topics = [];
            proposals = chooseProblems(problems, data);
        }
        if (proposals.length === 0) {
            showWhatNextMessage(list, "No te queda ningún problema por resolver. ¡Enhorabuena!");
            return;
        }
        const titles = await Promise.all(proposals.map(({ id }) => getProblemInfo(id).then(problem => problem.title)));
        const levelTexts = await getLevelsText();
        list.replaceChildren(...proposals.map((proposal, i) => createProposal(proposal, titles[i], levelTexts)));
        if (history === null) {
            const note = document.createElement("div");
            note.className = "list-group-item text-muted";
            note.textContent = "Inicia sesión para que los elija según lo que ya has resuelto.";
            list.appendChild(note);
        }
        whatNextShown.ids.push(...proposals.map(({ id }) => id));
        whatNextShown.topics.push(...proposals.filter(({ topic }) => topic).map(({ topic }) => topic.id));
    }
    catch (error) {
        console.log("AeRForU: could not choose problems. " + error.message);
        showWhatNextMessage(list, "No he podido consultar tus problemas. Prueba otra vez dentro de un rato.");
    }
    finally {
        more.disabled = false;
    }
}

function showWhatNextMessage(list, text) {
    const message = document.createElement("div");
    message.className = "list-group-item";
    message.textContent = text;
    list.replaceChildren(message);
}

function createProposal(proposal, title, levelTexts) {
    const item = document.createElement("a");
    item.className = "list-group-item";
    item.href = `https://aceptaelreto.com/problem/statement.php?id=${proposal.id}`;

    const name = document.createElement("strong");
    name.textContent = `${proposal.id} - ${title}`;
    const reason = document.createElement("div");
    reason.textContent = getProposalReason(proposal);
    item.append(name, reason);

    if (SHOW_LEVEL) {
        const value = levels_dict[proposal.id];
        const levelName = getLevelName(value);
        const level = document.createElement("strong");
        level.style.cssText = "float: right; margin-left: 12px;";
        level.style.color = { easy: "green", medium: "orange", hard: "red", very_hard: "purple" }[levelName];
        level.textContent = levelTexts[levelName] + (isProvisionalLevel(proposal.id) ? "*" : "");
        level.title = getLevelTitle(proposal.id, value);
        item.prepend(level);
    }
    return item;
}

if (typeof document !== "undefined") insertWhatNextButton(); // Not in the tests

try {
    module.exports = { getUsualLevel, chooseProblems, getProposalReason };
}
catch (e) {
    // Do nothing, this is for testing purposes
}
