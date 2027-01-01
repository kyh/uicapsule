interface Mutable {
  muted?: boolean;
}

interface Dressed extends Mutable {
  look?: string;
}

interface Switchable {
  on?: boolean;
}

declare global {
  interface Window {
    AuraClash?: Mutable;
    Fellowship?: Mutable;
    Fishbowl?: Mutable;
    FruitStudio?: { Sound?: Switchable };
    HangTime?: Dressed;
    Hangtag?: { sound?: boolean };
    Kaiju?: { effectsMuted?: boolean };
    Loud?: Mutable;
    Moveset?: Mutable;
    Overkill?: Mutable;
    ParadiseSound?: Mutable;
    PinballKit?: { sound?: boolean };
    Specimen?: Mutable;
    ZenSand?: { Sound?: Switchable };
  }
}

/** Turns the sound of every set loaded so far on or off. Each set keeps one switch for the page. */
export const setFinkelmanSound = (audible: boolean) => {
  for (const kit of [
    window.AuraClash,
    window.Fellowship,
    window.Fishbowl,
    window.HangTime,
    window.Loud,
    window.Moveset,
    window.Overkill,
    window.ParadiseSound,
    window.Specimen,
  ]) {
    if (kit) {
      kit.muted = !audible;
    }
  }

  for (const kit of [window.Hangtag, window.PinballKit]) {
    if (kit) {
      kit.sound = audible;
    }
  }

  for (const kit of [window.FruitStudio?.Sound, window.ZenSand?.Sound]) {
    if (kit) {
      kit.on = audible;
    }
  }

  if (window.Kaiju) {
    window.Kaiju.effectsMuted = !audible;
  }
};
