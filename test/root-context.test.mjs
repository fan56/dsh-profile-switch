/**
 * root-context tests — the additive rc/alpha root accessor.
 *
 * dsh-tui-pi mounts this plugin from its bundle patch, so its loader fiber
 * may run against either host line. The guard MUST find the application root
 * on both: rc exposes `ctx.root`, alpha moves it behind the global
 * `Symbol.for('cordis.root')` key and THROWS on a plain `ctx.root` read.
 */

import test from 'node:test'
import assert from 'node:assert/strict'

import { applicationRoot } from '../lib/root-context.js'

const ROOT_KEY = Symbol.for('cordis.root')

test('rc shape: a plain .root property is returned', () => {
  const root = { name: 'rc-root' }
  assert.equal(applicationRoot({ root }), root)
})

test('alpha shape: the symbol-keyed root is returned', () => {
  const root = { name: 'alpha-root' }
  const ctx = { [ROOT_KEY]: root }
  assert.equal(applicationRoot(ctx), root)
})

test('alpha shape: a throwing .root getter does not hide the symbol root', () => {
  const root = { name: 'alpha-root' }
  const ctx = {
    [ROOT_KEY]: root,
    get root() { throw new Error('cannot get property "root" without inject') },
  }
  assert.equal(applicationRoot(ctx), root)
})

test('neither shape: undefined is returned for the caller to fall back', () => {
  assert.equal(applicationRoot({}), undefined)
})
