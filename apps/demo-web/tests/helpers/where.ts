import { fireEvent, screen } from "@testing-library/react";

/** The new-trip "Where" field (IMD-233). */
export const whereField = () => screen.findByRole("searchbox", { name: "Where do you want to go?" });

/** Type the start of a curated destination's name and pick it from the suggestions. */
export async function chooseDestination(name = "Sampleton") {
  fireEvent.change(await whereField(), { target: { value: name.slice(0, 4) } });
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}`) }));
}
