/** Reminder / notification service. Today it prepares a WhatsApp message the user sends with one tap.
 *  Later an automatic channel (WhatsApp Business API, SMS) can be added by registering another channel here. */
export interface ReminderMessage { phone: string; text: string }
export interface Channel { id: string; label: string; send: (m: ReminderMessage) => void | Promise<void> }

const channels: Channel[] = [{
  id: 'whatsapp', label: 'WhatsApp',
  send: ({ phone, text }) => {
    const digits = phone.replace(/\D/g, '')
    const num = digits.length === 10 ? '91' + digits : digits
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank')
  },
}]
export const registerChannel = (c: Channel) => { channels.push(c) }
export const sendReminder = (channelId: string, m: ReminderMessage) => channels.find(c => c.id === channelId)?.send(m)

export function paymentReminderText(company: string, party: string, amount: string, invoices: string[]) {
  return `Namaste ${party},\nThis is a friendly reminder from ${company}.\nAn amount of ${amount} is pending${invoices.length ? ' against bill(s): ' + invoices.join(', ') : ''}.\nKindly arrange the payment at the earliest. Thank you.`
}
