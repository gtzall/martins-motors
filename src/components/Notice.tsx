import { Component, type ReactNode } from "react";

/** Says what happened and what to do, over the page the visitor was reading, which stays usable. */
export function Notice({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="notice" role="alert">
      <p>
        <strong>{title}</strong> {text}
      </p>
      <div className="notice__act">{children}</div>
    </div>
  );
}

/** A defect in one page never takes the menu and the shop's number away. */
export class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="page wrap">
        <div className="state" role="alert">
          <h1>Esta página travou.</h1>
          <p>O defeito é do site, não do seu aparelho. O que você guardou continua guardado.</p>
          <button type="button" className="btn" onClick={() => location.reload()}>
            Abrir de novo
          </button>
        </div>
      </div>
    );
  }
}
