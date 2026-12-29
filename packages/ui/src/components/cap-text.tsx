import { Children } from "react";
import type { ReactNode } from "react";

/**
 * `children`, with each run of bare text in a `cap-center` span. Text placed straight in a flex row
 * has no element for `text-box` to trim, so an icon beside it centers on the font's line box, a
 * fraction of a pixel off the letters. A control that lays its children out in a row uses this;
 * text in a row of its own markup takes the class.
 */
export const CapText = ({ children }: { children?: ReactNode }) => {
  const nodes: ReactNode[] = [];
  let run = "";

  const endRun = () => {
    if (run.trim() !== "") {
      nodes.push(
        <span key={`text-${nodes.length}`} className="cap-center">
          {run}
        </span>,
      );
    }

    run = "";
  };

  // oxlint-disable-next-line react/no-react-children -- finds bare text among the children, which only their array shows
  for (const child of Children.toArray(children)) {
    // oxlint-disable-next-line anti-slop/no-runtime-typeof -- `toArray` drops null and booleans, so what isn't an object is text
    if (typeof child === "object") {
      endRun();
      nodes.push(child);
    } else {
      run += String(child);
    }
  }

  endRun();

  return nodes;
};
