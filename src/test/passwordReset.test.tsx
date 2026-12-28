import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const { resetPasswordForEmail, updateUser, toast, auth } = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  toast: vi.fn(),
  auth: { user: null as unknown },
}));

vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { resetPasswordForEmail, updateUser } } }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: auth.user, loading: false, signIn: vi.fn(), signUp: vi.fn() }),
  isEmailVerified: () => true,
}));
vi.mock("@/i18n", () => ({ useT: () => (key: string) => key, LanguageSwitcher: () => null }));

import Login from "@/pages/Login";
import ResetPassword from "@/pages/ResetPassword";

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/dashboard" element={<div>dashboard</div>} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
  resetPasswordForEmail.mockResolvedValue({ error: null });
  updateUser.mockResolvedValue({ error: null });
});

describe("Forgot password on the sign-in page", () => {
  it("emails a link that leads to /reset-password", async () => {
    renderAt("/login?email=a@example.com");
    fireEvent.click(screen.getByText("auth.forgot"));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "auth.reset.sent" })));
    expect(resetPasswordForEmail).toHaveBeenCalledWith("a@example.com", {
      redirectTo: expect.stringMatching(/^http.*\/reset-password$/),
    });
  });

  it("asks for the email address when it's empty", () => {
    renderAt("/login");
    fireEvent.click(screen.getByText("auth.forgot"));
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "auth.reset.needEmail" }));
  });
});

describe("Reset password page", () => {
  const fill = (first: string, second: string) => {
    fireEvent.change(screen.getByLabelText("auth.reset.new"), { target: { value: first } });
    fireEvent.change(screen.getByLabelText("auth.reset.repeat"), { target: { value: second } });
    fireEvent.click(screen.getByText("auth.reset.save"));
  };

  it("saves the new password and opens the dashboard", async () => {
    auth.user = { id: "u1" };
    renderAt("/reset-password");
    fill("new-secret", "new-secret");
    expect(await screen.findByText("dashboard")).toBeInTheDocument();
    expect(updateUser).toHaveBeenCalledWith({ password: "new-secret" });
  });

  it("refuses passwords that don't match", () => {
    auth.user = { id: "u1" };
    renderAt("/reset-password");
    fill("new-secret", "other-secret");
    expect(screen.getByRole("alert")).toHaveTextContent("auth.reset.mismatch");
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("explains an expired link", () => {
    renderAt("/reset-password");
    expect(screen.getByText("auth.reset.expired")).toBeInTheDocument();
  });
});
