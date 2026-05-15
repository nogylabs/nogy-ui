/** NG-116 Ph4: self-registration requires active SMTP delivery (`smtpEnabled`). */
export function isSmtpDeliveryActive(smtpEnabled: boolean | undefined | null): boolean {
  return Boolean(smtpEnabled);
}
