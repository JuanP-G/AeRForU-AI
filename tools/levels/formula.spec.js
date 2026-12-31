const { computeLevels, distanceToTrend, invert } = require("./formula");

const problem = (num, users, solved, failures = {}) => ({
    num, totalUsers: users, dacu: solved, wa: 0, tl: 0, ml: 0, rte: 0, pe: 0, ...failures
});
// 100 ordinary problems, each one with fewer attempts than the one before, as happens in the judge
const ordinary = () => Array.from({ length: 100 }, (_, i) =>
    problem(100 + i, Math.round(1000 * 0.97 ** i), Math.round(800 * 0.97 ** i), { wa: Math.round(1500 * 0.97 ** i), tl: Math.round(200 * 0.97 ** i) }));
const replace = (problems, changed) => problems.map(p => p.num === changed.num ? changed : p);

test("a problem that few people try and many fail is harder than its neighbours", () => {
    const problems = replace(ordinary(), problem(150, 60, 20, { wa: 200, tl: 150 }));
    const { levels } = computeLevels(problems, {});
    expect(levels[150]).toBeGreaterThan(levels[149]);
    expect(levels[150]).toBeGreaterThan(levels[151]);
    expect(levels[150]).toBeGreaterThanOrEqual(90);
});

test("a problem is not harder just for being new", () => {
    const { levels } = computeLevels(ordinary(), {});
    const average = nums => nums.reduce((total, num) => total + levels[num], 0) / nums.length;
    const range = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);
    expect(Math.abs(average(range(170, 200)) - average(range(120, 150)))).toBeLessThan(15);
});

test("the first problems are not harder because beginners fail more in them", () => {
    const problems = ordinary().map(p => ({ ...p, dacu: Math.round(p.totalUsers * (0.6 + 0.003 * (p.num - 100))) }));
    const { levels } = computeLevels(problems, {});
    const average = (from, to) => Array.from({ length: to - from }, (_, i) => levels[from + i]).reduce((a, b) => a + b, 0) / (to - from);
    expect(Math.abs(average(100, 130) - average(170, 200))).toBeLessThan(15);
});

test("with few attempts, the topic decides", () => {
    const EASY = 1, HARD = 2;
    const problems = ordinary().map(p => p.num % 2 === 0 ? { ...p, dacu: Math.round(p.dacu / 3), tl: p.tl * 5 } : p);
    const topics = Object.fromEntries(problems.map(p => [p.num, [p.num % 2 === 0 ? HARD : EASY]]));
    const build = topic => computeLevels([...problems, problem(200, 6, 5, { wa: 8 })], { ...topics, 200: [topic] }).levels[200];
    expect(build(HARD)).toBeGreaterThan(build(EASY));
});

test("marks as provisional what fewer than 30 people tried, and gives no level below 5", () => {
    const problems = [...ordinary(), problem(200, 29, 20), problem(201, 30, 20), problem(202, 4, 4)];
    const { levels, provisional } = computeLevels(problems, {});
    expect(provisional).toContain(200);
    expect(provisional).not.toContain(201);
    expect(levels[202]).toBeUndefined();
});

test("does not depend on the order of the problems", () => {
    expect(computeLevels(ordinary().reverse(), {})).toEqual(computeLevels(ordinary(), {}));
});

test("the distance to a straight trend is zero, also at the ends", () => {
    const nums = Array.from({ length: 60 }, (_, i) => i);
    distanceToTrend(nums, nums.map(n => 5 - 0.1 * n)).forEach(v => expect(v).toBeCloseTo(0, 8));
});

test("invert", () => {
    expect(invert([[0, 2], [4, 0]])).toEqual([[0, 0.25], [0.5, 0]]);
});
