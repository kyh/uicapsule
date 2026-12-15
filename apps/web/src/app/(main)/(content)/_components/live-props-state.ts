import { defaultControlValues, mergeControlValues } from "#/lib/preview-controls.ts";
import type { ControlValue, PreviewControls } from "#/lib/preview-controls.ts";

type Values = Readonly<Record<string, ControlValue>>;

/**
 * What the props panel knows about the active preview: `loading` until its frame announces
 * itself, then `none` (it declares no controls) or `ready` with the controls and their values.
 */
export type LiveProps =
  | { readonly status: "loading" }
  | { readonly status: "none" }
  | { readonly status: "ready"; readonly controls: PreviewControls; readonly values: Values };

type Settled = Exclude<LiveProps, { status: "loading" }>;

/** The last frame that announced itself, and what it declared. */
export type LivePropsSession = { readonly slug: string; readonly props: Settled } | null;

export type LivePropsAction =
  | { readonly type: "announce"; readonly slug: string; readonly controls: PreviewControls | null }
  | { readonly type: "set"; readonly name: string; readonly value: ControlValue }
  | { readonly type: "reset" };

const LOADING = { status: "loading" } satisfies LiveProps;
const NONE = { status: "none" } satisfies LiveProps;

const withValues = (
  session: LivePropsSession,
  values: (controls: PreviewControls, current: Values) => Values,
) =>
  session?.props.status === "ready"
    ? {
        ...session,
        props: { ...session.props, values: values(session.props.controls, session.props.values) },
      }
    : session;

/**
 * An announce from the same slug (a reload or HMR re-run) keeps the values set so far; one from
 * another slug starts over at the defaults. Setting and resetting need a ready session.
 */
export const reduceLiveProps = (session: LivePropsSession, action: LivePropsAction) => {
  switch (action.type) {
    case "announce": {
      if (!action.controls) {
        return { props: NONE, slug: action.slug };
      }

      const previous =
        session?.slug === action.slug && session.props.status === "ready"
          ? session.props.values
          : {};

      return {
        props: {
          controls: action.controls,
          status: "ready",
          values: mergeControlValues(
            action.controls,
            defaultControlValues(action.controls),
            previous,
          ),
        },
        slug: action.slug,
      } satisfies LivePropsSession;
    }

    case "set": {
      return withValues(session, (_, values) => ({ ...values, [action.name]: action.value }));
    }

    case "reset": {
      return withValues(session, (controls, current) => {
        const values = defaultControlValues(controls);

        for (const [key, control] of Object.entries(controls)) {
          if (control.type === "action") {
            values[key] = current[key] ?? 0;
          }
        }

        return values;
      });
    }

    default: {
      return session;
    }
  }
};

/** The props of the preview for `slug`: none for no local frame, loading until it announces. */
export const livePropsFor = (slug: string | null, session: LivePropsSession) => {
  if (slug === null) {
    return NONE;
  }

  return session?.slug === slug ? session.props : LOADING;
};
