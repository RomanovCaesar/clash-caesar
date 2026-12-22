import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getSubTemplateConfig,
  importSubTemplate,
  removeSubTemplate,
  setSubTemplateContent
} from '../config/subTemplate'
import {
  initSubTemplateUpdater,
  updateSubTemplate,
  updateSubTemplateInfo
} from './subTemplateUpdater'

let testDir = ''

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  hotReload: vi.fn(),
  getAppConfig: vi.fn(),
  send: vi.fn()
}))

vi.mock('../config', async () => ({
  ...(await vi.importActual<typeof import('../config/subTemplate')>('../config/subTemplate')),
  getAppConfig: mocks.getAppConfig,
  getCurrentProfileItem: () => Promise.resolve({ id: 'a', type: 'local', name: 'A' })
}))
vi.mock('../config/controledMihomo', () => ({
  getControledMihomoConfig: () => Promise.resolve({ 'mixed-port': 7890 })
}))
vi.mock('../utils/chromeRequest', () => ({ get: mocks.get }))
vi.mock('../utils/dirs', () => ({
  subTemplateConfigPath: () => join(testDir, 'sub-templates.yaml'),
  subTemplatePath: (id: string) => join(testDir, 'sub-templates', `${id}.yaml`)
}))
vi.mock('../utils/logger', () => ({ logger: { warn: vi.fn() } }))
vi.mock('../window', () => ({ mainWindow: { webContents: { send: mocks.send } } }))
vi.mock('./mihomoApi', () => ({ mihomoHotReloadConfig: mocks.hotReload }))

const URL = 'https://example.com/template.yaml'
const template = (group: string): string =>
  `proxy-groups:
  - name: ${group}
    type: select
    include-all-proxies: true
rules:
  - MATCH,${group}
`

const content = (id: string): string =>
  readFileSync(join(testDir, 'sub-templates', `${id}.yaml`), 'utf8')
const only = async (): Promise<ISubTemplateItem> => (await getSubTemplateConfig(true)).items[0]
const respond = (data: string, status = 200): void => {
  mocks.get.mockResolvedValue({ status, data })
}

let id = ''

beforeEach(async () => {
  testDir = mkdtempSync(join(tmpdir(), 'clash-caesar-template-test-'))
  mkdirSync(join(testDir, 'sub-templates'))
  vi.resetAllMocks()
  mocks.getAppConfig.mockResolvedValue({})
  mocks.hotReload.mockResolvedValue(undefined)
  writeFileSync(join(testDir, 'sub-templates.yaml'), 'enabled: true\nitems: []\n')
  id = (await importSubTemplate('Mine', template('Old'), false, URL)).item?.id ?? ''
  // make the template the one in use
  const file = join(testDir, 'sub-templates.yaml')
  writeFileSync(file, readFileSync(file, 'utf8').replace('global: builtin', `global: "${id}"`))
  await getSubTemplateConfig(true)
})

afterEach(() => {
  vi.useRealTimers()
  rmSync(testDir, { recursive: true, force: true })
})

