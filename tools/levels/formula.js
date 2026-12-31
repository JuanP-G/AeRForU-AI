// Computes a difficulty level (0-100) for every problem, using only the public data of aceptaelreto.com.
// How it works, in words: see README.md in this folder.

const MIN_USERS = 5;            // Fewer people than this: no level at all
const PROVISIONAL_USERS = 30;   // Fewer people than this: the level is marked as provisional
const TOPIC_WEIGHT = 30;        // With this many people, topic and statistics weigh the same
const SMOOTHING = 8;            // Pulls the ratios of problems with few attempts towards the average
const NEIGHBOURS = 80;          // Problems at each side that count as "from the same period"
const RIDGE = 4;                // Keeps rarely used topics from getting an extreme weight
const WEIGHTS = { popularity: 2, unsolved: 1, failures: 1, algorithmic: 1 };

// Percentiles 0..100 of the hand-made levels the extension used until problem 826.
// Results are mapped to them so that the "Fácil / Medio / Difícil / Extremo" thresholds keep their meaning.
const SCALE = [
    2, 18.3, 23.5, 27.8, 32, 33.3, 35.6, 37, 41, 43, 45, 46, 48, 49, 50, 51.9, 53, 54, 55, 55, 56, 57, 57, 58, 59,
    60, 61, 62, 62, 63, 64, 65, 66, 66.6, 67, 68, 69, 69, 70, 71, 71, 72, 72, 73, 73, 73, 74, 74, 75, 76, 76, 76,
    76.5, 77, 77, 78, 78, 79, 79, 79, 80, 80, 80, 81, 81, 82, 82, 82, 83, 83, 84, 84, 84, 85, 85, 85, 86, 86, 86,
    87, 87, 88, 88, 89, 89, 89, 90, 90, 90, 91, 91, 91, 92, 92, 93, 93, 94, 94, 94, 96, 98
];

const sum = values => values.reduce((total, value) => total + value, 0);

function standardize(values) {
    const mean = sum(values) / values.length;
    const deviation = Math.sqrt(sum(values.map(v => (v - mean) ** 2)) / values.length);
    return values.map(v => deviation > 0 ? (v - mean) / deviation : 0);
}

