import type { MotionValue } from "motion/react";

import type { LaneId } from "./take";

const NOTES = [110, 146.83, 196, 261.63] as const;
const SILENCE = 0.0001;

interface Voice {
  detuned: OscillatorNode;
  envelope: GainNode;
  saw: OscillatorNode;
  sawGain: GainNode;
  square: GainNode;
}

export interface Envelope {
  attack: number;
  decay: number;
  release: number;
  sustain: number;
}

/** Two oscillators a pad through one shared filter. X blends them, Y pulls them apart. */
export const createSynth = (values: Readonly<Record<LaneId, MotionValue<number>>>) => {
  const context = new AudioContext();
  const filter = context.createBiquadFilter();
  const squeeze = context.createDynamicsCompressor();
  const output = context.createGain();
  const voices = new Map<number, Voice>();

  filter.type = "lowpass";
  filter.Q.value = 7;
  output.gain.value = 0.22;
  filter.connect(squeeze).connect(output).connect(context.destination);

  const blend = (voice: Voice) => {
    const now = context.currentTime;
    voice.sawGain.gain.setTargetAtTime(1 - values.x.get() * 0.85, now, 0.02);
    voice.square.gain.setTargetAtTime(0.1 + values.x.get() * 0.6, now, 0.02);
    voice.detuned.detune.setTargetAtTime((values.y.get() - 0.5) * 70, now, 0.02);
  };

  const sweep = () => {
    filter.frequency.setTargetAtTime(
      120 * 2 ** (values.cutoff.get() * 6.4),
      context.currentTime,
      0.015,
    );
  };

  const blendAll = () => {
    for (const voice of voices.values()) {
      blend(voice);
    }
  };

  const follow = [
    values.cutoff.on("change", sweep),
    values.x.on("change", blendAll),
    values.y.on("change", blendAll),
  ];

  const lift = (pad: number, release: number) => {
    const voice = voices.get(pad);

    if (voice) {
      const now = context.currentTime;
      voices.delete(pad);
      const level = Math.max(SILENCE, voice.envelope.gain.value);
      voice.envelope.gain.cancelScheduledValues(now);
      voice.envelope.gain.setValueAtTime(level, now);
      voice.envelope.gain.exponentialRampToValueAtTime(SILENCE, now + release);
      voice.saw.stop(now + release + 0.02);
      voice.detuned.stop(now + release + 0.02);
    }
  };

  const hit = (pad: number, velocity: number, { attack, decay, sustain }: Envelope) => {
    const now = context.currentTime;
    const frequency = NOTES[pad % NOTES.length] ?? NOTES[0];

    const voice = {
      detuned: context.createOscillator(),
      envelope: context.createGain(),
      saw: context.createOscillator(),
      sawGain: context.createGain(),
      square: context.createGain(),
    };

    lift(pad, 0.03);
    voice.saw.type = "sawtooth";
    voice.detuned.type = "square";
    voice.saw.frequency.value = frequency;
    voice.detuned.frequency.value = frequency;
    voice.saw.connect(voice.sawGain).connect(voice.envelope);
    voice.detuned.connect(voice.square).connect(voice.envelope);
    voice.envelope.connect(filter);
    voice.envelope.gain.setValueAtTime(SILENCE, now);
    voice.envelope.gain.exponentialRampToValueAtTime(velocity, now + attack);
    voice.envelope.gain.exponentialRampToValueAtTime(
      Math.max(SILENCE, velocity * sustain),
      now + attack + decay,
    );
    blend(voice);
    voices.set(pad, voice);
    voice.saw.start(now);
    voice.detuned.start(now);
  };

  sweep();

  return {
    dispose: () => {
      for (const stop of follow) {
        stop();
      }

      void context.close();
    },
    hit,
    lift,
    setAwake: (awake: boolean) => {
      if (awake) {
        void context.resume();
      } else {
        void context.suspend();
      }
    },
  };
};

export type Synth = ReturnType<typeof createSynth>;
