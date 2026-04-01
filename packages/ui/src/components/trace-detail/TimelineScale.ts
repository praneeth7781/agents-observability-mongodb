import { scaleLinear, type ScaleLinear } from 'd3-scale';

export interface TimelineScaleConfig {
  traceStartMs: number;
  traceEndMs: number;
  widthPx: number;
}

/**
 * Creates a d3 linear scale mapping trace time range to pixel width.
 */
export function createTimelineScale(config: TimelineScaleConfig): ScaleLinear<number, number> {
  return scaleLinear()
    .domain([config.traceStartMs, config.traceEndMs])
    .range([0, config.widthPx]);
}

/**
 * Get the pixel offset and width for a span bar.
 */
export function getSpanBarLayout(
  scale: ScaleLinear<number, number>,
  startMs: number,
  endMs: number
): { left: number; width: number } {
  const left = scale(startMs);
  const width = Math.max(scale(endMs) - left, 2); // minimum 2px width
  return { left, width };
}
