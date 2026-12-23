/**
 * src/components/settings/PreferencesSection.test.tsx
 *
 * Picking a scale has to reach every rating on the page through the shared
 * profile cache, and a failed save must not leave the wrong row selected.
 */
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, testUser } from "../../test/renderWithProviders";
import type { Profile, ProfileUpdate } from "../../types/database.types";
import { ScoreText } from "../ScoreText";
import { SettingsPage } from "../../pages/SettingsPage";

vi.mock("../../supabase-client", () => ({ default: {} }));

const profile = {
  id: "user-1",
  username: "tester",
  bio: null,
  avatar_url: null,
  rating_scale: "point_10",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
} satisfies Profile;

const updateProfile = vi.fn();
vi.mock("../../services/supabase/profiles", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../services/supabase/profiles")
  >()),
  getProfileById: async () => profile,
  updateProfile: (...args: unknown[]) => updateProfile(...args),
}));

const renderPreferences = () => {
  renderWithProviders(
    <>
      <SettingsPage />
      <p data-testid="elsewhere">
        <ScoreText score={64} />
      </p>
    </>,
    { auth: { user: testUser() }, route: "/settings?tab=preferences" }
  );
  return userEvent.setup();
};

const row = (name: RegExp) => screen.findByRole("radio", { name });

describe("PreferencesSection", () => {
  it("saves the picked scale and applies it to ratings elsewhere", async () => {
    updateProfile.mockImplementation(
      async (_id: string, updates: ProfileUpdate) => ({
        ...profile,
        ...updates,
      })
    );
    const user = renderPreferences();
    expect(await row(/whole numbers · default/i)).toBeChecked();
    expect(screen.getByTestId("elsewhere")).toHaveTextContent("6/10");

    await user.click(await row(/^100 point/));

    expect(updateProfile).toHaveBeenCalledExactlyOnceWith("user-1", {
      rating_scale: "point_100",
    });
    expect(await row(/^100 point/)).toBeChecked();
    await vi.waitFor(() =>
      expect(screen.getByTestId("elsewhere")).toHaveTextContent("64/100")
    );
  });

  it("goes back to the saved scale when the save fails", async () => {
    updateProfile.mockRejectedValue(new Error("offline"));
    const user = renderPreferences();

    await user.click(await row(/^5 stars/));

    expect(
      await screen.findByText(/could not save your rating scale/i)
    ).toBeInTheDocument();
    expect(await row(/whole numbers · default/i)).toBeChecked();
    expect(screen.getByTestId("elsewhere")).toHaveTextContent("6/10");
  });
});
