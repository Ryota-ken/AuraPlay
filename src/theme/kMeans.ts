import { rgbToHex } from "./colorMath.js";
import type { RGBColor } from "./types.js";

export function kMeansDominantColors(input: RGBColor[], k = 3, maxIterations = 15): string[] {
  if (input.length === 0) {
    return ["#5f6df5", "#8391ff", "#d4dbff"];
  }

  const points = input.slice(0, 2000);
  const centroids = seedCentroids(points, k);

  for (let i = 0; i < maxIterations; i += 1) {
    const clusters: RGBColor[][] = Array.from({ length: k }, () => []);
    for (const point of points) {
      const nearest = nearestCentroid(point, centroids);
      clusters[nearest].push(point);
    }
    let moved = false;
    for (let j = 0; j < k; j += 1) {
      if (clusters[j].length === 0) {
        continue;
      }
      const next = meanColor(clusters[j]);
      if (distance(centroids[j], next) > 1) moved = true;
      centroids[j] = next;
    }
    if (!moved) break;
  }

  return centroids.map((c) => rgbToHex(c));
}

function seedCentroids(points: RGBColor[], k: number): RGBColor[] {
  const step = Math.max(1, Math.floor(points.length / k));
  const result: RGBColor[] = [];
  for (let i = 0; i < k; i += 1) {
    result.push(points[Math.min(i * step, points.length - 1)]);
  }
  return result;
}

function nearestCentroid(point: RGBColor, centroids: RGBColor[]): number {
  let min = Number.POSITIVE_INFINITY;
  let index = 0;
  for (let i = 0; i < centroids.length; i += 1) {
    const d = distance(point, centroids[i]);
    if (d < min) {
      min = d;
      index = i;
    }
  }
  return index;
}

function meanColor(points: RGBColor[]): RGBColor {
  const sum = points.reduce(
    (acc, p) => {
      acc.r += p.r;
      acc.g += p.g;
      acc.b += p.b;
      return acc;
    },
    { r: 0, g: 0, b: 0 }
  );
  return {
    r: Math.round(sum.r / points.length),
    g: Math.round(sum.g / points.length),
    b: Math.round(sum.b / points.length)
  };
}

function distance(a: RGBColor, b: RGBColor): number {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}
