// Builds the standalone backend with PyInstaller (onedir) into backend/build/pyi-dist/.
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { backendDir, run, targetArch } from './lib.mjs'

rmSync(join(backendDir, 'build', 'pyi-dist'), { recursive: true, force: true })
const arch = targetArch()
// windows-curses (a Windows-only dependency of carreralib, used by its terminal UI only) has no
// win_arm64 wheel and no sdist, so it cannot be installed on ARM64; the backend never imports curses.
// (uv.lock only requires it on win32, so other platforms need no exclusion.)
const syncArgs = ['sync', '--group', 'dev']
if (process.platform === 'win32' && arch === 'arm64') syncArgs.push('--no-install-package', 'windows-curses')
run('uv', syncArgs, backendDir)
run(
  'uv',
  [
    'run',
    '--no-sync', // keep the environment exactly as synced above
    'pyinstaller',
    'packaging/carrera-backend.spec',
    '--noconfirm',
    '--distpath',
    'build/pyi-dist',
    '--workpath',
    'build/pyi-work',
  ],
  backendDir,
)

// A Linux CPython compiled with -march=x86-64-v2/v3/v4 (e.g. setup-python on current GitHub runners,
// some distro builds) crashes the packaged backend with SIGILL on CPUs without AVX2. Refuse to ship it.
if (process.platform === 'linux' && arch === 'x64') {
  const internal = join(backendDir, 'build', 'pyi-dist', 'carrera-backend', '_internal')
  for (const name of readdirSync(internal).filter((n) => /^libpython3.*\.so/.test(n))) {
    const level = /-march=(x86-64-v[234])/.exec(readFileSync(join(internal, name)).toString('latin1'))?.[1]
    if (level) {
      console.error(
        `${name} is compiled for ${level} and would not start on older x86-64 CPUs (SIGILL).\n` +
          'Build with a baseline Python, e.g.\n' +
          '  uv python install cpython-3.12-linux-x86_64-gnu\n' +
          '  UV_PYTHON=cpython-3.12-linux-x86_64-gnu npm run dist   (then remove backend/.venv)',
      )
      process.exit(1)
    }
  }
}
