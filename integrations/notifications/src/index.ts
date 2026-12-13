import * as nodemailer from 'nodemailer';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface SmtpConfig {
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  from: string;
}

/** Builds an `SmtpConfig` from standard SMTP environment variables. */
export function createSmtpConfigFromEnv(): SmtpConfig {
  return {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    from: process.env.SMTP_FROM || 'TenderIQ <noreply@tenderiq.local>',
  };
}

/** Dispatches transactional email alerts via SMTP or structured dev preview logging. */
export class EmailDispatcher {
  private transporter?: nodemailer.Transporter;

  constructor(private readonly config: SmtpConfig) {
    if (config.host && config.user && config.password) {
      this.transporter = nodemailer.createTransport({
        host: config.host,
        port: config.port ?? 587,
        secure: (config.port ?? 587) === 465,
        auth: {
          user: config.user,
          pass: config.password,
        },
      });
    }
  }

  isConfigured(): boolean {
    return Boolean(this.transporter);
  }

  async send(msg: EmailMessage): Promise<{ delivered: boolean; mode: 'smtp' | 'dev_log' }> {
    if (!this.transporter) {
      console.info(`[TenderIQ Email Dev Preview] To: ${msg.to} | Subject: ${msg.subject}\n${msg.text}`);
      return { delivered: false, mode: 'dev_log' };
    }

    await this.transporter.sendMail({
      from: this.config.from,
      to: msg.to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
    return { delivered: true, mode: 'smtp' };
  }
}
