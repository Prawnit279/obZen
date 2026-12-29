/**
 * How much shorter the page is than the screen, in a home-screen app held upright.
 *
 * iOS can lay such an app out short by the height of the status bar and leave an
 * empty strip under it that no page can draw in (bugs.webkit.org 313800). The
 * strip already clears the home indicator, so `--inset-bottom` takes it off.
 */
export function pageShortfall(w: {
  standalone: boolean; screenHeight: number; innerWidth: number; innerHeight: number
}): number {
  if (!w.standalone || w.innerWidth > w.innerHeight) return 0
  return Math.max(0, w.screenHeight - w.innerHeight)
}

/** Keeps `--page-shortfall` current for the stylesheet. */
export function watchPageShortfall(): void {
  const update = () => document.documentElement.style.setProperty('--page-shortfall', `${pageShortfall({
    standalone: window.matchMedia('(display-mode: standalone)').matches,
    screenHeight: window.screen.height,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
  })}px`)
  update()
  window.addEventListener('resize', update)
}
