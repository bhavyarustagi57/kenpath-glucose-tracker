import { useEffect, useState } from 'react';

import { TARGET_MAX, TARGET_MIN } from '../constants.js';
import { formatAxisTime, formatDateTime } from '../format.js';

// A deliberately small SVG line chart. A charting library would be less code
// but more dependency: this is one file, it draws the target band, and every
// point carries a tooltip through <title>.
//
// The chart measures its container and draws at that pixel width, so labels
// keep their real size on a phone instead of being scaled down with the viewBox.
const HEIGHT = 280;
const MIN_WIDTH = 300;
const PADDING = { top: 16, right: 20, bottom: 34, left: 44 };
const Y_STEP = 40;

function useContainerWidth() {
  // A callback ref, not useRef: the figure only mounts once there are readings,
  // so the observer has to attach when that element appears rather than on the
  // component's first render.
  const [node, setNode] = useState(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!node) return undefined;

    const observer = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });

    observer.observe(node);
    setWidth(node.getBoundingClientRect().width);

    return () => observer.disconnect();
  }, [node]);

  return [setNode, width];
}

export default function ReadingChart({ readings }) {
  const [containerRef, containerWidth] = useContainerWidth();

  if (readings.length === 0) {
    return <p className="muted">No readings yet. Add one to see the trend.</p>;
  }

  const width = Math.max(MIN_WIDTH, Math.round(containerWidth) || 720);
  const plotWidth = width - PADDING.left - PADDING.right;
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom;

  const values = readings.map((reading) => reading.value);
  const times = readings.map((reading) => new Date(reading.measuredAt).getTime());

  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);

  // The y domain always contains the target band plus a little headroom, and
  // grows if a reading falls outside it.
  const yMin = Math.min(TARGET_MIN - 20, Math.floor(Math.min(...values) / 20) * 20);
  const yMax = Math.max(TARGET_MAX + 20, Math.ceil(Math.max(...values) / 20) * 20);

  const xFor = (time) =>
    readings.length === 1
      ? PADDING.left + plotWidth / 2
      : PADDING.left + ((time - minTime) / (maxTime - minTime)) * plotWidth;

  const yFor = (value) =>
    PADDING.top + plotHeight - ((value - yMin) / (yMax - yMin)) * plotHeight;

  const points = readings.map((reading) => ({
    ...reading,
    x: xFor(new Date(reading.measuredAt).getTime()),
    y: yFor(reading.value),
  }));

  const linePath = points.map((point) => `${point.x},${point.y}`).join(' ');

  // Grid lines on round numbers: 80, 120, 160, 200...
  const yTicks = [];
  for (let value = Math.ceil(yMin / Y_STEP) * Y_STEP; value <= yMax; value += Y_STEP) {
    yTicks.push(value);
  }

  const bandTop = yFor(TARGET_MAX);
  const bandBottom = yFor(TARGET_MIN);

  return (
    <figure className="chart" ref={containerRef}>
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`Glucose readings over time: ${readings.length} points from ${formatDateTime(
          readings[0].measuredAt,
        )} to ${formatDateTime(readings[readings.length - 1].measuredAt)}`}
      >
        <rect
          x={PADDING.left}
          y={bandTop}
          width={plotWidth}
          height={bandBottom - bandTop}
          className="chart-band"
        />

        {yTicks.map((value) => (
          <g key={value}>
            <line
              x1={PADDING.left}
              x2={width - PADDING.right}
              y1={yFor(value)}
              y2={yFor(value)}
              className="chart-grid"
            />
            <text x={PADDING.left - 8} y={yFor(value) + 4} className="chart-label" textAnchor="end">
              {value}
            </text>
          </g>
        ))}

        <polyline points={linePath} className="chart-line" />

        {points.map((point) => (
          <circle
            key={point.id}
            cx={point.x}
            cy={point.y}
            r={3.5}
            className={`chart-point ${
              point.value < TARGET_MIN ? 'low' : point.value > TARGET_MAX ? 'high' : ''
            }`}
          >
            <title>
              {`${point.value} mg/dL - ${formatDateTime(point.measuredAt)}${
                point.note ? ` - ${point.note}` : ''
              }`}
            </title>
          </circle>
        ))}

        <line
          x1={PADDING.left}
          x2={width - PADDING.right}
          y1={PADDING.top + plotHeight}
          y2={PADDING.top + plotHeight}
          className="chart-axis"
        />

        <text x={PADDING.left} y={HEIGHT - 10} className="chart-label">
          {formatAxisTime(readings[0].measuredAt)}
        </text>

        {readings.length > 1 && (
          <text x={width - PADDING.right} y={HEIGHT - 10} className="chart-label" textAnchor="end">
            {formatAxisTime(readings[readings.length - 1].measuredAt)}
          </text>
        )}
      </svg>

      <figcaption className="chart-legend">
        <span className="legend-item">
          <span className="legend-swatch band" /> Target {TARGET_MIN}-{TARGET_MAX} mg/dL
        </span>
        <span className="legend-item">
          <span className="legend-swatch point-low" /> Below range
        </span>
        <span className="legend-item">
          <span className="legend-swatch point-high" /> Above range
        </span>
      </figcaption>
    </figure>
  );
}
