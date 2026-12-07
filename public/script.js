const profileForm = document.querySelector("#profileForm");
const profileSummarySchema = globalThis.DataShadowProfileSchema;
const toast = document.querySelector("#toast");
const processButton = document.querySelector("#processButton");
const connectionPill = document.querySelector("#connectionPill");
const connectionText = document.querySelector("#connectionText");
const fields = {
  name: document.querySelector("#name"),
  email: document.querySelector("#email"),
  phone: document.querySelector("#phone"),
  age: document.querySelector("#age"),
  city: document.querySelector("#city")
};
let toastTimer;

function showToast(message, isError) {
  toast.textContent = message;
  toast.classList.toggle("error", Boolean(isError));
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3600);
}

function readLocalProfile() {
  return {
    name: fields.name.value.trim(),
    email: fields.email.value.trim(),
    phone: fields.phone.value.trim(),
    age: fields.age.value,
    city: fields.city.value.trim()
  };
}

function getAgeBand(ageValue) {
  if (ageValue === "") return "unknown";
  const age = Number(ageValue);
  if (!Number.isInteger(age) || age < 0 || age > 120) return "unknown";
  if (age < 18) return "under-18";
  if (age < 35) return "18-34";
  if (age < 55) return "35-54";
  return "55-plus";
}

function buildMinimizedPayload(profile) {
  const values = Object.values(profile);
  const completedFields = values.filter((value) => value !== "").length;
  return profileSummarySchema.create(
    getAgeBand(profile.age),
    profile.email !== "",
    profile.phone !== "",
    completedFields
  );
}

function setConnectionStatus(online) {
  connectionPill.classList.toggle("offline", !online);
  connectionText.textContent = online ? "Server connected" : "Offline · local mode";
}

function updateLocalPreview() {
  const profile = readLocalProfile();
  const payload = buildMinimizedPayload(profile);
  const enteredCount = Object.values(profile).filter((value) => value !== "").length;
  document.querySelector("#detectionCount").textContent = `${enteredCount || 5} fields protected`;
  document.querySelector("#ageBandValue").textContent = payload.ageBand;
  document.querySelector("#ageExplanation").textContent = payload.ageBand === "unknown"
    ? "Add a valid age to calculate a broad category. Your exact age is discarded before any network request."
    : `Your exact age has been converted to ${payload.ageBand} in this browser. The original number never leaves this device.`;
  document.querySelector("#payloadPreview code").textContent = JSON.stringify(payload, null, 2);
}

async function checkServer() {
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    if (!response.ok) throw new Error("Server health check failed");
    setConnectionStatus(true);
  } catch {
    setConnectionStatus(false);
  }
}

for (const input of Object.values(fields)) {
  input.addEventListener("input", updateLocalPreview);
}

fields.age.addEventListener("input", () => {
  fields.age.setCustomValidity(fields.age.value !== "" && getAgeBand(fields.age.value) === "unknown"
    ? "Enter a whole number from 0 to 120."
    : "");
});

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  fields.age.dispatchEvent(new Event("input"));
  if (!profileForm.reportValidity()) return;

  const localProfile = readLocalProfile();
  const payload = buildMinimizedPayload(localProfile);
  updateLocalPreview();
  processButton.disabled = true;
  processButton.querySelector("span").textContent = "Processing locally…";

  try {
    let response;
    try {
      response = await fetch(profileSummarySchema.endpoint, {
        method: profileSummarySchema.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store"
      });
    } catch {
      setConnectionStatus(false);
      showToast("Local processing complete. Server unavailable; nothing personal was sent.", false);
      return;
    }

    let result = {};
    try {
      result = await response.json();
    } catch {
      result = {};
    }
    if (!response.ok) {
      const message = response.status === 404
        ? "The profile summary endpoint was not found. Restart the current DataShadow server. Local results are still available."
        : result.error || `Server rejected the minimized summary (HTTP ${response.status}). Local results are still available.`;
      throw new Error(message);
    }
    if (result.status !== "processed" || result.receivedFields !== profileSummarySchema.fields.length) {
      throw new Error("The server returned an unexpected summary response. Local results are still available.");
    }
    setConnectionStatus(true);
    showToast(`Local processing complete · server received ${result.receivedFields} minimized values.`, false);
  } catch (error) {
    showToast(error.message, true);
  } finally {
    processButton.disabled = false;
    processButton.querySelector("span").textContent = "Process privately";
  }
});

updateLocalPreview();
checkServer();
