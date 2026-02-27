import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

interface EmailOptions {
  to: string
  subject: string
  template: string
  data: any
}

export const sendEmail = async ({ to, subject, template, data }: EmailOptions) => {
  try {
    await resend.emails.send({
      from: process.env.FROM_EMAIL || 'NailBook <noreply@nailbook.es>',
      to,
      subject,
      html: buildTemplate(template, data)
    })
  } catch (err) {
    // Non-critical — log but don't throw
    console.error(`[Email] Failed to send "${subject}" to ${to}:`, err)
  }
}

const buildTemplate = (name: string, data: any): string => {
  const base = (content: string) => `
    <!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
    <style>
      body{font-family:'Helvetica Neue',Arial,sans-serif;background:#f5f5f5;margin:0;padding:20px}
      .card{max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)}
      .header{background:linear-gradient(135deg,#ec4899,#a855f7);padding:32px;text-align:center;color:#fff}
      .header h1{margin:0;font-size:28px;font-weight:800}
      .header p{margin:8px 0 0;opacity:.85}
      .body{padding:32px}
      .detail{background:#fdf4ff;border-radius:12px;padding:20px;margin:20px 0}
      .detail p{margin:6px 0;font-size:15px;color:#374151}
      .detail strong{color:#111827}
      .btn{display:inline-block;background:linear-gradient(135deg,#ec4899,#a855f7);color:#fff!important;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px;margin-top:16px}
      .footer{text-align:center;padding:20px;font-size:12px;color:#9ca3af}
    </style></head><body><div class="card">${content}</div></body></html>`

  const booking = data?.booking
  const b = booking ?? data

  const templates: Record<string, string> = {
    'booking-confirmation': base(`
      <div class="header"><h1>💅 ¡Reserva Confirmada!</h1><p>${b?.salons?.name ?? ''}</p></div>
      <div class="body">
        <p>Hola <strong>${b?.profiles?.name ?? ''}</strong>, tu cita está confirmada:</p>
        <div class="detail">
          <p><strong>Nº Reserva:</strong> ${b?.booking_number ?? ''}</p>
          <p><strong>Servicio:</strong> ${b?.services?.name ?? ''}</p>
          <p><strong>Fecha:</strong> ${b?.date ? new Date(b.date).toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'long', year:'numeric' }) : ''}</p>
          <p><strong>Hora:</strong> ${b?.date ? new Date(b.date).toLocaleTimeString('es-ES', { hour:'2-digit', minute:'2-digit' }) : ''}</p>
          <p><strong>Dirección:</strong> ${b?.salons?.address ?? ''}</p>
          <p><strong>Total:</strong> ${b?.total_price ?? ''}€</p>
        </div>
        <a href="${process.env.APP_URL}/bookings" class="btn">Ver mi reserva</a>
      </div>
      <div class="footer">© 2026 NailBook — Si tienes dudas llama al ${b?.salons?.phone ?? ''}</div>`),

    'new-booking-salon': base(`
      <div class="header"><h1>🎉 Nueva Reserva</h1><p>Tienes una cita nueva</p></div>
      <div class="body">
        <div class="detail">
          <p><strong>Cliente:</strong> ${b?.profiles?.name ?? ''}</p>
          <p><strong>Teléfono:</strong> ${b?.profiles?.phone ?? '—'}</p>
          <p><strong>Servicio:</strong> ${b?.services?.name ?? ''} (${b?.services?.duration ?? ''}min)</p>
          <p><strong>Fecha:</strong> ${b?.date ? new Date(b.date).toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'long' }) : ''}</p>
          <p><strong>Hora:</strong> ${b?.date ? new Date(b.date).toLocaleTimeString('es-ES', { hour:'2-digit', minute:'2-digit' }) : ''}</p>
          ${b?.notes ? `<p><strong>Notas:</strong> ${b.notes}</p>` : ''}
        </div>
        <a href="${process.env.APP_URL}/salon/bookings" class="btn">Ver agenda</a>
      </div>
      <div class="footer">© 2026 NailBook</div>`),

    'booking-canceled': base(`
      <div class="header" style="background:#dc2626"><h1>Reserva Cancelada</h1></div>
      <div class="body">
        <p>Tu reserva en <strong>${b?.salons?.name ?? ''}</strong> ha sido cancelada.</p>
        <a href="${process.env.APP_URL}/search" class="btn">Buscar otro salón</a>
      </div>`)
  }

  return templates[name] ?? `<p>Email template "${name}" not found.</p>`
}
