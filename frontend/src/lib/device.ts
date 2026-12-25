/** Features that work differently on a website and inside the Android or iPhone app. */
import { Capacitor } from '@capacitor/core'

const native = Capacitor.isNativePlatform()
export const canSay = native || 'speechSynthesis' in window

export async function say(text: string) {
  if (native) {
    const { TextToSpeech } = await import('@capacitor-community/text-to-speech')
    return TextToSpeech.speak({ text, lang: 'en-IN', rate: 0.95 }).catch(() => {})
  }
  speechSynthesis.cancel()
  return new Promise<void>((ok) => { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-IN'; u.rate = 0.95; u.onend = u.onerror = () => ok(); speechSynthesis.speak(u) })
}
export async function hush() {
  if (native) { const { TextToSpeech } = await import('@capacitor-community/text-to-speech'); await TextToSpeech.stop().catch(() => {}) }
  else if ('speechSynthesis' in window) speechSynthesis.cancel()
}
export function buzz() {
  if (native) void import('@capacitor/haptics').then((h) => h.Haptics.notification({ type: h.NotificationType.Success })).catch(() => {})
  else navigator.vibrate?.(40)
}
/** A phone notification in the app, a calendar event on the website. */
export async function remindIn7Days(disease: string) {
  const at = new Date(Date.now() + 7 * 864e5); at.setHours(8, 0, 0, 0)
  const title = 'Check your crop again', body = `You found ${disease}. Scan the same plants to see if treatment is working.`
  if (native) {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    if ((await LocalNotifications.requestPermissions()).display !== 'granted') throw new Error('Allow notifications for CropScan in your phone settings to get reminders.')
    await LocalNotifications.schedule({ notifications: [{ id: Math.floor(Date.now() / 1000) % 2147483647, title, body, schedule: { at, allowWhileIdle: true } }] })
    return 'Reminder set for 8 am, 7 days from now'
  }
  const z = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, ''), esc = (s: string) => s.replace(/([,;\\])/g, '\\$1')
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CropScan//EN', 'BEGIN:VEVENT', `UID:${Date.now()}@cropscan`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(at)}`, `DTEND:${z(new Date(+at + 18e5))}`, `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(body)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'cropscan-reminder.ics'; a.click()
  return 'Open the downloaded file to add the reminder to your calendar'
}
