"use client";

import type { ReactNode } from "react";
import { motion, useTransform } from "motion/react";

import type { LivePose } from "./pose";

export interface SceneLayer {
  /** What to draw, sized to fill its box. The box is twice the frame in each direction. */
  content: ReactNode;
  /** Focus distance, 0 near to 1 far, at which the layer is sharp. */
  depth: number;
  id: string;
  /** How far the layer slides as the head turns; nearer layers slide further. */
  parallax: number;
}

const PAN_TRAVEL = 0.62;
const TILT_TRAVEL = 1.05;

interface LayerViewProps {
  aperture: number;
  layer: SceneLayer;
  pose: LivePose;
}

const LayerView = ({ aperture, layer, pose }: LayerViewProps) => {
  const x = useTransform(pose.pan, (pan) => `${String(-pan * PAN_TRAVEL * layer.parallax)}%`);
  const y = useTransform(pose.tilt, (tilt) => `${String(tilt * TILT_TRAVEL * layer.parallax)}%`);

  const filter = useTransform(pose.focus, (focus) => {
    const blur = Math.max(0, Math.abs(layer.depth - focus) - 0.03) * aperture;

    return blur < 0.05 ? "none" : `blur(${blur.toFixed(2)}px)`;
  });

  return (
    <motion.div className="absolute inset-0" style={{ filter, x, y }}>
      {layer.content}
    </motion.div>
  );
};

interface SceneProps {
  aperture: number;
  layers: readonly SceneLayer[];
  pose: LivePose;
}

export const Scene = ({ aperture, layers, pose }: SceneProps) => {
  const scale = useTransform(pose.zoom, (zoom) => 2 ** zoom);

  return (
    <motion.div aria-hidden className="absolute inset-0" style={{ scale }}>
      <div className="absolute -inset-1/2">
        {layers.map((layer) => (
          <LayerView key={layer.id} aperture={aperture} layer={layer} pose={pose} />
        ))}
      </div>
    </motion.div>
  );
};
