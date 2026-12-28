// Sector tabs and the enquiry form. The rest of the page is plain HTML.
const RFQ_ENDPOINT = "https://script.google.com/macros/s/AKfycbzy5pfy2gLaoSjOk61m2DVq1Tvtzty64Zn5J1_HsmtJ7S-wOAiS248IpiG62VzZp7O59g/exec";
const MAX_FILE_BYTES = 25 * 1024 * 1024;

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      const data = result.slice(result.indexOf(",") + 1);
      resolve({ name: file.name, mimeType: file.type || "application/octet-stream", data });
    };
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

const $ = (id) => document.getElementById(id);

// ---- Sector tabs: change every 5s while on screen; a click restarts the timer
(function () {
  const tabs = [...document.querySelectorAll(".sector-tab")];
  const panels = [...document.querySelectorAll(".sector-panel")];
  let active = 0, wanted = 0, timer = null;

  async function show(i) {
    wanted = i;
    // load the photo first so the panel never flashes empty
    const img = panels[i].querySelector("img");
    img.loading = "eager";
    try { await Promise.race([img.decode(), new Promise((r) => setTimeout(r, 1500))]); } catch (e) {}
    if (wanted !== i) return;
    active = i;
    tabs.forEach((t, n) => { t.classList.toggle("is-active", n === i); t.setAttribute("aria-pressed", String(n === i)); });
    panels.forEach((p, n) => { p.hidden = n !== i; });
  }
  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => { stop(); timer = setInterval(() => show((active + 1) % panels.length), 5000); };

  tabs.forEach((t, i) => t.addEventListener("click", () => { show(i); start(); }));
  new IntersectionObserver((entries) => {
    entries[entries.length - 1].isIntersecting ? start() : stop();
  }).observe($("sectors"));
})();

// ---- Enquiry form
(function () {
  const NO_FILE = "Click to upload or drag a file here";
  const form = $("rfq-form"), button = $("rfq-submit"), fileInput = $("rfq-file");
  let file = null, submitting = false;

  function setFile(f) { file = f; $("rfq-file-name").textContent = f ? f.name : NO_FILE; }
  function setSubmitting(on) {
    submitting = on;
    $("rfq-spinner").hidden = !on;
    $("rfq-submit-label").textContent = on ? "Sending\u2026" : "Submit quote request \u2192";
  }

  fileInput.addEventListener("change", () => {
    const f = fileInput.files && fileInput.files[0];
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) {
      fileInput.value = "";
      setFile(null);
      window.alert("That file is over 25 MB \u2014 please attach a smaller file or share it separately.");
      return;
    }
    setFile(f);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const fd = new FormData(form);
      const payload = {};
      for (const k of ["fullName", "email", "phone", "quantity", "sector", "details", "company_website"]) payload[k] = fd.get(k) || "";
      if (file) payload.file = await fileToBase64(file);
      const res = await fetch(RFQ_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });
      const result = await res.json();
      if (!result || result.status !== "ok") throw new Error((result && result.message) || "Submission failed");
      form.reset();
      setFile(null);
      $("rfq-entry").hidden = true;
      $("rfq-done").hidden = false;
      $("rfq-done").focus({ preventScroll: true });
    } catch (err) {
      window.alert("Something went wrong sending your request \u2014 please try again, or reach us on WhatsApp at +91 99582 84455.");
    }
    setSubmitting(false);
  });

  $("rfq-again").addEventListener("click", () => {
    $("rfq-done").hidden = true;
    $("rfq-entry").hidden = false;
  });
  button.disabled = false;
})();

$("year").textContent = new Date().getFullYear();
