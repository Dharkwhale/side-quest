import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CandyButton, CandyLink } from "../CandyButton";

afterEach(cleanup);

describe("CandyLink", () => {
  it("is a real link with the candy button look", () => {
    render(
      <>
        <CandyButton category="food">Button</CandyButton>
        <CandyLink href="/quests/q-food" category="food">
          View quest
        </CandyLink>
      </>,
    );
    const link = screen.getByRole("link", { name: "View quest" });
    const button = screen.getByRole("button", { name: "Button" });
    expect(link.getAttribute("href")).toBe("/quests/q-food");
    expect(link.className).toBe(button.className);
    expect(link.style.getPropertyValue("--c")).toBe("#FF6B5B");
  });
});
