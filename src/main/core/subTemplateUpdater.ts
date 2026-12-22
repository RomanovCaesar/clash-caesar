import {
  fetchSubTemplateUrl,
  getAppConfig,
  getCurrentProfileItem,
  getSubTemplateConfig,
  replaceSubTemplateContent,
  resolveSubTemplateId,
  restoreSubTemplateContent,
  setSubTemplateInfo
} from '../config'
import { logger } from '../utils/logger'
import { mihomoHotReloadConfig } from './mihomoApi'
import { startUpdateTimer } from './updateTimer'

const timerPool: Record<string, () => void> = {}
const updatingTemplates = new Map<string, Promise<void>>()

async function getTemplateItem(id: string): Promise<ISubTemplateItem | undefined> {
  return (await getSubTemplateConfig()).items.find((i) => i.id === id)
}

async function isTemplateInUse(id: string): Promise<boolean> {
  return resolveSubTemplateId(await getCurrentProfileItem(), await getSubTemplateConfig()) === id
}

async function downloadAndApply(id: string, overwriteEdited: boolean): Promise<void> {
  const item = await getTemplateItem(id)
  if (!item) throw new Error('Template not found')
  if (!item.url) throw new Error('模版没有设置链接')
  const content = await fetchSubTemplateUrl(item.url)
  const replaced = await replaceSubTemplateContent(id, item.url, content, overwriteEdited)
  if (!replaced.changed || !(await isTemplateInUse(id))) return
  try {
    await mihomoHotReloadConfig()
  } catch (e) {
    // 内核不接受新模版：换回原来的内容，再让内核用回原来的配置
    if (await restoreSubTemplateContent(id, replaced)) {
      await mihomoHotReloadConfig().catch((error) =>
        logger.warn('[SubTemplateUpdater] Failed to reload after rollback:', error)
      )
    }
    throw e
  }
}

// 从模版的链接重新下载。下载、校验或内核加载失败时抛出错误，原来的模版保持不变；
// 模版在本地改过时，只有 overwriteEdited 才会覆盖
export async function updateSubTemplate(id: string, overwriteEdited = false): Promise<void> {
  const running = updatingTemplates.get(id)
  if (running) return running
  const task = downloadAndApply(id, overwriteEdited).finally(() => updatingTemplates.delete(id))
  updatingTemplates.set(id, task)
  return task
}

async function autoUpdateSubTemplate(id: string): Promise<void> {
  try {
    const item = await getTemplateItem(id)
    // 模版已被删除
    if (!item) return removeSubTemplateUpdater(id)
    if (item.edited) return
    await updateSubTemplate(id)
    // 动态 import 避免与 window.ts 形成静态循环依赖
    const { mainWindow } = await import('../window')
    mainWindow?.webContents.send('subTemplateConfigUpdated')
  } catch (e) {
    await logger.warn(`[SubTemplateUpdater] Failed to update template ${id}:`, e)
  }
}

function removeSubTemplateUpdater(id: string): void {
  timerPool[id]?.()
  delete timerPool[id]
}

function scheduleSubTemplateUpdate(item: ISubTemplateItem): void {
  removeSubTemplateUpdater(item.id)
  if (!item.url || !item.autoUpdate) return
  const stop = startUpdateTimer(item.interval, () => autoUpdateSubTemplate(item.id))
  if (stop) timerPool[item.id] = stop
}

export async function updateSubTemplateInfo(id: string, info: ISubTemplateInfo): Promise<void> {
  scheduleSubTemplateUpdate(await setSubTemplateInfo(id, info))
}

export async function initSubTemplateUpdater(): Promise<void> {
  const { autoUpdateProfileOnStart = true } = await getAppConfig()
  const { items } = await getSubTemplateConfig()
  for (const item of items) {
    if (!item.url || !item.autoUpdate) continue
    scheduleSubTemplateUpdate(item)
    if (autoUpdateProfileOnStart) await autoUpdateSubTemplate(item.id)
  }
}
