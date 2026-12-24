import { Component, hydrate, render } from "preact";
import type { ComponentChildren } from "preact";
import Portfolio from "./portfolio";
import "./index.css";

class ErrorBoundary extends Component<{ children?: ComponentChildren }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) {
      return <div style={{ color: "white", padding: "2rem", fontFamily: "sans-serif" }}>Ошибка загрузки. Обновите страницу.</div>;
    }
    return this.props.children;
  }
}

const App = () => (
  <ErrorBoundary>
    <Portfolio />
  </ErrorBoundary>
);

// In the browser: take over the pre-rendered HTML (or render from scratch if there is none, e.g. in dev).
if (typeof window !== "undefined") {
  const root = document.getElementById("root")!;
  if (root.hasChildNodes()) hydrate(<App />, root);
  else render(<App />, root);
}

// At build time: the page rendered to HTML and placed into index.html.
export async function prerender() {
  const { renderToString } = await import("preact-render-to-string");
  return { html: renderToString(<App />) };
}
