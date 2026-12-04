import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PolicyBadge } from "../components/PolicyBadge";
import { AuthProvider } from "../context/AuthContext";
import { ThemeProvider } from "../context/ThemeContext";
import { ToastProvider } from "../context/ToastContext";
import { LoginPage } from "../pages/LoginPage";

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
});
