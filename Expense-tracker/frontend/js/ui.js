// Shared UI helpers for authentication and dashboard pages.
function applyFieldErrors(errors) {
  document.querySelectorAll("[data-error-for]").forEach((element) => {
    element.textContent = "";
  });

  (Array.isArray(errors) ? errors : []).forEach((error) => {
    const field = error.path || error.param;
    const element = document.querySelector(`[data-error-for="${field}"]`);
    if (element) element.textContent = error.msg || "Please check this field.";
  });
}

function apiErrorMessage(error) {
  if (error?.details?.length) return error.details[0].msg || error.message;
  return error?.message || "Something went wrong. Please try again.";
}

function showToast(message) {
  document.querySelector(".toast")?.remove();
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = message;
  document.body.appendChild(toast);
  window.setTimeout(() => {
    toast.style.opacity = "0";
    window.setTimeout(() => toast.remove(), 400);
  }, 2600);
}

function confirmDialog(message, confirmLabel = "Continue") {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "confirm-overlay";
    overlay.innerHTML = `
      <section class="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle">
        <h3 id="confirmTitle">Please confirm</h3>
        <p></p>
        <div class="confirm-actions">
          <button type="button" class="btn btn-ghost" data-choice="cancel">Cancel</button>
          <button type="button" class="btn btn-danger" data-choice="confirm"></button>
        </div>
      </section>`;
    overlay.querySelector("p").textContent = message;
    overlay.querySelector('[data-choice="confirm"]').textContent = confirmLabel;

    const finish = (result) => {
      overlay.remove();
      resolve(result);
    };
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) finish(false);
      const choice = event.target.closest("button[data-choice]")?.dataset.choice;
      if (choice) finish(choice === "confirm");
    });
    overlay.addEventListener("keydown", (event) => {
      if (event.key === "Escape") finish(false);
    });
    document.body.appendChild(overlay);
    overlay.querySelector('[data-choice="cancel"]').focus();
  });
}
