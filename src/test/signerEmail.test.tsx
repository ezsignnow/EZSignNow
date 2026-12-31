import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SignatoryManager } from "../components/documents/SignatoryManager";

function addSigner(email: string) {
  const onAdd = vi.fn();
  render(<SignatoryManager signatories={[]} onAdd={onAdd} onRemove={vi.fn()} onReorder={vi.fn()} selectedSignatory={null} onSelectSignatory={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Bob Beta" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
  fireEvent.click(screen.getByRole("button", { name: "Add Signer" }));
  fireEvent.keyDown(screen.getByLabelText("Email"), { key: "Enter" });
  return onAdd;
}

describe("signer email addresses", () => {
  it.each(["bob", "bob@example", "bob(at)example.com", "bob@example.", "a@x.com, b@x.com", "bob smith@example.com"])("doesn't accept %s", (email) => {
    expect(addSigner(email)).not.toHaveBeenCalled();
    expect(screen.getByText(/enter a full email address/i)).toBeInTheDocument();
  });

  it.each(["bob@example.com", " bob.o'neil+hr@mail.example.co.uk ", "பாப்@example.com"])("accepts %s", (email) => {
    expect(addSigner(email)).toHaveBeenCalledWith(expect.objectContaining({ email: email.trim() }));
  });
});
