export interface PressState {
  coverage: number;
  film: number;
  hasPunched: boolean;
  isFresh: boolean;
  mode: "away" | "feeding" | "leaving" | "pressing" | "returning";
  peak: number;
  pressure: number;
}

export interface PressTimes {
  feed: number;
  leave: number;
  press: number;
}

const LIGHT_TAP = 0.34;

export const createPress = (coverage: number) => {
  const press: PressState = {
    coverage,
    film: 1,
    hasPunched: false,
    isFresh: true,
    mode: "away",
    peak: 0,
    pressure: 0,
  };

  return press;
};

const relax = (pressure: number, dt: number) => pressure * Math.exp(-13 * dt);

const feed = (press: PressState, dt: number, times: PressTimes) => {
  const film = Math.min(0, press.film + dt / times.feed);

  if (film < 0) {
    return { ...press, film };
  }

  return {
    ...press,
    coverage: press.isFresh ? 0 : press.coverage,
    film: 0,
    mode: "pressing" as const,
    peak: 0,
  };
};

const bear = (press: PressState, isHeld: boolean, dt: number, times: PressTimes) => {
  if (!isHeld && press.pressure >= LIGHT_TAP) {
    return {
      ...press,
      coverage: Math.max(press.coverage, press.peak),
      hasPunched: true,
      mode: "leaving" as const,
    };
  }

  const pressure = Math.min(1, press.pressure + dt / times.press);

  return { ...press, peak: Math.max(press.peak, pressure), pressure };
};

const leave = (press: PressState, isHeld: boolean, dt: number, times: PressTimes) => {
  if (isHeld && press.film < 0.45) {
    return { ...press, isFresh: false, mode: "returning" as const };
  }

  const pressure = relax(press.pressure, dt);
  const film = pressure < 0.12 ? press.film + dt / times.leave : press.film;

  return film >= 1
    ? { ...press, film: 1, hasPunched: false, mode: "away" as const, pressure: 0 }
    : { ...press, film, pressure };
};

export const stepPress = (press: PressState, isHeld: boolean, dt: number, times: PressTimes) => {
  switch (press.mode) {
    case "feeding": {
      return feed(press, dt, times);
    }

    case "pressing": {
      return bear(press, isHeld, dt, times);
    }

    case "leaving": {
      return leave(press, isHeld, dt, times);
    }

    case "returning": {
      const film = Math.max(0, press.film - (dt * 1.6) / times.feed);

      return film > 0
        ? { ...press, film, pressure: relax(press.pressure, dt) }
        : { ...press, film, mode: "pressing" as const, peak: 0 };
    }

    case "away": {
      return isHeld
        ? { ...press, film: -1, isFresh: true, mode: "feeding" as const, pressure: 0 }
        : press;
    }

    default: {
      return press;
    }
  }
};

const STAGGER = [0.12, 0.3, 0, 0.42, 0.2];

export const webOffset = (film: number, web: number, reach: number) => {
  const delay = STAGGER[web] ?? 0;
  const span = 1 - Math.max(...STAGGER);
  const progress = Math.min(1, Math.max(0, (Math.abs(film < 0 ? film + 1 : film) - delay) / span));

  return film < 0 ? -((1 - progress) ** 3) * reach : progress ** 2.4 * reach;
};
