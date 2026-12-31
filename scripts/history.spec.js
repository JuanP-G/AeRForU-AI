const { downloadHistory, loadHistory, syncHistory, getHistory, isSolvedIn } = require('./history');

const USER = 5;
const DAY = 24 * 60 * 60 * 1000;
const realFetch = global.fetch;
let stored;
let submissions; // What the simulated judge has, from the newest to the oldest

const submission = (num, problemId, result, date = 1700000000000 + num) =>
    ({ num, problem: { num: problemId }, result, submissionDate: date });

beforeEach(() => {
    stored = {};
    submissions = [];
    global.chrome = {
        storage: {
            local: {
                get: async key => ({ [key]: stored[key] }),
                set: async items => { Object.assign(stored, structuredClone(items)); }
            }
        }
    };
    global.fetch = jest.fn(async url => {
        const ofProblem = url.match(/submissions\/problem\/(\d+)$/);
        if (ofProblem) return { ok: true, json: async () => ({ submission: submissions
            .filter(({ problem }) => problem.num === Number(ofProblem[1])).map(({ problem, ...rest }) => rest) }) };
        if (url.endsWith("/problems/all")) return { ok: true, json: async () => ({
            problem: [...new Set(submissions.map(({ problem }) => problem.num))].map(num => ({ num })) }) };
        const start = Number(new URL(url).searchParams.get("start"));
        return { ok: true, json: async () => ({ submission: submissions.slice(start - 1, start + 19) }) };
    });
    jest.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
    global.fetch = realFetch;
    jest.restoreAllMocks();
});

test('the first time it reads every page and summarizes each problem', async () => {
    submissions = Array.from({ length: 150 }, (_, i) => submission(1000 - i, 100 + i, "WA"));
    submissions.push(submission(3, 7, "WA"), submission(2, 7, "AC"), submission(1, 8, "TL"));
    const history = await syncHistory(USER);
    expect(Object.keys(history.problems)).toHaveLength(152);
    expect(history.lastNum).toBe(1000);
    expect(history.problems[7]).toEqual({ num: 3, result: "WA", date: 1700000000003, ac: true }); // Solved, although the last one fails
    expect(isSolvedIn(history, 7)).toBe(true);
    expect(isSolvedIn(history, 8)).toBe(false);
    expect(isSolvedIn(history, 9)).toBe(false);
    expect(await loadHistory(USER)).toEqual(history);
});

test('afterwards one request is enough', async () => {
    submissions = Array.from({ length: 50 }, (_, i) => submission(100 - i, 100 + i, "AC"));
    const first = await syncHistory(USER);
    fetch.mockClear();
    expect(await syncHistory(USER)).toEqual(first);
    expect(fetch).toHaveBeenCalledTimes(1);

    submissions.unshift(submission(102, 300, "AC"), submission(101, 300, "WA"));
    fetch.mockClear();
    const second = await syncHistory(USER);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(second.problems[300]).toMatchObject({ num: 102, ac: true });
    expect(second.problems[100]).toEqual(first.problems[100]);
});

test('more than a page of new submissions leaves no gap', async () => {
    submissions = [submission(1, 100, "AC")];
    await syncHistory(USER);
    submissions = Array.from({ length: 60 }, (_, i) => submission(61 - i, 200 + i, "WA")).concat(submissions);
    const history = await syncHistory(USER);
    expect(Object.keys(history.problems)).toHaveLength(61);
});

test('with a huge history, the oldest part is asked by problem', async () => {
    submissions = Array.from({ length: 3000 }, (_, i) => submission(3000 - i, 100 + i % 50, i % 50 === 0 ? "WA" : "AC"));
    submissions[1] = submission(2999, 101, "IQ", Date.now());
    submissions.push(submission(-1, 100, "AC"), submission(-2, 900, "TL"), submission(-3, 901, "AC"), submission(-4, 901, "WA"));
    const history = await syncHistory(USER);
    expect(fetch.mock.calls.length).toBeLessThan(70); // 151 pages
    expect(history.problems[100]).toMatchObject({ num: 3000, result: "WA", ac: true });
    expect(history.problems[900]).toMatchObject({ num: -2, result: "TL", ac: false });
    expect(history.problems[901]).toMatchObject({ num: -3, ac: true });
    expect(Object.keys(history.problems)).toHaveLength(52);
    expect(history.lastNum).toBe(2998); // The one in the queue is still read again
});

