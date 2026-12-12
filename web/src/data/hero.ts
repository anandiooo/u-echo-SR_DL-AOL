// Decorative hero bars from Figma (nodes 6:2 and 6:42), as a share of the tallest bar.
const scale = (bars: number[]) => Float32Array.from(bars, (b) => b / 88);

export const heroOriginal = scale([
  22, 34, 64, 67, 72, 75, 49, 47, 15, 4, 4, 29, 34, 84, 57, 60, 24, 4, 4, 17, 38, 43, 73, 48, 88,
  43, 74, 40, 39, 17, 4, 4, 23, 52, 58, 85, 46, 58, 16,
]);

export const heroAi = scale([
  29, 72, 82, 51, 20, 4, 4, 21, 52, 71, 64, 42, 60, 51, 23, 4, 4, 31, 38, 62, 37, 4, 4, 20, 37, 34,
  57, 82, 86, 67, 37, 31, 19, 4, 4, 29, 57, 51, 54, 58, 29,
]);
