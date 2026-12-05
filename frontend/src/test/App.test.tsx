import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PolicyBadge } from "../components/PolicyBadge";
import { ProjectModal } from "../components/ProjectModal";
import { AuthProvider } from "../context/AuthContext";
import { ThemeProvider } from "../context/ThemeContext";
import { ToastProvider } from "../context/ToastContext";
import { LoginPage } from "../pages/LoginPage";
import { RegisterPage } from "../pages/RegisterPage";

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe("Docket frontend core", () => {
  it("validates empty login submission and toggles theme mode", () => {
    renderWithProviders(<LoginPage />);

    fireEvent.click(screen.getByRole("button", { name: /sign in to workspace/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/enter both your email address and password/i);

    const themeBtn = screen.getByRole("button", { name: /switch to dark theme/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("validates password mismatch on registration", () => {
    renderWithProviders(<RegisterPage />);

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: "Alex Rivera" } });
    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: "alex@docket.dev" } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: "StrongPass123!" } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "DifferentPass123!" } });

    fireEvent.click(screen.getByRole("button", { name: /create free account/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/passwords do not match/i);
  });

  it("validates project modal key and closes on Escape", () => {
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ProjectModal open={true} mode="create" onClose={onClose} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/project key/i), { target: { value: "A" } });
    fireEvent.change(screen.getByLabelText(/project name/i), { target: { value: "Valid Name" } });
    fireEvent.click(screen.getByRole("button", { name: /create project/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/2 to 10 letters or numbers/i);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders PBAC policy decision badges accurately", () => {
    render(
      <PolicyBadge
        decision={{
          allowed: false,
          action: "task:delete",
          rule_id: "PBAC-TASK-04",
          reason: "Only the project owner may delete a task, and only while its status is Todo.",
        }}
      />,
    );
    expect(screen.getByText("PBAC-TASK-04")).toBeInTheDocument();
    expect(screen.getByText("Restricted")).toBeInTheDocument();
  });

  it("clears stale user session when tokens are absent", () => {
    window.localStorage.setItem("docket_user", JSON.stringify({ id: "u1", email: "a@pms.dev", full_name: "Aarav", created_at: "2026-01-01T00:00:00Z" }));
    window.localStorage.removeItem("docket_access_token");
    window.localStorage.removeItem("docket_refresh_token");
    renderWithProviders(<LoginPage />);
    expect(window.localStorage.getItem("docket_user")).toBeNull();
  });
});