/** Inverse of a square matrix (Gauss-Jordan with partial pivoting). */
function invert(matrix) {
    const n = matrix.length;
    const rows = matrix.map((row, i) => [...row, ...row.map((_, j) => i === j ? 1 : 0)]);
    for (let col = 0; col < n; col++) {
        let pivot = col;
        for (let r = col + 1; r < n; r++) {
            if (Math.abs(rows[r][col]) > Math.abs(rows[pivot][col])) pivot = r;
        }
        if (Math.abs(rows[pivot][col]) < 1e-12) throw new Error("Singular matrix");
        [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
        const divisor = rows[col][col];
        rows[col] = rows[col].map(v => v / divisor);
        for (let r = 0; r < n; r++) {
            const factor = rows[r][col];
            if (r === col || factor === 0) continue;
            rows[r] = rows[r].map((v, k) => v - factor * rows[col][k]);
        }
    }
    return rows.map(row => row.slice(n));
}

/**
 * How far each value is from the local trend of the problems with a similar number.
 * A straight line, and not an average, so that the newest problems (which only have older
 * neighbours, with more attempts) are not seen as unpopular just for being new.
 */
function distanceToTrend(nums, values) {
    return nums.map((num, i) => {
        let w = 0, wx = 0, wy = 0, wxx = 0, wxy = 0;
        nums.forEach((other, j) => {
            const x = other - num;
            if (j === i || Math.abs(x) > NEIGHBOURS) return;
            const weight = 1 - Math.abs(x) / (NEIGHBOURS + 1);
            w += weight; wx += weight * x; wy += weight * values[j];
            wxx += weight * x * x; wxy += weight * x * values[j];
        });
        if (w === 0) return 0;
        const determinant = w * wxx - wx * wx;
        const expected = determinant > 1e-9 ? (wy * wxx - wx * wxy) / determinant : wy / w;
        return values[i] - expected;
    });
}

/** What the topics of each problem say about its score, learnt from all the other problems. */
function scoreFromTopics(topicLists, scores) {
    const topics = [...new Set(topicLists.flat())].sort((a, b) => a - b);
    const X = topicLists.map(list => [1, ...topics.map(topic => list.includes(topic) ? 1 : 0)]);
    const size = topics.length + 1;
    const gram = Array.from({ length: size }, (_, a) => Array.from({ length: size }, (_, b) =>
        sum(X.map(row => row[a] * row[b])) + (a === b && a > 0 ? RIDGE : 0)));
    const inverse = invert(gram);
    const Xy = Array.from({ length: size }, (_, a) => sum(X.map((row, i) => row[a] * scores[i])));
    const beta = inverse.map(row => sum(row.map((v, k) => v * Xy[k])));
    return X.map((row, i) => {
        const fitted = sum(row.map((v, k) => v * beta[k]));
        const leverage = sum(row.map((v, a) => v && sum(row.map((u, b) => u && inverse[a][b]))));
        // Leave-one-out: the problem's own score must not be part of what its topics say about it
        return leverage < 0.999 ? (fitted - leverage * scores[i]) / (1 - leverage) : 0;
    });
}

/** Turns scores into levels by their position among all the problems. */
function toScale(scores) {
    const order = scores.map((_, i) => i).sort((a, b) => scores[a] - scores[b]);
    const levels = new Array(scores.length);
    order.forEach((index, position) => {
        const percentile = scores.length > 1 ? 100 * position / (scores.length - 1) : 50;
        const low = Math.floor(percentile);
        const high = Math.min(low + 1, 100);
        levels[index] = Math.round(SCALE[low] + (SCALE[high] - SCALE[low]) * (percentile - low));
    });
    return levels;
}

/**
 * @param {Object[]} problems - Problems as given by /ws/problem/all
 * @param {Object<number, number[]>} topicsByProblem - Ids of the programming categories of each problem
 * @returns {{levels: Object<number, number>, provisional: number[]}}
 */
function computeLevels(problems, topicsByProblem) {
    const rated = problems.filter(p => p.totalUsers >= MIN_USERS).sort((a, b) => a.num - b.num);
    if (rated.length === 0) return { levels: {}, provisional: [] };

    const failuresOf = p => p.wa + p.tl + p.ml + p.rte + p.pe;
    const total = key => sum(rated.map(p => p[key]));
    const unsolvedAverage = 1 - total("dacu") / total("totalUsers");
    const failuresAverage = sum(rated.map(failuresOf)) / total("dacu");
    const algorithmicAverage = (total("tl") + total("ml")) / sum(rated.map(failuresOf));

    // Compared with the same period: the first problems are the ones beginners try, so they get more people
    // and also more failures, and the newest ones the opposite
    const nums = rated.map(p => p.num);
    const relative = valueOf => distanceToTrend(nums, rated.map(valueOf));
    const signals = {
        popularity: relative(p => Math.log1p(p.totalUsers)).map(v => -v),
        unsolved: relative(p => (p.totalUsers - p.dacu + SMOOTHING * unsolvedAverage) / (p.totalUsers + SMOOTHING)),
        failures: relative(p => Math.log((failuresOf(p) + SMOOTHING * failuresAverage) / (p.dacu + SMOOTHING))),
        algorithmic: rated.map(p => (p.tl + p.ml + SMOOTHING * algorithmicAverage) / (failuresOf(p) + SMOOTHING))
    };

    const combined = new Array(rated.length).fill(0);
    for (const [name, weight] of Object.entries(WEIGHTS)) {
        standardize(signals[name]).forEach((v, i) => combined[i] += weight * v);
    }
    const statistics = standardize(combined);
    const topics = scoreFromTopics(rated.map(p => topicsByProblem[p.num] || []), statistics);

    const levels = toScale(rated.map((p, i) => {
        const trust = p.totalUsers / (p.totalUsers + TOPIC_WEIGHT);
        return trust * statistics[i] + (1 - trust) * topics[i];
    }));
    return {
        levels: Object.fromEntries(rated.map((p, i) => [p.num, levels[i]])),
        provisional: rated.filter(p => p.totalUsers < PROVISIONAL_USERS).map(p => p.num)
    };
}

module.exports = { computeLevels, distanceToTrend, invert, MIN_USERS, PROVISIONAL_USERS };
