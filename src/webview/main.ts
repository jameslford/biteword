import { HostMessage, onHostMessage, post } from "./message";
import { paginate } from "./paginate";

const pagesRoot = () => document.getElementById("pages") as HTMLElement;
const documentStyle = () => document.getElementById("bw-doc-style") as HTMLStyleElement;
const errorRoot = () => document.getElementById("error") as HTMLElement;

function createMeasurer(width: number): { measure: (element: HTMLElement) => HTMLElement; dispose: () => void } {
  const container = document.createElement("div");
  container.className = "bw-content bw-measure";
  container.style.position = "absolute";
  container.style.left = "-99999px";
  container.style.top = "0";
  container.style.visibility = "hidden";
  container.style.width = `${width}px`;
  container.style.padding = "0";
  document.body.appendChild(container);
  return {
    measure: element => {
      container.innerHTML = "";
      container.appendChild(element);
      return element;
    },
    dispose: () => container.remove(),
  };
}

function readPageSettings(): { innerWidth: number; innerHeight: number } {
  const styles = getComputedStyle(document.documentElement);
  const numberValue = (property: string, fallback: number) => {
    const value = parseFloat(styles.getPropertyValue(property));
    return Number.isFinite(value) ? value : fallback;
  };
  return {
    innerWidth: numberValue("--bw-page-inner-width", 650),
    innerHeight: numberValue("--bw-page-inner-height", 979),
  };
}

function extractBlocks(html: string): HTMLElement[] {
  const container = document.createElement("div");
  container.innerHTML = html;
  const blocks: HTMLElement[] = [];
  for (const element of Array.from(container.children) as HTMLElement[]) {
    if (element.classList.contains("bw-source")) {
      const sourceChildren = Array.from(element.children) as HTMLElement[];
      if (sourceChildren.length === 0) {
        const emptySource = document.createElement("div");
        emptySource.className = "bw-empty-source";
        sourceChildren.push(emptySource);
      }
      for (const child of sourceChildren) {
        child.dataset.source = element.dataset.source || "";
        blocks.push(child);
      }
    } else {
      blocks.push(element);
    }
  }
  return blocks;
}

function applyContent(html: string, css: string, watchImages = true): void {
  documentStyle().textContent = css;
  errorRoot().hidden = true;
  const settings = readPageSettings();
  const measurer = createMeasurer(settings.innerWidth);
  let pages: HTMLElement[][];
  try {
    pages = paginate(extractBlocks(html), {
      pageHeightPx: settings.innerHeight,
      pageWidthPx: settings.innerWidth,
    }, measurer.measure);
  } finally {
    measurer.dispose();
  }

  const root = pagesRoot();
  root.innerHTML = "";
  for (const pageBlocks of pages) {
    const page = document.createElement("div");
    page.className = "bw-page";
    const content = document.createElement("main");
    content.className = "bw-content";
    for (const block of pageBlocks) content.appendChild(block);
    page.appendChild(content);
    root.appendChild(page);
  }

  if (watchImages) {
    let scheduled = false;
    root.querySelectorAll("img").forEach(image => {
      if (image.complete) return;
      image.addEventListener("load", () => {
        if (scheduled) return;
        scheduled = true;
        window.setTimeout(() => applyContent(html, css, false), 0);
      }, { once: true });
    });
  }
}

function showError(message: string): void {
  pagesRoot().innerHTML = "";
  const root = errorRoot();
  root.textContent = message;
  root.hidden = false;
}

function onHost(message: HostMessage): void {
  if (message.type === "render") applyContent(message.html, message.css);
  else if (message.type === "error") showError(message.message);
  else if (message.type === "command" && message.name === "print") window.print();
}

onHostMessage(onHost);
post({ type: "ready" });