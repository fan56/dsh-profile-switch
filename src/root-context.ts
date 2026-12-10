/**
 * Cross-line accessor for the Cordis application root context.
 *
 * The dsh rc line (cordis 4.1.x) exposes the root as the plain property
 * `ctx.root`. The dsh alpha line (cordis 4.2.0-alpha.x) moved it behind a
 * symbol key — `ctx[Context.root]`, which is `Symbol.for('cordis.root')`.
 * Reading the string property on alpha throws (the context proxy rejects an
 * undeclared service access), so this accessor probes the global symbol FIRST
 * and only then falls back to the plain property inside a try/catch.
 *
 * No runtime import of `@deepseek-ai/cordis` is taken: the symbol is global,
 * so one accessor works across both lines AND across two copies of cordis.
 * Returns `undefined` on a host that provides neither shape.
 */

import type { Context } from '@deepseek-ai/cordis'

/** Root-key symbol; `Symbol.for` keeps it stable across cordis copies. */
const ROOT_KEY = Symbol.for('cordis.root')

/**
 * The application's root context, or `undefined` when neither shape exists.
 * Callers fall back to the plugin's own context when this is undefined.
 */
export function applicationRoot(ctx: Context): Context | undefined {
  // Alpha: symbol keys are special properties on the context proxy, so this
  // read succeeds without an inject declaration.
  const bySymbol = (ctx as unknown as Record<symbol, Context | undefined>)[ROOT_KEY]
  if (bySymbol !== undefined) return bySymbol
  // RC: plain property. On alpha this getter throws — swallow it so an
  // embedding/fake context that only carries `.root` still resolves.
  try {
    return (ctx as unknown as { root?: Context }).root
  } catch {
    return undefined
  }
}
