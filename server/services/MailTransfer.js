import nodemailer from 'nodemailer'

// -отправка почты smtp (env: smtp_host, smtp_user, smtp_pass, …)
class MailTransfer {
  static async sendEmailAsync(email, name, key) {
    const host = process.env.SMTP_HOST?.trim()
    const port = parseInt(process.env.SMTP_PORT || '587', 10)
    const user = process.env.SMTP_USER?.trim()
    const pass = process.env.SMTP_PASS
    const from = (process.env.SMTP_FROM || user || '').trim()
    const secure =
      process.env.SMTP_SECURE === 'true' ||
      process.env.SMTP_SECURE === '1' ||
      port === 465
    const requireTLS =
      process.env.SMTP_REQUIRE_TLS === 'true' ||
      process.env.SMTP_REQUIRE_TLS === '1' ||
      (!secure && port === 587)

    if (!host || !user || !pass || !from) {
      console.warn('[MailTransfer] Не заданы SMTP_HOST / SMTP_USER / SMTP_PASS / SMTP_FROM — письмо не отправлено.', {
        host: !!host,
        user: !!user,
        pass: !!pass,
        from: !!from,
      })
      return false
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS,
      auth: { user, pass },
      connectionTimeout: 20_000,
      greetingTimeout: 20_000,
      tls:
        process.env.SMTP_TLS_REJECT_UNAUTHORIZED === 'false'
          ? { rejectUnauthorized: false }
          : undefined,
    })

    try {
      await transporter.sendMail({
        from,
        to: email,
        subject: 'VAVEnglish - подтверждение регистрации',
        text: `Здравствуйте, ${name}!\n\nКод подтверждения: ${key}\n\nЕсли вы не регистрировались, проигнорируйте это письмо.`,
        html: `<p>Здравствуйте, <strong>${name}</strong>!</p><p>Код подтверждения: <strong>${key}</strong></p><p>Если вы не регистрировались, проигнорируйте это письмо.</p>`,
      })
      return true
    } catch (err) {
      console.error('[MailTransfer] Ошибка SMTP:', err?.message || err)
      throw err
    }
  }
}

export { MailTransfer }
