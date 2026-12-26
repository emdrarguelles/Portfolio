import type { ReactNode } from "react";

type OutsideLinkProps = {
  href: string;
  className?: string;
  /** Shown when the mouse rests on it: for links that are only a picture */
  title?: string;
  children: ReactNode;
};

/**
 * A link that leaves our site. Websites open in a new tab, so ours stays open behind them.
 * App links (viber:) don't: they open the app, and a new tab would only be left blank.
 */
export function OutsideLink({ href, className, title, children }: OutsideLinkProps) {
  if (!href.startsWith("https://")) {
    return (
      <a href={href} className={className} title={title}>
        {children}
      </a>
    );
  }

  return (
    // noopener: the new page gets no hold on ours. Browsers do this by default now; older ones need it written.
    <a href={href} className={className} title={title} target="_blank" rel="noopener">
      {children}
      <span className="screenReaderOnly"> (opens in a new tab)</span>
    </a>
  );
}
