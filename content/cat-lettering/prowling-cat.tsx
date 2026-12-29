"use client";

import { useId } from "react";
import { motion, useTransform } from "motion/react";
import type { MotionValue } from "motion/react";

import { cutPath } from "./cut-paper";
import { BODY_PATH, EAR_INSIDE_PATH, EAR_PATH, EYE_PATH, EYE_X, HEAD_PATH } from "./cat-rig";
import type { CatPose } from "./cat-rig";

const PIVOT = { transformBox: "view-box", transformOrigin: "0px 0px" } as const;
const NOSE_PATH = "M-8 0 L8 0 L1 9 Z";
const MOUTH_PATH = "M-11 21 L0 11 L10 20";

const PAW_PATH =
  "M-19 -14 C-25 2 -23 18 -13 23 C-7 26 -4 23 0 25 C5 27 10 25 14 21 C23 14 24 -2 18 -14 Z";

const TOES_PATH = "M-7 24 L-8 13 M4 25 L4 13";
const CLAWS_PATH = "M-17 18 L-9 21 L-15 35 Z M-5 23 L3 24 L0 39 Z M8 23 L15 18 L15 34 Z";
const WHISKERS_PATH = "M52 14 L104 4 M54 20 L108 24 M50 26 L96 44";

const BODY = cutPath(BODY_PATH, 1, 3);
const HEAD = cutPath(HEAD_PATH, 0.8, 5);
const EAR = cutPath(EAR_PATH, 0.8, 8);
const EAR_INSIDE = cutPath(EAR_INSIDE_PATH, 0.8, 9);
const EYE = cutPath(EYE_PATH, 0.35, 12);
const PAW = cutPath(PAW_PATH, 0.6, 15);

export interface CatColors {
  cat: string;
  eyes: string;
  paper: string;
}

interface CatPartProps extends CatColors {
  pose: MotionValue<CatPose>;
}

const rim = (cat: string) => ({
  fill: cat,
  stroke: `color-mix(in srgb, ${cat} 82%, white)`,
  strokeWidth: 1.6,
});

const CatEye = ({
  eyes,
  mirror,
  pose,
}: Pick<CatPartProps, "eyes" | "pose"> & { mirror: number }) => {
  const clipId = useId();
  const gaze = useTransform(pose, (value) => value.gaze);
  const lid = useTransform(pose, (value) => value.lid);
  const pupil = useTransform(pose, (value) => value.pupil);

  return (
    <g transform={`translate(${String(EYE_X * mirror)} -4)`}>
      <motion.g style={{ ...PIVOT, transform: lid }}>
        <clipPath id={clipId}>
          <path d={EYE} transform={`scale(${String(mirror)} 1)`} />
        </clipPath>
        <path d={EYE} fill={eyes} transform={`scale(${String(mirror)} 1)`} />
        <g clipPath={`url(#${clipId})`}>
          <motion.g style={{ ...PIVOT, transform: gaze }}>
            <motion.ellipse cx={0} cy={0} fill="#000" rx={pupil} ry={12.5} />
            <circle cx={-3} cy={-5} fill="#fff" opacity={0.85} r={2.2} />
          </motion.g>
        </g>
      </motion.g>
    </g>
  );
};

export const ProwlingCat = ({ cat, eyes, paper, pose }: CatPartProps) => {
  const body = useTransform(pose, (value) => value.body);
  const legs = useTransform(pose, (value) => value.legs);
  const tail = useTransform(pose, (value) => value.tail);
  const head = useTransform(pose, (value) => value.head);
  const earLeft = useTransform(pose, (value) => value.earLeft);
  const earRight = useTransform(pose, (value) => value.earRight);
  const muzzle = useTransform(pose, (value) => value.muzzle);
  const skin = rim(cat);

  return (
    <g data-slot="cat-lettering-cat">
      <motion.g style={{ ...PIVOT, transform: body }}>
        <motion.path d={tail} {...skin} />
        <motion.path d={legs} {...skin} />
        <path d={BODY} {...skin} />
      </motion.g>
      <motion.g style={{ ...PIVOT, transform: head }}>
        <motion.g style={{ ...PIVOT, transform: earLeft }}>
          <path d={EAR} {...skin} />
          <path d={EAR_INSIDE} fill={paper} opacity={0.75} />
        </motion.g>
        <motion.g style={{ ...PIVOT, transform: earRight }}>
          <g transform="scale(-1 1)">
            <path d={EAR} {...skin} />
            <path d={EAR_INSIDE} fill={paper} opacity={0.75} />
          </g>
        </motion.g>
        <g fill="none" stroke={cat} strokeLinecap="round" strokeWidth={1.8}>
          <path d={WHISKERS_PATH} />
          <path d={WHISKERS_PATH} transform="scale(-1 1)" />
        </g>
        <path d={HEAD} {...skin} />
        <CatEye eyes={eyes} mirror={-1} pose={pose} />
        <CatEye eyes={eyes} mirror={1} pose={pose} />
        <motion.g style={{ ...PIVOT, transform: muzzle }}>
          <g transform="translate(0 15)">
            <path d={NOSE_PATH} fill={paper} />
            <path d={MOUTH_PATH} fill="none" opacity={0.6} stroke={paper} strokeWidth={1.8} />
          </g>
        </motion.g>
      </motion.g>
    </g>
  );
};

export const CatPaw = ({ cat, paper, pose }: Omit<CatPartProps, "eyes">) => {
  const arm = useTransform(pose, (value) => value.arm);
  const opacity = useTransform(pose, (value) => value.armOpacity);
  const paw = useTransform(pose, (value) => value.paw);
  const skin = rim(cat);

  return (
    <motion.g data-slot="cat-lettering-paw" style={{ opacity }}>
      <motion.path d={arm} {...skin} />
      <motion.g style={{ ...PIVOT, transform: paw }}>
        <path d={CLAWS_PATH} fill="#fff4e6" stroke={cat} strokeWidth={1.4} />
        <path d={PAW} {...skin} />
        <path d={TOES_PATH} fill="none" stroke={paper} strokeLinecap="round" strokeWidth={1.8} />
      </motion.g>
    </motion.g>
  );
};
