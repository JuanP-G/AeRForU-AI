/** Whether a version ("1.10.0") is newer than another. Compared by numbers: 1.10 is newer than 1.9. */
function isNewerVersion(candidate, current) {
    const [a, b] = [candidate, current].map(version => version.split(".").map(Number));
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const difference = (a[i] ?? 0) - (b[i] ?? 0);
        if (difference !== 0) return difference > 0;
    }
    return false;
}

try {
    module.exports = { isNewerVersion };
}
catch (e) {
    // Do nothing, this is for testing purposes
}
