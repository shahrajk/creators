(() => {
  const form = document.getElementById("form");
  const done = document.getElementById("done");
  const formError = document.getElementById("form-error");
  const button = form.querySelector("button");
  const roleNames = { reel: "Reel creator", face: "Brand face and voice" };
  // Reused on retry, so the Sheet can ignore a repeat of the same application.
  const applicationId = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

  const page = document.querySelector("main");
  const host = document.getElementById("host");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // The form area shows a copy of whichever character matches the chosen role.
  const hosts = Object.keys(roleNames).map((role) => {
    const copy = document.querySelector(`.person-${role}`).cloneNode(true);
    copy.dataset.role = role;
    host.append(copy);
    return copy;
  });

  const setRole = (role) => {
    page.dataset.role = role;
    hosts.forEach((person) => person.classList.toggle("on", person.dataset.role === role));
    form.elements.role.value = role;
    form.querySelectorAll(".extra").forEach((group) => {
      const active = group.dataset.role === role;
      group.hidden = !active;
      group.disabled = !active;
    });
  };

  const messageFor = (input) => {
    if (input.value.trim() === "") return input.tagName === "SELECT" ? "Choose an option." : "Fill in this field.";
    if (input.type === "email" && !input.validity.valid) return "Enter an email address, such as name@example.com.";
    if (!input.validity.valid) return input.dataset.error || "Check this field.";
    return "";
  };

  const validate = (input) => {
    const message = messageFor(input);
    const field = input.closest(".field");
    let error = field.querySelector(".error");
    if (message && !error) {
      error = document.createElement("p");
      error.className = "error";
      error.id = `${input.id}-error`;
      field.append(error);
    }
    if (error && message) error.textContent = message;
    if (error && !message) error.remove();
    input.toggleAttribute("aria-invalid", false);
    if (message) input.setAttribute("aria-invalid", "true");
    const help = field.querySelector("small");
    const described = [help && help.id, message && `${input.id}-error`].filter(Boolean).join(" ");
    if (described) input.setAttribute("aria-describedby", described);
    else input.removeAttribute("aria-describedby");
    return !message;
  };

  const showFormError = (text) => {
    formError.textContent = text;
    formError.hidden = !text;
  };

  const send = async (data) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      // text/plain avoids a CORS preflight, which Apps Script cannot answer.
      const response = await fetch(window.SITE_CONFIG.sheetUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(data),
        signal: controller.signal
      });
      const result = await response.json();
      if (!result.ok) throw new Error(result.error || "Not saved");
    } finally {
      clearTimeout(timer);
    }
  };

  // Characters look towards the pointer.
  const people = [...document.querySelectorAll(".person")].map((person) => ({ person, pupils: person.querySelector(".pupils") }));
  let queued = false;
  addEventListener("pointermove", (event) => {
    if (queued || calm.matches) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      people.forEach(({ person, pupils }) => {
        const box = person.getBoundingClientRect();
        const x = event.clientX - (box.left + box.width / 2);
        const y = event.clientY - (box.top + box.height * 0.43);
        const reach = Math.min(1, Math.hypot(x, y) / 160) * 4.5;
        const angle = Math.atan2(y, x);
        pupils.style.transform = `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach}px)`;
      });
    });
  }, { passive: true });

  const celebrate = () => {
    if (calm.matches) return;
    const colours = ["#FFBE0B", "#C81E55", "#0B6B66", "#6B4DFF", "#FFFFFF"];
    for (let i = 0; i < 60; i += 1) {
      const bit = document.createElement("i");
      bit.className = "bit";
      bit.style.cssText = `left:50%;top:45%;background:${colours[i % colours.length]}`;
      document.body.append(bit);
      const x = (Math.random() - 0.5) * Math.min(innerWidth, 1000);
      const up = -120 - Math.random() * 260;
      const spin = Math.random() * 900 - 450;
      bit.animate([
        { transform: "translate(0, 0)", easing: "cubic-bezier(.1,.8,.3,1)" },
        { transform: `translate(${x * 0.8}px, ${up}px) rotate(${spin}deg)`, offset: 0.35, easing: "ease-in" },
        { transform: `translate(${x}px, ${innerHeight * 0.7}px) rotate(${spin * 2}deg)` }
      ], { duration: 1800 + Math.random() * 900 }).finished.finally(() => bit.remove());
    }
  };

  form.addEventListener("change", (event) => {
    if (event.target.name === "role") setRole(event.target.value);
  });

  form.addEventListener("input", (event) => {
    if (event.target.getAttribute("aria-invalid")) validate(event.target);
  });

  document.querySelectorAll("[data-pick]").forEach((link) => {
    link.addEventListener("click", () => setRole(link.dataset.pick));
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    showFormError("");

    const invalid = [...form.querySelectorAll(".field :is(input, select, textarea):enabled")].filter((input) => !validate(input));
    if (invalid.length) {
      invalid[0].focus();
      return;
    }
    if (!window.SITE_CONFIG?.sheetUrl) {
      showFormError("Applications aren't open yet, so this wasn't sent. Please check back soon.");
      return;
    }

    const data = { ...Object.fromEntries(new FormData(form)), applicationId };
    button.disabled = true;
    button.textContent = "Sending…";
    try {
      await send(data);
      document.getElementById("done-name").textContent = data.name;
      document.getElementById("done-role").textContent = roleNames[data.role];
      document.getElementById("apply").classList.add("sent");
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      document.getElementById("apply").scrollIntoView();
      celebrate();
    } catch (error) {
      console.error(error);
      showFormError("We couldn't confirm that your application was saved. Your answers are still here. Check your connection and send it again.");
    } finally {
      button.disabled = false;
      button.textContent = "Send application";
    }
  });

  // ?role=face or ?role=reel opens the form with that role already chosen.
  const requested = new URLSearchParams(location.search).get("role");
  setRole(roleNames[requested] ? requested : form.elements.role.value);
})();
