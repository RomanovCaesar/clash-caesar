import { TitleBarOverlayOptions } from 'electron'
import type {
  TrafficUsageAggregate,
  TrafficUsageBreakdownQuery,
  TrafficUsageDimension,
  TrafficUsageImportBatch,
  TrafficUsageOverview
} from '../../../shared/trafficUsage'

function checkIpcError<T>(response: unknown): T {
  if (response && typeof response === 'object' && 'invokeError' in response) {
    throw (response as { invokeError: unknown }).invokeError
  }
  return response as T
}

async function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  const response = await window.electron.ipcRenderer.invoke(channel, ...args)
  return checkIpcError<T>(response)
}

// IPC API 类型定义
interface IpcApi {
  // Mihomo API
  mihomoVersion: () => Promise<IMihomoVersion>
  mihomoCloseConnection: (id: string) => Promise<void>
  mihomoCloseAllConnections: () => Promise<void>
  mihomoRules: () => Promise<IMihomoRulesInfo>
  mihomoRulesDisable: (rules: Record<string, boolean>) => Promise<void>
  mihomoProxies: () => Promise<IMihomoProxies>
  mihomoGroups: (includeHidden?: boolean) => Promise<IMihomoMixedGroup[]>
  mihomoProxyProviders: () => Promise<IMihomoProxyProviders>
  mihomoUpdateProxyProviders: (name: string) => Promise<void>
  mihomoRuleProviders: () => Promise<IMihomoRuleProviders>
  mihomoUpdateRuleProviders: (name: string) => Promise<void>
  mihomoChangeProxy: (group: string, proxy: string) => Promise<IMihomoProxy>
  mihomoUnfixedProxy: (group: string) => Promise<IMihomoProxy>
  mihomoUpgradeGeo: () => Promise<void>
  mihomoUpgradeUI: () => Promise<void>
  mihomoProxyDelay: (proxy: string, url?: string, provider?: string) => Promise<IMihomoDelay>
  mihomoGroupDelay: (group: string, url?: string) => Promise<IMihomoGroupDelay>
  patchMihomoConfig: (patch: Partial<IMihomoConfig>) => Promise<void>
  queryTrafficUsageOverview: (
    type: TrafficUsageDimension,
    startTime: number,
    endTime: number,
    bucketSizeMs: number
  ) => Promise<TrafficUsageOverview>
  queryTrafficUsageBreakdown: (
    query: TrafficUsageBreakdownQuery
  ) => Promise<TrafficUsageAggregate[]>
  importTrafficUsage: (batch: TrafficUsageImportBatch) => Promise<void>
  clearTrafficUsage: () => Promise<void>
  // AutoRun
  checkAutoRun: () => Promise<boolean>
  enableAutoRun: () => Promise<void>
  disableAutoRun: () => Promise<void>
  // Config
  getAppConfig: (force?: boolean) => Promise<IAppConfig>
  patchAppConfig: (patch: Partial<IAppConfig>) => Promise<void>
  setControlDns: (enabled: boolean, confirmation?: string) => Promise<IControlDnsApplyResult>
  takeDnsOverrideAutoDisabledNotice: () => Promise<boolean>
  getControledMihomoConfig: (force?: boolean) => Promise<Partial<IMihomoConfig>>
  patchControledMihomoConfig: (patch: Partial<IMihomoConfig>) => Promise<void>
  resetAppConfig: () => Promise<void>
  // Profile
  getProfileConfig: (force?: boolean) => Promise<IProfileConfig>
  setProfileConfig: (config: IProfileConfig) => Promise<void>
  getCurrentProfileItem: () => Promise<IProfileItem>
  getProfileItem: (id: string | undefined) => Promise<IProfileItem>
  getProfileStr: (id: string) => Promise<string>
  setProfileStr: (id: string, str: string) => Promise<void>
  addProfileItem: (item: Partial<IProfileItem>) => Promise<void>
  removeProfileItem: (id: string) => Promise<void>
  updateProfileItem: (item: IProfileItem) => Promise<void>
  changeCurrentProfile: (id: string) => Promise<void>
  addProfileUpdater: (item: IProfileItem) => Promise<void>
  removeProfileUpdater: (id: string) => Promise<void>
  // Subscription template
  getSubTemplateConfig: (force?: boolean) => Promise<ISubTemplateConfig>
  patchSubTemplateConfig: (
    patch: Partial<Pick<ISubTemplateConfig, 'enabled' | 'global' | 'variant' | 'overrideSettings'>>
  ) => Promise<ISubTemplateConfig>
  getSubTemplateContent: (id: string, variant?: SubTemplateVariant) => Promise<string>
  setSubTemplateContent: (id: string, content: string) => Promise<void>
  importSubTemplate: (
    name: string,
    content: string,
    preview?: boolean,
    url?: string
  ) => Promise<{ content: string; stats: ISubTemplateStats; item?: ISubTemplateItem }>
  fetchSubTemplateUrl: (url: string) => Promise<string>
  updateSubTemplate: (id: string, overwriteEdited?: boolean) => Promise<void>
  updateSubTemplateInfo: (id: string, info: ISubTemplateInfo) => Promise<void>
  removeSubTemplate: (id: string) => Promise<void>
  // File
  getFileStr: (path: string) => Promise<string>
  setFileStr: (path: string, str: string) => Promise<void>
  convertMrsRuleset: (path: string, behavior: string) => Promise<string>
  getRuntimeConfig: () => Promise<IMihomoConfig>
  getRuntimeConfigStr: () => Promise<string>
  getRuleStr: (id: string) => Promise<string>
  setRuleStr: (id: string, str: string) => Promise<void>
  getFilePath: (ext: string[], title?: string, filterName?: string) => Promise<string[] | undefined>
  readTextFile: (filePath: string) => Promise<string>
  readImageFileDataURL: (filePath: string) => Promise<string>
  openFile: (type: 'profile', id: string) => Promise<void>
  // Core
  restartCore: () => Promise<void>
  mihomoHotReloadConfig: () => Promise<void>
  startMonitor: () => Promise<void>
  quitWithoutCore: () => Promise<void>
  // System
  triggerSysProxy: (enable: boolean) => Promise<void>
  checkTunPermissions: () => Promise<boolean>
  grantTunPermissions: () => Promise<void>
  manualGrantCorePermition: () => Promise<void>
  checkAdminPrivileges: () => Promise<boolean>
  restartAsAdmin: () => Promise<void>
  checkMihomoCorePermissions: () => Promise<boolean>
  checkHighPrivilegeCore: () => Promise<boolean>
  showTunPermissionDialog: () => Promise<boolean>
  showErrorDialog: (title: string, message: string) => Promise<void>
  openUWPTool: () => Promise<void>
  setupFirewall: () => Promise<void>
  getInterfaces: () => Promise<Record<string, NetworkInterfaceInfo[]>>
  setNativeTheme: (theme: 'system' | 'light' | 'dark') => Promise<void>
  copyEnv: (type: 'bash' | 'cmd' | 'powershell' | 'fish' | 'nushell') => Promise<void>
  // Update
  checkUpdate: () => Promise<IAppVersion | undefined>
  downloadAndInstallUpdate: (version: string) => Promise<void>
  getVersion: () => Promise<string>
  platform: () => Promise<NodeJS.Platform>
  fetchMihomoTags: (
    forceRefresh?: boolean
  ) => Promise<{ name: string; zipball_url: string; tarball_url: string }[]>
  installSpecificMihomoCore: (version: string) => Promise<void>
  upgradeMihomoCore: () => Promise<string>
  clearMihomoVersionCache: () => Promise<void>
  // Backup
  webdavBackup: () => Promise<boolean>
  webdavRestore: (filename: string) => Promise<void>
  listWebdavBackups: () => Promise<string[]>
  webdavDelete: (filename: string) => Promise<void>
  reinitWebdavBackupScheduler: () => Promise<void>
  exportLocalBackup: () => Promise<boolean>
  importLocalBackup: () => Promise<boolean>
  // SubStore
  startSubStoreFrontendServer: () => Promise<void>
  stopSubStoreFrontendServer: () => Promise<void>
  startSubStoreBackendServer: () => Promise<void>
  stopSubStoreBackendServer: () => Promise<void>
  ensureSubStoreServices: () => Promise<{
    backendPort?: number
    frontendPort?: number
  }>
  downloadSubStore: () => Promise<void>
  subStorePort: () => Promise<number>
  subStoreFrontendPort: () => Promise<number>
  subStoreSubs: () => Promise<ISubStoreSub[]>
  subStoreCollections: () => Promise<ISubStoreSub[]>
  // Theme
  // Tray
  showTrayIcon: () => Promise<void>
  closeTrayIcon: () => Promise<void>
  updateTrayIcon: () => Promise<void>
  getTrayTrafficStyle: () => Promise<ITrayTrafficStyle>
  // Window
  showMainWindow: () => Promise<void>
  closeMainWindow: () => Promise<void>
  triggerMainWindow: () => Promise<void>
  showFloatingWindow: () => Promise<void>
  closeFloatingWindow: () => Promise<void>
  showContextMenu: () => Promise<void>
  setAlwaysOnTop: (alwaysOnTop: boolean) => Promise<void>
  isAlwaysOnTop: () => Promise<boolean>
  openDevTools: () => Promise<void>
  createHeapSnapshot: () => Promise<void>
  // Shortcut
  registerShortcut: (oldShortcut: string, newShortcut: string, action: string) => Promise<boolean>
  // Plugin
  getPluginConfig: (force?: boolean) => Promise<IPluginConfig>
  previewPlugin: (fileBytesB64: string) => Promise<IPluginDescriptorPreview>
  installPlugin: (fileBytesB64: string) => Promise<IPluginItem>
  loginPlugin: (id: string) => Promise<void>
  removePlugin: (id: string) => Promise<void>
  updatePluginProfile: (id: string, force?: boolean) => Promise<void>
  patchPluginItem: (id: string, patch: Partial<IPluginItem>) => Promise<void>
  // Misc
  getGistUrl: () => Promise<string>
  generateGistAgeKeyPair: () => Promise<{ secretKey: string; recipient: string }>
  exportGistAgeSecretKey: () => Promise<boolean>
  fetchIPInfo: (url: string) => Promise<unknown>
  measureLatency: (url: string) => Promise<number | null>
  getNodeGeo: () => Promise<Record<string, INodeGeo>>
  getNodeGeoStatus: () => Promise<INodeGeoStatus>
  refreshNodeGeo: (force?: boolean) => Promise<void>
  listMuiNetworks: () => Promise<IMuiNetwork[]>
  importMuiNetworkFile: (content: string) => Promise<IMuiNetwork>
  loginMuiNetwork: (id: string) => Promise<IMuiNetwork>
  refreshMuiNetwork: (id: string) => Promise<IMuiNetwork>
  setMuiUsername: (id: string, username: string) => Promise<IMuiNetwork>
  removeMuiNetwork: (id: string) => Promise<void>
  importMuiSubscription: (networkId: string, source: string, name: string) => Promise<void>
  setWallpaper: (filePath: string) => Promise<string>
  clearWallpaper: () => Promise<void>
  getWallpaperDataURL: () => Promise<string | undefined>
  getImageDataURL: (url: string) => Promise<string>
  relaunchApp: () => Promise<void>
  quitApp: () => Promise<void>
}

