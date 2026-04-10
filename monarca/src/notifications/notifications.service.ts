/**
 * FileName: notifications.service
 * Description: Service responsible for sending transactional emails via Nodemailer.
 *              Configures the SMTP transporter from environment variables and exposes
 *              methods for raw mail sending, structured notifications, and HTML-wrapped notifications.
 * Authors: Original Moncarca team
 * Last Modification made:
 * 25/02/2026 [Diego de la Vega] Added detailed comments and documentation for clarity and maintainability.
 */

import { Injectable, InternalServerErrorException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { Resend } from 'resend';
import * as fs from 'fs';
import * as Handlebars from 'handlebars';
import { join } from 'path';

@Injectable()
export class NotificationsService {
  private transporter: nodemailer.Transporter;
  private resend: Resend;
  private useResend: boolean;

  constructor() {
    // Initialize Resend if API key is provided
    this.useResend = !!process.env.RESEND_API_KEY;
    if (this.useResend) {
      this.resend = new Resend(process.env.RESEND_API_KEY);
    } else {
      // Fall back to Nodemailer
      this.transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST,
        port: process.env.EMAIL_PORT,
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASSWORD
        }
      });
    }
  }

  /**
   * sendMail - Sends a raw email using either Resend or Nodemailer (falls back based on configuration).
   * Input: to (string) - recipient email address;
   *        subject (string) - email subject line;
   *        text (string) - plain-text body;
   *        html (string, optional) - HTML body to override plain text in capable clients.
   * Output: Promise<void> - Sends email and logs result.
   */
  async sendMail(to: string, subject: string, text: string, html?: string) {
    const fromAddress = `"Sistema Monarca" <${process.env.EMAIL_USER || process.env.RESEND_FROM_EMAIL || 'noreply@monarca.com'}>`;
    
    try {
      if (this.useResend) {
        // Use Resend API
        await this.resend.emails.send({
          from: fromAddress,
          to,
          subject,
          text,
          html: html || text,
        });
        console.log('Correo enviado correctamente vía Resend');
      } else {
        // Use Nodemailer
        const mailOptions: nodemailer.SendMailOptions = {
          from: fromAddress,
          to,
          subject,
          text,
          html,
        };
        await this.transporter.sendMail(mailOptions);
        console.log('Correo enviado correctamente vía Nodemailer');
      }
    } catch (error) {
      console.error('Error enviando correo:', error.message);
      throw new InternalServerErrorException(`Failed to send email: ${error.message}`);
    }
  }

  /**
   * sendNotification - Convenience wrapper around sendMail for structured notification calls.
   * Input: to (string) - recipient email address;
   *        subject (string) - email subject line;
   *        text (string) - plain-text body;
   *        html (string, optional) - HTML body.
   * Output: Promise<SentMessageInfo> - Nodemailer send result.
   */
  async sendNotification(
    to: string,
    subject: string,
    text: string,
    html?: string
  ) {
    return this.sendMail(
      to, 
      subject, 
      text, 
      html
  );
  }


  /**
   * notify - Sends an HTML-wrapped email notification. Escapes the message text to prevent
   *          XSS, then wraps the optional HTML partial inside a full HTML document before
   *          delegating to sendMail.
   * Input: to (string) - recipient email address;
   *        subject (string) - email subject line;
   *        message (string) - plain-text version of the notification body;
   *        html (string, optional) - inner HTML partial to embed in the full HTML wrapper.
   * Output: Promise<void> - Sends email notification.
   */
  async notify(
    to: string,
    subject: string,
    message: string,
    html?: string
  ) {
    // Simple HTML escape function to prevent XSS
    const escapeHtml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const safeText = escapeHtml(message);

    // Generate complete HTML email with basic styling
    const htmlComplete = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>${escapeHtml(subject)}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
          }
          .container {
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          ${html || `<p>${safeText}</p>`}
        </div>
      </body>
      </html>
    `;

    return this.sendMail(to, subject, message, htmlComplete);
  }

}
