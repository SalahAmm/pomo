import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FinishLine } from "./finish-line";

describe("FinishLine", () => {
  it("shrinks the remaining segment as progress advances", () => {
    const { rerender } = render(<FinishLine progress={0.25} />);
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "25");

    rerender(<FinishLine progress={0.75} />);
    expect(bar).toHaveAttribute("aria-valuenow", "75");
    expect(screen.getByTestId("finish-line-dot")).toHaveStyle({ left: "75%" });
    expect(screen.getByTestId("finish-line-elapsed")).toHaveStyle({ width: "75%" });
  });

  it("clamps progress to 0–1", () => {
    render(<FinishLine progress={1.5} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });

  it("announces the finished state", () => {
    render(<FinishLine progress={1} finished />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-label", "Session finished");
  });
});
