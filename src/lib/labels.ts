import { createContext, useContext } from 'react';

export type Locale = 'en' | 'zh';
export const LocaleContext = createContext<Locale>('en');

export function defaultLocale(): Locale {
  return navigator.language?.startsWith('zh') ? 'zh' : 'en';
}

// Keep provider diagnostics and unknown browser messages intact.
const simplifiedChinese: Record<string, string> = {
  'App mode': '应用模式',
  Translate: '翻译',
  Shadowing: '跟读',
  Online: '在线',
  Offline: '离线',
  'Use light theme': '切换到浅色模式',
  'Use dark theme': '切换到深色模式',
  Settings: '设置',
  'Text translation': '文本翻译',
  'On-device': '本机翻译',
  'Translation engine': '翻译引擎',
  English: '英语',
  Chinese: '中文',
  'English → Chinese': '英语 → 中文',
  'Chinese → English': '中文 → 英语',
  'Source language': '原文语言',
  'Target language': '译文语言',
  'Swap direction': '交换翻译方向',
  'Translation workspace': '翻译工作区',
  'Type or paste text…': '输入或粘贴要翻译的文字…',
  'Clear text': '清空原文',
  Paste: '粘贴',
  'Try example': '试用例句',
  Practice: '跟读',
  Copy: '复制',
  Copied: '已复制',
  'Copy translation': '复制译文',
  'Read aloud': '朗读译文',
  Stop: '停止',
  Speak: '朗读',
  'Expand translation': '展开译文',
  'Downloading model…': '正在下载模型…',
  'Translating…': '正在翻译…',
  Translation: '译文',
  'Translation complete': '翻译完成',
  Close: '关闭',
  Manage: '管理',
  Download: '下载',
  Repair: '修复',
  Retry: '重试',
  Resume: '继续下载',
  Cancel: '取消',
  Remove: '删除',
  'Remove model': '确认删除模型',
  Keep: '保留',
  'Checking offline availability': '正在检查离线模型',
  'Not downloaded': '尚未下载',
  'Downloading model': '正在下载模型',
  'Loading model': '正在加载模型',
  'Ready for offline use': '可离线使用',
  Translating: '正在翻译',
  'Clearing downloaded models': '正在清除模型',
  'Connect to download': '请联网下载',
  Error: '错误',
  'Interface language': '界面语言',
  'Translation runs in this browser. Models download from Hugging Face once per direction.':
    '翻译在浏览器中完成。首次使用时，需从 Hugging Face 下载对应方向的模型。',
  'Translation and audio requests send text to your OpenAI-compatible endpoint.':
    '翻译和朗读时，文本将发送到你配置的 OpenAI 兼容接口。',
  'API settings': 'API 设置',
  'Shadowing uses this endpoint for playback and word lookups.':
    '跟读的音频和查词请求会发送到这个接口。',
  'OpenAI Base URL': 'OpenAI 接口地址',
  'API Key': 'API 密钥',
  'Show API key': '显示密钥',
  'Hide API key': '隐藏密钥',
  'Remember key in this browser (unencrypted)': '在此浏览器中保存密钥（未加密）',
  Model: '翻译模型',
  'TTS Model': '语音模型',
  'Offline models': '离线模型',
  'Reload to update': '重新加载并更新',
  'Save settings': '保存设置',
  Speed: '语速',
  'Loop sentence': '单句循环',
  'English script': '英文原稿',
  'Paste or type English text…': '粘贴或输入英文…',
  'English shadowing text': '英文跟读文本',
  'Playback and word lookups send text to your API.': '播放和查词会将文本发送到你配置的 API。',
  'Sentence practice': '逐句练习',
  'No English text': '暂无英文内容',
  'Enter English text, or translate Chinese into English, to start sentence practice.':
    '输入英文或将中文翻译成英文，即可逐句跟读。',
  'Shadowing sentences': '跟读例句',
  'Playing · tap the current sentence again to pause': '播放中 · 再点一次当前句即可暂停',
  'Press play to listen or select a word for its meaning.': '点播放按钮听例句，点单词查释义。',
  'Close meaning': '关闭释义',
  'Looking up…': '查询中…',
  'Saving app for offline use…': '正在缓存应用…',
  'Checking offline reloads…': '正在检查应用缓存…',
  'App saved for offline use': '应用已缓存，可离线打开',
  'App update available': '有新版本可用',
  'Preview the production build to enable offline reloads.': '请使用生产构建预览离线功能。',
  'Offline reloads require service workers and HTTPS or localhost.':
    '离线重载需要浏览器支持 Service Worker，并通过 HTTPS 或 localhost 访问。',
  'App download failed. Reconnect and reload to try again.': '缓存应用失败，请联网后重新加载。',
  'Could not enable offline reloads. Check site permissions and reload.':
    '无法启用离线重载，请检查网站权限后刷新。',
  'Enter some text before translating.': '请先输入要翻译的文字。',
  'This direction is not downloaded yet. Go online once to download the model before using it offline.':
    '此方向尚未下载。请先联网下载模型，再离线使用。',
  'Download stopped. Resume to finish verifying the model.':
    '下载已停止。请继续下载并完成模型校验。',
  'Download failed. Check your connection and access to Hugging Face, then retry.':
    '下载失败，请确认网络可以访问 Hugging Face 后重试。',
  'The download is incomplete or out of date. Resume it to verify the model.':
    '模型下载不完整或版本过旧，请重新验证。',
  'The model is no longer saved in this browser. Download it again.':
    '浏览器已清除模型，请重新下载。',
  'The model is still in browser storage. Close other tabs and retry.':
    '模型未能删除，请关闭其他标签页后重试。',
  'Browser storage is full. Free up space and retry.': '浏览器存储已满，请释放空间后重试。',
  'Not enough memory for this model. Close other tabs or try a device with more memory.':
    '内存不足，请关闭其他标签页，或在内存更大的设备上重试。',
  'Another tab is using this model. Try again when it finishes.':
    '其他标签页正在使用这个模型，请稍后重试。',
  'The model stopped responding. Check memory and connectivity, then retry.':
    '模型无响应，请检查内存和网络后重试。',
  'Could not load the translation runtime. Reconnect and reload the app.':
    '无法加载翻译引擎，请联网后刷新。',
  'Could not read saved preferences. Check browser storage and save your settings again.':
    '无法读取偏好设置。请检查浏览器存储并重新保存设置。',
  'Could not save your theme. It will apply only to this tab.': '无法保存主题，仅在当前页面生效。',
  'Settings could not be saved. Allow site storage and try again.':
    '无法保存设置，请允许网站使用浏览器存储后重试。',
  'Enter an HTTP or HTTPS base URL and both model names.':
    '请输入 HTTP 或 HTTPS 接口地址和两个模型名称。',
  'The clipboard contains no text.': '剪贴板没有文字。',
  'Clipboard access failed. Paste directly into the source field.':
    '无法读取剪贴板，请直接粘贴到原文框。',
  'Could not copy. Select and copy the translation manually.': '复制失败，请选中译文后手动复制。',
  'API Key is required for API translation.': '请在设置中填写翻译 API 密钥。',
  'API Key is required for API speech.': '请在设置中填写语音 API 密钥。',
  'The API request timed out. Try again.': 'API 请求超时，请重试。',
  'No local voice for this language. Install a system voice or enable API speech in Settings.':
    '没有可用的本地语音，请安装对应语言的系统语音或在设置中切换到 API。',
  'The system voice could not read this translation.': '系统语音无法朗读此译文。',
  'This sentence audio could not be played.': '无法播放这句音频。',
  'Audio playback failed. Check the API speech settings.': '音频播放失败，请检查 API 语音设置。',
  'The model returned an empty result during verification.': '验证失败，模型返回了空译文。',
  'Could not confirm the saved model. Check browser storage and retry.':
    '无法确认模型是否保存成功，请检查浏览器存储后重试。',
  'Model worker failed. Check available memory and reload the app.':
    '翻译进程出错，请检查可用内存后刷新应用。',
  'Could not read the model response.': '无法读取模型的响应。',
  'API returned an empty translation result.': 'API 返回了空译文。',
  'API TTS returned an empty audio response.': '语音接口返回了空音频。',
};

function translateLabel(value: string): string {
  if (Object.hasOwn(simplifiedChinese, value)) return simplifiedChinese[value];
  return value
    .replace(
      /^Missing or damaged model file \((.+)\)\. Repair the download\.$/,
      '模型文件缺失或损坏（$1），请修复。',
    )
    .replace(
      /^Could not verify the saved file \((.+)\)\. Check browser storage and retry\.$/,
      '无法验证文件（$1），请检查浏览器存储后重试。',
    )
    .replace(
      /^Download of (.+) failed verification\. Retry the download\.$/,
      '文件 $1 校验失败，请重新下载。',
    )
    .replace(
      /^Could not download (.+) \(HTTP (\d+)\).*$/,
      '无法下载 $1（HTTP $2），请检查网络后重试。',
    )
    .replace(
      /^This browser lacks (.+)\. Use a supported browser over HTTPS or localhost\.$/,
      '浏览器缺少 $1，请使用支持这些功能的浏览器通过 HTTPS 或 localhost 访问。',
    );
}

const identity = (value: string) => value;

export function useLabels() {
  const zh = useContext(LocaleContext) === 'zh';
  return { zh, t: zh ? translateLabel : identity };
}
