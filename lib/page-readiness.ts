// The initial HTML listens before the application bundle arrives.
export function beginPageLoad() {
  window.dispatchEvent(new Event('page-loading'));
}

export function pageReady() {
  window.dispatchEvent(new Event('page-ready'));
}

export function pageFailed() {
  window.dispatchEvent(new Event('page-failed'));
}
