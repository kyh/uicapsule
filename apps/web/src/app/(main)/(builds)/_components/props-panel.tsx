import type { ReactNode } from "react";
import { SlidersHorizontalIcon } from "lucide-react";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";

import type { ControlValue } from "#/lib/preview-controls.ts";
import { PropControls } from "./prop-controls.tsx";
import type { LiveProps } from "./live-props-state.ts";

const NoProps = () => (
  <Empty>
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <SlidersHorizontalIcon aria-hidden />
      </EmptyMedia>
      <EmptyTitle>No props yet</EmptyTitle>
      <EmptyDescription>This component doesn’t expose any props.</EmptyDescription>
    </EmptyHeader>
  </Empty>
);

interface PropsBodyProps {
  live: LiveProps;
  onChange: (name: string, value: ControlValue) => void;
  onReset: () => void;
}

const PropsBody = ({ live, onChange, onReset }: PropsBodyProps) => {
  switch (live.status) {
    case "loading": {
      return null;
    }

    case "none": {
      return <NoProps />;
    }

    case "ready": {
      return (
        <PropControls
          controls={live.controls}
          values={live.values}
          onChange={onChange}
          onReset={onReset}
        />
      );
    }

    default: {
      return live satisfies never;
    }
  }
};

interface PropsPanelProps extends PropsBodyProps {
  action: ReactNode;
}

/** The props aside: its toolbar actions over the active preview's controls, nothing while its frame loads. */
export const PropsPanel = ({ action, ...body }: PropsPanelProps) => (
  <div className="flex h-full flex-col">
    <div className="flex shrink-0 items-center justify-end gap-1 border-b p-4">{action}</div>
    <PropsBody {...body} />
  </div>
);
