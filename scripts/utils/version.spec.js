const { isNewerVersion } = require('./version');

test('only a higher version is newer', () => {
    expect(isNewerVersion("1.1.1", "1.1.0")).toBe(true);
    expect(isNewerVersion("1.10.0", "1.9.9")).toBe(true);
    expect(isNewerVersion("2.0", "1.9.9")).toBe(true);
    expect(isNewerVersion("1.1.0", "1.1.0")).toBe(false);
    expect(isNewerVersion("1.1", "1.1.0")).toBe(false);
    expect(isNewerVersion("1.0.14", "1.1.0")).toBe(false);
});
