const DAY = 24 * 60 * 60 * 1000;
const levels = (value = 40) => Object.fromEntries(Array.from({ length: 700 }, (_, i) => [100 + i, value]));
const data = (generatedAt, value) => ({ generatedAt, levels: levels(value), provisional: [105] });

async function start(stored, response) {
    jest.resetModules();
    global.levels_dict = levels(10);
    global.levels_provisional = [];
    global.levels_topics = { 100: [1] };
    global.levels_topic_names = { 1: "Own" };
    global.levels_generated_at = "2027-01-10";
    global.chrome = { storage: { local: { get: async () => stored, set: jest.fn(async values => Object.assign(stored, values)) } } };
    global.fetch = jest.fn(async () => response ?? { ok: false, status: 404 });
    jest.spyOn(console, "log").mockImplementation(() => {});
    const module = require("./levels");
    await module.levelsReady;
    await new Promise(resolve => setTimeout(resolve, 0));
    return module;
}

test("uses the downloaded levels when they are newer", async () => {
    const { isProvisionalLevel, getLevelTitle } = await start({ levelsData: data("2027-01-17", 40), levelsCheckedAt: Date.now() });
    expect(levels_dict[100]).toBe(40);
    expect(isProvisionalLevel("105")).toBe(true);
    expect(getLevelTitle("105", 40)).toMatch(/Provisional/);
    expect(getLevelTitle("100", 40)).toBe("40 de 100");
    expect(fetch).not.toHaveBeenCalled();
});

test("ignores the downloaded levels when the extension brings newer ones", async () => {
    await start({ levelsData: data("2027-01-03", 40), levelsCheckedAt: Date.now() });
    expect(levels_dict[100]).toBe(10);
});

test("downloads once a day and stores what is newer", async () => {
    const stored = { levelsCheckedAt: Date.now() - DAY - 1 };
    await start(stored, { ok: true, json: async () => data("2027-01-17", 40) });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(stored.levelsData.generatedAt).toBe("2027-01-17");
});

test("keeps working when the download fails or brings something else", async () => {
    for (const response of [undefined, { ok: true, json: async () => ({ hello: 1 }) }, { ok: true, json: async () => ({ ...data("2027-01-17"), levels: { 100: "<b>" } }) }]) {
        const stored = {};
        await start(stored, response);
        expect(stored.levelsData).toBeUndefined();
        expect(levels_dict[100]).toBe(10);
    }
});

test("the downloaded topics are used only if they are complete", async () => {
    const topics = Object.fromEntries(Object.keys(levels()).map(id => [id, [2]]));
    const storedWith = extra => ({ levelsData: { ...data("2027-01-17", 40), ...extra }, levelsCheckedAt: Date.now() });
    await start(storedWith({ topics, topicNames: { 2: "New" } }));
    expect(levels_topics[100]).toEqual([2]);
    for (const extra of [{}, { topics }, { topics, topicNames: { 3: "Other" } }, { topics: {}, topicNames: {} }]) {
        await start(storedWith(extra));
        expect(levels_dict[100]).toBe(40);
        expect(levels_topics).toEqual({ 100: [1] });
        expect(levels_topic_names).toEqual({ 1: "Own" });
    }
});

test("names of the levels at their limits", async () => {
    const { getLevelName } = await start({ levelsCheckedAt: Date.now() });
    Object.assign(global, { LEVEL_EASY: 50, LEVEL_MEDIUM: 77, LEVEL_HARD: 95 });
    expect([null, 0, 50, 51, 77, 78, 94, 95, 100].map(getLevelName))
        .toEqual(["unknown", "easy", "easy", "medium", "medium", "hard", "hard", "very_hard", "very_hard"]);
});
