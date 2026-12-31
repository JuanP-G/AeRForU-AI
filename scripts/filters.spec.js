require('../data/levels.js');
const { getLevelName, matchesFilters, readFilters } = require('./filters');

const none = { status: "none", level: "medium" };
const tried = { status: "tried", level: "hard" };
const solved = { status: "ac", level: "unknown" };
const shown = filters => [none, tried, solved].filter(problem => matchesFilters(problem, filters));

test('without filters, everything is shown', () => {
    expect(shown({ status: "all", levels: [] })).toEqual([none, tried, solved]);
});

test('by status: the tried ones are not solved either', () => {
    expect(shown({ status: "unsolved", levels: [] })).toEqual([none, tried]);
    expect(shown({ status: "tried", levels: [] })).toEqual([tried]);
    expect(shown({ status: "ac", levels: [] })).toEqual([solved]);
});

test('by level: several at once, and together with the status', () => {
    expect(shown({ status: "all", levels: ["medium", "unknown"] })).toEqual([none, solved]);
    expect(shown({ status: "unsolved", levels: ["medium", "unknown"] })).toEqual([none]);
    expect(shown({ status: "ac", levels: ["easy"] })).toEqual([]);
});

test('what is not known yet does not hide problems', () => {
    expect(matchesFilters({ level: "easy" }, { status: "ac", levels: ["easy"] })).toBe(true);
    expect(matchesFilters({ status: "ac" }, { status: "ac", levels: ["easy"] })).toBe(true);
});

test('names of the levels at their limits', () => {
    expect([null, 0, 50, 51, 77, 78, 94, 95, 100].map(getLevelName))
        .toEqual(["unknown", "easy", "easy", "medium", "medium", "hard", "hard", "very_hard", "very_hard"]);
});

test('saved filters: only the known values are used', () => {
    const read = saved => {
        global.sessionStorage = { getItem: () => saved };
        return readFilters();
    };
    const empty = { status: "all", levels: [] };
    expect(read('{"status":"tried","levels":["hard","easy"]}')).toEqual({ status: "tried", levels: ["easy", "hard"] });
    expect(read('{"status":"toString","levels":["other"]}')).toEqual(empty);
    expect(read(null)).toEqual(empty);
    expect(read("not json")).toEqual(empty);
    delete global.sessionStorage;
    expect(readFilters()).toEqual(empty);
});