describe('updating a template from its URL', () => {
  it('remembers the URL on import with auto update off', async () => {
    expect(await only()).toMatchObject({ url: URL, autoUpdate: false })
  })

  it('replaces the content, keeps the id and reloads the core', async () => {
    respond(template('New'))
    await updateSubTemplate(id)
    expect(content(id)).toContain('MATCH,New')
    expect((await only()).id).toBe(id)
    expect(mocks.hotReload).toHaveBeenCalledOnce()
  })

  it('does not reload the core when nothing changed', async () => {
    respond(template('Old'))
    await updateSubTemplate(id)
    expect(mocks.hotReload).not.toHaveBeenCalled()
  })

  it.each([
    ['an error page', '<html>not found</html>', 404],
    ['an HTML page', '<html>login</html>', 200],
    ['an empty file', '', 200],
    ['a template without rules', 'proxy-groups:\n  - { name: A, type: select }\n', 200]
  ])('keeps the existing template when the URL returns %s', async (_name, data, status) => {
    const before = [content(id), await only()]
    respond(data, status)
    await expect(updateSubTemplate(id)).rejects.toThrow()
    expect([content(id), await only()]).toEqual(before)
    expect(mocks.hotReload).not.toHaveBeenCalled()
  })

  it('keeps the existing template when the download fails', async () => {
    const before = content(id)
    mocks.get.mockRejectedValue(new Error('timeout'))
    await expect(updateSubTemplate(id)).rejects.toThrow('timeout')
    expect(content(id)).toBe(before)
  })

  it('goes back to the existing template when the core rejects the new one', async () => {
    const before = [content(id), await only()]
    respond(template('New'))
    mocks.hotReload.mockRejectedValueOnce(new Error('bad config'))
    await expect(updateSubTemplate(id)).rejects.toThrow('bad config')
    expect([content(id), await only()]).toEqual(before)
    expect(mocks.hotReload).toHaveBeenCalledTimes(2)
  })

  it('overwrites local changes only when told to', async () => {
    await setSubTemplateContent(id, template('Edited'))
    respond(template('New'))
    await expect(updateSubTemplate(id)).rejects.toThrow()
    expect(content(id)).toContain('MATCH,Edited')
    await updateSubTemplate(id, true)
    expect(content(id)).toContain('MATCH,New')
    expect((await only()).edited).toBeUndefined()
  })

  it('saving the editor without a change does not count as a local change', async () => {
    await setSubTemplateContent(id, content(id))
    expect((await only()).edited).toBeUndefined()
  })
})

describe('editing the info', () => {
  it('rejects addresses that are not web links', async () => {
    await expect(updateSubTemplateInfo(id, { name: 'A', url: 'file:///C:/a' })).rejects.toThrow()
    expect(await only()).toMatchObject({ name: 'Mine', url: URL })
  })

  it('clearing the URL also drops auto update', async () => {
    await updateSubTemplateInfo(id, { name: 'A', url: ' ', autoUpdate: true, interval: 60 })
    const item = await only()
    expect(item.name).toBe('A')
    expect(item.url).toBeUndefined()
    expect(item.autoUpdate).toBeUndefined()
    await expect(updateSubTemplate(id)).rejects.toThrow()
  })
})

describe('auto update', () => {
  const enable = (interval: number): Promise<void> =>
    updateSubTemplateInfo(id, { name: 'Mine', url: URL, autoUpdate: true, interval })

  it('downloads on the interval and stops once disabled', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    respond(template('New'))
    await enable(5)
    vi.advanceTimersByTime(4 * 60_000)
    expect(mocks.get).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    await vi.waitFor(() => expect(mocks.send).toHaveBeenCalledWith('subTemplateConfigUpdated'))
    expect(content(id)).toContain('MATCH,New')

    mocks.get.mockClear()
    await updateSubTemplateInfo(id, { name: 'Mine', url: URL, autoUpdate: false, interval: 5 })
    vi.advanceTimersByTime(60 * 60_000)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(mocks.get).not.toHaveBeenCalled()
  })

  it('updates on startup unless that is turned off', async () => {
    await enable(60)
    respond(template('New'))
    mocks.getAppConfig.mockResolvedValue({ autoUpdateProfileOnStart: false })
    await initSubTemplateUpdater()
    expect(mocks.get).not.toHaveBeenCalled()
    mocks.getAppConfig.mockResolvedValue({})
    await initSubTemplateUpdater()
    expect(content(id)).toContain('MATCH,New')
    await removeSubTemplate(id)
  })

  it('leaves locally modified templates alone', async () => {
    await enable(60)
    await setSubTemplateContent(id, template('Edited'))
    await initSubTemplateUpdater()
    expect(mocks.get).not.toHaveBeenCalled()
    expect(content(id)).toContain('MATCH,Edited')
  })
})