test('a submission in the queue is read again until it has a verdict', async () => {
    submissions = [submission(12, 101, "AC", Date.now()), submission(11, 100, "IQ", Date.now()), submission(10, 99, "AC")];
    expect((await syncHistory(USER)).lastNum).toBe(10);
    submissions[1] = submission(11, 100, "AC", Date.now());
    const history = await syncHistory(USER);
    expect(isSolvedIn(history, 100)).toBe(true);
    expect(history.lastNum).toBe(12);
});

test('an old submission with an unknown verdict does not stop the rest', async () => {
    submissions = [submission(12, 101, "AC"), submission(11, 100, "??")];
    expect((await syncHistory(USER)).lastNum).toBe(12);
});

test('a history read halfway is not stored', async () => {
    submissions = Array.from({ length: 200 }, (_, i) => submission(500 - i, 100 + i, "AC"));
    const judge = global.fetch;
    global.fetch = jest.fn(url => url.includes("start=121&") ? Promise.resolve({ ok: false, status: 502 }) : judge(url));
    await expect(syncHistory(USER)).rejects.toThrow("HTTP 502");
    expect(stored.history).toBeUndefined();
    expect(await getHistory(USER)).toBeNull();
});

test('without the judge, the stored history is used', async () => {
    submissions = [submission(1, 100, "AC")];
    const history = await syncHistory(USER);
    global.fetch = jest.fn(async () => { throw new Error("No network"); });
    expect(await getHistory(USER)).toEqual(history);
});

test('the history of one user is never used for another', async () => {
    submissions = [submission(1, 100, "AC")];
    await syncHistory(USER);
    submissions = [submission(2, 200, "AC")];
    expect(await loadHistory(6)).toBeNull();
    expect(Object.keys((await syncHistory("6")).problems)).toEqual(["200"]);
    expect(await loadHistory(USER)).toBeNull();
});

test('the history of a visited profile is not stored', async () => {
    submissions = [submission(1, 100, "AC")];
    expect(isSolvedIn(await downloadHistory(6), 100)).toBe(true);
    expect(stored).toEqual({});
});

test('everything is read again after a week, without making the page wait', async () => {
    submissions = [submission(2, 101, "AC"), submission(1, 100, "AC")];
    await syncHistory(USER);
    stored.history.fullAt -= 8 * DAY;
    submissions[1] = submission(1, 100, "WA"); // Evaluated again
    expect(isSolvedIn(await syncHistory(USER), 100)).toBe(true);
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(isSolvedIn(await loadHistory(USER), 100)).toBe(false);
});

test('a judge that repeats pages does not cause endless requests', async () => {
    const page = Array.from({ length: 20 }, (_, i) => submission(100 - i, 100 + i, "AC"));
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ submission: page }) }));
    await expect(syncHistory(USER)).rejects.toThrow("repeats");
    expect(fetch.mock.calls.length).toBeLessThan(20);
});

test('with the real judge: elferni', async () => {
    global.fetch = realFetch;
    const history = await downloadHistory(8);
    const response = await fetch("https://aceptaelreto.com/ws/user/8/problems/all", { headers: { Accept: "application/json" } });
    const tried = (await response.json()).problem.map(problem => String(problem.num));
    expect(Object.keys(history.problems).sort()).toEqual(tried.sort());
    expect(history.problems[331]).toMatchObject({ ac: false, result: "WA" });
    expect(history.problems[332]).toBeUndefined();
    expect(isSolvedIn(history, 116)).toBe(true);
}, 20000);
