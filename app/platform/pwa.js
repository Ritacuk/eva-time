import { APP_VERSION, RELEASE_ID } from "../version.js";
import { isAndroid, isDesktop } from "./runtime.js";
export async function registerPwa(beforeReload) {
  window.chronoVersion = { version: APP_VERSION, release: RELEASE_ID };
  if (isAndroid() || isDesktop() || !("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.register("./sw.js", {
    updateViaCache: "none",
  });
  let requested = false;
  const button = document.createElement("button");
  button.id = "updateApp";
  button.textContent = "更新";
  button.title = "保存当前编辑并更新";
  button.setAttribute("aria-label", "保存并更新应用");
  button.hidden = true;
  document.querySelector("#controls").append(button);
  const show = () => {
    button.hidden =
      !registration.waiting || !navigator.serviceWorker.controller;
    if (!button.hidden) button.disabled = false;
  };
  show();
  registration.addEventListener("updatefound", () => {
    const installing = registration.installing;
    installing?.addEventListener("statechange", () => {
      if (installing.state === "installed") show();
    });
  });
  button.onclick = async () => {
    button.disabled = true;
    try {
      await beforeReload();
      requested = true;
      if (registration.waiting)
        registration.waiting.postMessage({ type: "ACTIVATE" });
      else location.reload();
    } catch {
      button.disabled = false;
      button.title = "尚未保存成功，请稍后重试";
    }
  };
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (requested) location.reload();
    else show();
  });
  await navigator.serviceWorker.ready;
  window.dispatchEvent(new Event("offline-ready"));
}
