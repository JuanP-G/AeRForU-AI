// Keeps in the browser which problems the user has solved or tried, so that they are shown at once.
// The first time the whole history is read. Afterwards, only the submissions made since the last visit:
// usually a single request, instead of one or more for every problem of the page.

const HISTORY_VERSION = 1; // Raise it if what is stored changes: the previous one is discarded
const HISTORY_PAGE = 20; // The judge does not give more submissions at a time
const HISTORY_PARALLEL = 6;
const HISTORY_MAX_PAGES = 60; // Some users have more than 500, and the last ones are slow
const HISTORY_FULL_INTERVAL = 7 * 24 * 60 * 60 * 1000; // The judge may evaluate old submissions again
const HISTORY_PENDING_LIMIT = 24 * 60 * 60 * 1000;
const FINAL_VERDICTS = ["AC", "PE", "WA", "CE", "RTE", "TL", "ML", "OL", "RF", "IR"];

async function getJson(url) {
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
}

async function downloadHistoryPage(userID, start) {
    const page = await getJson(`https://aceptaelreto.com/ws/user/${userID}/submissions?start=${start}&size=${HISTORY_PAGE}`);
    return page.submission;
}

/**
 * Submissions of the user with a number higher than `after`, from the newest to the oldest.
 * isComplete is false if there are too many and the oldest ones are missing.
 */
async function downloadSubmissions(userID, after = 0) {
    const found = new Map(); // By number: one sent meanwhile moves the rest, and some come twice
    let start = 1;
    let parallel = after > 0 ? 1 : HISTORY_PARALLEL;
    while (start < HISTORY_MAX_PAGES * HISTORY_PAGE) {
        const pages = await Promise.all(Array.from({ length: parallel },
            (_, i) => downloadHistoryPage(userID, start + i * HISTORY_PAGE)));
        const previousSize = found.size;
        let isEnd = false;
        for (const page of pages) {
            const newer = page.filter(submission => submission.num > after);
            newer.forEach(submission => found.set(submission.num, submission));
            if (newer.length < HISTORY_PAGE) isEnd = true;
        }
        if (isEnd) return { submissions: [...found.values()], isComplete: true };
        if (found.size === previousSize) throw new Error("The judge repeats the same submissions");
        start += parallel * HISTORY_PAGE;
        parallel = HISTORY_PARALLEL;
    }
    return { submissions: [...found.values()], isComplete: false };
}

/** Submissions of a problem, from the newest until one that solves it. */
async function downloadProblemSubmissions(userID, problemId) {
    const submissions = [];
    let url = `https://aceptaelreto.com/ws/user/${userID}/submissions/problem/${problemId}`;
    while (url) {
        const page = await getJson(url);
        submissions.push(...page.submission.map(submission => ({ ...submission, problem: { num: problemId } })));
        const isEnd = page.submission.length === 0 || page.submission.some(submission => submission.result === "AC");
        url = isEnd ? undefined : page.nextLink;
    }
    return submissions;
}

/** Completes a history without its oldest submissions, asking only for the problems that may change. */
async function addOldestProblems(history) {
    const tried = (await getJson(`https://aceptaelreto.com/ws/user/${history.userID}/problems/all`)).problem;
    const doubtful = tried.map(problem => problem.num).filter(id => !isSolvedIn(history, id));
    const submissions = [];
    const chunkSize = 20;
    for (let i = 0; i < doubtful.length; i += chunkSize) {
        const chunk = doubtful.slice(i, i + chunkSize);
        submissions.push(...(await Promise.all(chunk.map(id => downloadProblemSubmissions(history.userID, id)))).flat());
    }
    return { ...addToHistory(history, submissions), lastNum: history.lastNum };
}

function isPending(submission) {
    return !FINAL_VERDICTS.includes(submission.result)
        && Date.now() - submission.submissionDate < HISTORY_PENDING_LIMIT;
}

/** Adds the submissions to the summary: for each problem, whether it is solved and its last submission. */
function addToHistory(history, submissions) {
    const problems = { ...history.problems };
    for (const { num, problem, result, submissionDate } of submissions) {
        const known = problems[problem.num];
        const last = known && known.num > num ? known : { num, result, date: submissionDate };
        problems[problem.num] = { ...last, ac: result === "AC" || Boolean(known && known.ac) };
    }
    // One still in the queue has to be read again next time, with everything after it
    const pending = submissions.filter(isPending).map(submission => submission.num - 1);
    const newest = submissions.reduce((max, submission) => Math.max(max, submission.num), history.lastNum);
    return { ...history, problems, lastNum: Math.min(newest, ...pending) };
}

/** The whole history of any user. It is not stored. */
async function downloadHistory(userID) {
    const { submissions, isComplete } = await downloadSubmissions(userID);
    const empty = { version: HISTORY_VERSION, userID: String(userID), fullAt: Date.now(), lastNum: 0, problems: {} };
    const history = addToHistory(empty, submissions);
    return isComplete ? history : addOldestProblems(history);
}

/** What is stored for this user, or null. It does not use the network. */
async function loadHistory(userID) {
    const { history } = await chrome.storage.local.get("history");
    const isValid = history && history.version === HISTORY_VERSION && history.userID === String(userID);
    return isValid ? history : null;
}

async function refreshHistory(userID) {
    const history = await downloadHistory(userID);
    await chrome.storage.local.set({ history }); // Only when it is complete: a part of it would hide the rest forever
    return history;
}

/** Up-to-date history of the user of the browser. Throws if the judge does not answer. */
async function syncHistory(userID) {
    const stored = await loadHistory(userID);
    if (!stored) return refreshHistory(userID);

    const { submissions, isComplete } = await downloadSubmissions(userID, stored.lastNum);
    if (!isComplete) return refreshHistory(userID);
    let history = stored;
    if (submissions.length > 0) {
        history = addToHistory(stored, submissions);
        await chrome.storage.local.set({ history });
    }
    if (Date.now() - stored.fullAt > HISTORY_FULL_INTERVAL) {
        // Not awaited: the page does not wait for it, the next one will use it
        refreshHistory(userID).catch(error => console.log("AeRForU: " + error.message));
    }
    return history;
}

/** Up-to-date history or, if the judge does not answer, the stored one; null if there is none. */
async function getHistory(userID) {
    try {
        return await syncHistory(userID);
    } catch (error) {
        console.log("AeRForU: could not update the history. " + error.message);
        return loadHistory(userID);
    }
}

function isSolvedIn(history, problemId) {
    return Boolean(history.problems[problemId] && history.problems[problemId].ac);
}

try {
    module.exports = { downloadHistory, loadHistory, syncHistory, getHistory, isSolvedIn };
}
catch (e) {
    // Do nothing, this is for testing purposes
}