// 使用 Proxy 自动生成 IPC 调用
const ipc = new Proxy({} as IpcApi, {
  get:
    <K extends keyof IpcApi>(_: IpcApi, channel: K) =>
    (...args: Parameters<IpcApi[K]>) =>
      invoke(channel, ...args)
})

// 导出所有 IPC 方法
export const {
  // Mihomo API
  mihomoVersion,
  mihomoCloseConnection,
  mihomoCloseAllConnections,
  mihomoRules,
  mihomoRulesDisable,
  mihomoProxies,
  mihomoGroups,
  mihomoProxyProviders,
  mihomoUpdateProxyProviders,
  mihomoRuleProviders,
  mihomoUpdateRuleProviders,
  mihomoChangeProxy,
  mihomoUnfixedProxy,
  mihomoUpgradeGeo,
  mihomoUpgradeUI,
  mihomoProxyDelay,
  mihomoGroupDelay,
  patchMihomoConfig,
  queryTrafficUsageOverview,
  queryTrafficUsageBreakdown,
  importTrafficUsage,
  clearTrafficUsage,
  // AutoRun
  checkAutoRun,
  enableAutoRun,
  disableAutoRun,
  // Config
  getAppConfig,
  patchAppConfig,
  setControlDns,
  takeDnsOverrideAutoDisabledNotice,
  getControledMihomoConfig,
  patchControledMihomoConfig,
  resetAppConfig,
  // Profile
  getProfileConfig,
  setProfileConfig,
  getCurrentProfileItem,
  getProfileItem,
  getProfileStr,
  setProfileStr,
  addProfileItem,
  removeProfileItem,
  updateProfileItem,
  changeCurrentProfile,
  addProfileUpdater,
  removeProfileUpdater,
  // Subscription template
  getSubTemplateConfig,
  patchSubTemplateConfig,
  getSubTemplateContent,
  setSubTemplateContent,
  importSubTemplate,
  fetchSubTemplateUrl,
  updateSubTemplate,
  updateSubTemplateInfo,
  removeSubTemplate,
  // File
  getFileStr,
  setFileStr,
  convertMrsRuleset,
  getRuntimeConfig,
  getRuntimeConfigStr,
  getRuleStr,
  setRuleStr,
  getFilePath,
  readTextFile,
  readImageFileDataURL,
  openFile,
  // Core
  restartCore,
  mihomoHotReloadConfig,
  startMonitor,
  quitWithoutCore,
  // System
  triggerSysProxy,
  checkTunPermissions,
  grantTunPermissions,
  manualGrantCorePermition,
  checkAdminPrivileges,
  restartAsAdmin,
  checkMihomoCorePermissions,
  checkHighPrivilegeCore,
  showTunPermissionDialog,
  showErrorDialog,
  openUWPTool,
  setupFirewall,
  getInterfaces,
  setNativeTheme,
  copyEnv,
  // Update
  checkUpdate,
  downloadAndInstallUpdate,
  getVersion,
  fetchMihomoTags,
  installSpecificMihomoCore,
  upgradeMihomoCore,
  clearMihomoVersionCache,
  // Backup
  webdavBackup,
  webdavRestore,
  listWebdavBackups,
  webdavDelete,
  reinitWebdavBackupScheduler,
  exportLocalBackup,
  importLocalBackup,
  // SubStore
  startSubStoreFrontendServer,
  stopSubStoreFrontendServer,
  startSubStoreBackendServer,
  stopSubStoreBackendServer,
  ensureSubStoreServices,
  downloadSubStore,
  subStorePort,
  subStoreFrontendPort,
  subStoreSubs,
  subStoreCollections,
  // Theme
  // Tray
  showTrayIcon,
  closeTrayIcon,
  updateTrayIcon,
  getTrayTrafficStyle,
  // Window
  showMainWindow,
  closeMainWindow,
  triggerMainWindow,
  showFloatingWindow,
  closeFloatingWindow,
  showContextMenu,
  setAlwaysOnTop,
  isAlwaysOnTop,
  openDevTools,
  createHeapSnapshot,
  // Shortcut
  registerShortcut,
  // Plugin
  getPluginConfig,
  previewPlugin,
  installPlugin,
  loginPlugin,
  removePlugin,
  updatePluginProfile,
  patchPluginItem,
  // Misc
  getGistUrl,
  generateGistAgeKeyPair,
  exportGistAgeSecretKey,
  fetchIPInfo,
  measureLatency,
  getNodeGeo,
  getNodeGeoStatus,
  refreshNodeGeo,
  listMuiNetworks,
  importMuiNetworkFile,
  loginMuiNetwork,
  refreshMuiNetwork,
  setMuiUsername,
  removeMuiNetwork,
  importMuiSubscription,
  setWallpaper,
  clearWallpaper,
  getWallpaperDataURL,
  getImageDataURL,
  relaunchApp,
  quitApp
} = ipc

// platform 需要重命名导出
export const getPlatform = ipc.platform

// 需要特殊处理的函数

// setTitleBarOverlay: 需要静默处理不支持的平台
export async function setTitleBarOverlay(overlay: TitleBarOverlayOptions): Promise<void> {
  try {
    await invoke<void>('setTitleBarOverlay', overlay)
  } catch {
    // Not supported on this platform
  }
}

// updateTrayIconImmediate: 同步调用，不等待结果
export function updateTrayIconImmediate(sysProxyEnabled: boolean, tunEnabled: boolean): void {
  window.electron.ipcRenderer.invoke('updateTrayIconImmediate', sysProxyEnabled, tunEnabled)
}

// getAppName: 获取应用程序名称
export async function getAppName(appPath: string): Promise<string> {
  return invoke<string>('getAppName', appPath)
}

// getIconDataURL: 获取应用图标的 Base64 数据
export async function getIconDataURL(appPath: string): Promise<string> {
  return invoke<string>('getIconDataURL', appPath)
}
