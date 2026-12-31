const { getUsualLevel, chooseProblems, getProposalReason } = require('./what_next');

// 100-119: topic 6, all of level 50. 200-209: topic 19, level 55. 300-309: topic 20, level 45.
// 400-404: topic 43, level 65. 500-504: basic topics, level 5. 600: topic 19, level 90
const range = (from, count) => Array.from({ length: count }, (_, i) => from + i);
const data = { levels: {}, provisional: [], topics: {}, topicNames: { 4: "Expresiones", 5: "Condicionales", 6: "Bucles simples", 19: "Colas", 20: "Colas de prioridad", 43: "Grafos" } };
const addProblems = (ids, level, ...topics) => ids.forEach(id => { data.levels[id] = level; data.topics[id] = topics; });
addProblems(range(100, 20), 50, 6);
addProblems(range(200, 10), 55, 19);
addProblems(range(300, 10), 45, 20);
addProblems(range(400, 5), 65, 43);
addProblems([500, 501, 502, 503, 504], 5, 4, 5);
addProblems([600], 90, 19);

const solve = (...ids) => Object.fromEntries(ids.map((id, i) => [id, { ac: true, num: i, result: "AC", date: i }]));
const kinds = proposals => proposals.map(({ kind }) => kind);

test('usual level: median of the last ones, and none with a few', () => {
    expect(getUsualLevel(solve(...range(100, 7)), data.levels)).toBeNull();
    expect(getUsualLevel(solve(...range(100, 8)), data.levels)).toBe(50);
    expect(getUsualLevel(solve(...range(100, 15), ...range(200, 10), ...range(300, 9), 400), data.levels)).toBe(55);
    expect(getUsualLevel({ ...solve(...range(100, 8)), 9999: { ac: true, date: 99 } }, data.levels)).toBe(50); // Without level
});

test('one left unsolved, two of forgotten topics and one harder', () => {
    const problems = { ...solve(...range(100, 12), 200), 201: { ac: false, result: "TL", date: 1 }, 600: { ac: false, result: "WA", date: 1 } };
    const proposals = chooseProblems(problems, data);
    expect(kinds(proposals)).toEqual(["pending", "topic", "topic", "step"]);
    expect(proposals[0]).toMatchObject({ id: 201, last: "TL" }); // Not 600: out of reach
    expect(proposals[1]).toMatchObject({ id: 300, topic: { name: "Colas de prioridad", solved: 0, total: 10 } });
    expect(proposals[2]).toMatchObject({ id: 202, topic: { name: "Colas", solved: 1, total: 11 } });
    expect(proposals[3].id).toBe(400);
    expect(chooseProblems(problems, data)).toEqual(proposals); // Always the same
});

test('never one solved nor repeated, and other ones when asked again', () => {
    const problems = solve(...range(100, 12));
    const shown = { ids: [], topics: [] };
    for (let i = 0; i < 30; i++) {
        const proposals = chooseProblems(problems, data, shown);
        if (proposals.length === 0) break;
        proposals.forEach(({ id, topic }) => {
            expect(problems[id]).toBeUndefined();
            expect(shown.ids).not.toContain(id);
            shown.ids.push(id);
            if (topic) shown.topics.push(topic.id);
        });
    }
    expect(shown.ids).toHaveLength(Object.keys(data.levels).length - 12); // All of them come out in the end
});

test('with few solved, the easiest ones', () => {
    const proposals = chooseProblems({}, data);
    expect(kinds(proposals)).toEqual(["start", "start", "start", "start"]);
    expect(proposals[0].id).toBe(500);
    expect(proposals[1].id).toBe(501);
});

test('provisional levels are not used', () => {
    const proposals = chooseProblems(solve(...range(100, 12)), { ...data, provisional: range(300, 10) });
    expect(proposals.some(({ id }) => id >= 300 && id < 310)).toBe(false);
});

test('with almost everything solved, what is left; and nothing if there is nothing', () => {
    const all = Object.keys(data.levels).map(Number);
    expect(chooseProblems(solve(...all.filter(id => id !== 600)), data)).toEqual([{ id: 600, kind: "left" }]);
    expect(chooseProblems(solve(...all), data)).toEqual([]);
});

test('reasons', () => {
    expect(getProposalReason({ kind: "pending", last: "TL" })).toBe("Lo dejaste a medias: tu último envío dio TLE.");
    expect(getProposalReason({ kind: "topic", topic: { name: "Colas", solved: 0, total: 15 } })).toBe("Aún no has resuelto ninguno de los 15 de «Colas».");
    expect(getProposalReason({ kind: "topic", topic: { name: "Colas", solved: 1, total: 15 } })).toBe("Solo has resuelto 1 de los 15 de «Colas».");
});
