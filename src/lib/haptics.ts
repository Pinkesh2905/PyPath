import { Haptics, NotificationType } from '@capacitor/haptics'

/** A small buzz. If the phone cannot do it, nothing happens. */
export const buzz = (right: boolean) =>
  void Haptics.notification({ type: right ? NotificationType.Success : NotificationType.Error }).catch(() => {})
