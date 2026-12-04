/**
 * Spawn without a shell. Commands are allowlisted; arguments with shell
 * metacharacters are rejected before any process is started.
 */
const { spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const ALLOWED_COMMANDS = new Set(['npx'])

/** Characters that are meaningful to a shell or can smuggle extra commands. */
const UNSAFE_ARG = /[\0\r\n|&;<>`$\\"'(){}!#*?]/

function assertSafeCommand(command) {
  if (typeof command !== 'string' || !ALLOWED_COMMANDS.has(command)) {
    const err = new Error(`Disallowed command: ${String(command)}`)
    err.code = 'UNSAFE_COMMAND'
    throw err
  }
}

function assertSafeArgs(args) {
  if (!Array.isArray(args)) {
    const err = new Error('Command arguments must be an array')
    err.code = 'UNSAFE_ARG'
    throw err
  }
  for (const arg of args) {
    if (typeof arg !== 'string' || arg.length === 0 || UNSAFE_ARG.test(arg)) {
      const err = new Error('Disallowed shell metacharacters in command argument')
      err.code = 'UNSAFE_ARG'
      throw err
    }
  }
}

/** Run npx via its JS entry so Windows does not need npx.cmd or cmd.exe. */
function resolveNpxInvocation() {
  const nodeDir = path.dirname(process.execPath)
  const candidates = [
    path.join(nodeDir, 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js'),
    path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npx-cli.js'),
    path.join(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js'),
    path.join(nodeDir, '..', 'node_modules', 'npm', 'bin', 'npx-cli.js'),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return { command: process.execPath, args: [candidate] }
    }
  }
  if (process.platform === 'win32') {
    const err = new Error('npx-cli.js not found; refusing to spawn npx through a shell')
    err.code = 'UNSAFE_COMMAND'
    throw err
  }
  return { command: 'npx', args: [] }
}

/**
 * @param {string} command
 * @param {string[]} args
 * @param {import('child_process').SpawnSyncOptions} [options]
 * @param {(
 *   command: string,
 *   args: string[],
 *   options: import('child_process').SpawnSyncOptions
 * ) => { status: number | null, error?: Error }} [spawn]
 */
function spawnAllowed(command, args, options = {}, spawn = spawnSync) {
  assertSafeCommand(command)
  assertSafeArgs(args)
  const resolved = resolveNpxInvocation()
  return spawn(resolved.command, [...resolved.args, ...args], { ...options, shell: false })
}

module.exports = {
  ALLOWED_COMMANDS,
  assertSafeArgs,
  assertSafeCommand,
  resolveNpxInvocation,
  spawnAllowed,
}
